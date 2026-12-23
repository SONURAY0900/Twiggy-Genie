from conftest import account
from test_checkout import prepare

from app.core.db import query


def order(client, a):
    data = prepare(client, a)
    oid = client.post("/api/orders", headers=a, json=data).json()["order_id"]
    return "/api/orders/" + oid


def test_ownership_and_cancel(client):
    a, b = account(client), account(client)
    path = order(client, a)
    assert client.get(path + "/stream", headers=b).status_code == 404
    assert client.get(path, headers=b).status_code == 404
    assert client.post(path + "/cancel", headers=b).status_code == 404
    assert client.get("/api/orders", headers=b).json() == []
    assert client.post(path + "/cancel", headers=a).json()["status"] == "CANCELLED"
    assert client.get(path, headers=a).json()["status"] == "CANCELLED"
    stream = client.get(path + "/stream", headers=a)
    assert "event: order" in stream.text and "CANCELLED" in stream.text
    assert client.get("/api/orders", headers=a).json()[0]["status"] == "CANCELLED"


def test_pins_and_eta(client, connection):
    a = account(client)
    path = order(client, a)
    details = client.get(path, headers=a).json()
    assert details["eta_start"] < details["estimated_delivery"] < details["eta_end"]
    assert details["route"]["restaurant"] != details["route"]["home"]
    assert details["item_count"] == 1
    assert "route" not in client.get("/api/orders", headers=a).json()[0]
    query(
        connection,
        "UPDATE twiggy.profiles SET lat=lat+0.01 WHERE user_id=(SELECT user_id FROM twiggy.orders WHERE id=:oid)",
        oid=details["order_id"],
    )
    assert client.get(path, headers=a).json()["route"] == details["route"]


def test_lifecycle(client, connection):
    a = account(client)
    path = order(client, a)
    oid = path.split("/")[-1]
    query(
        connection,
        "UPDATE twiggy.orders SET placed_at=now()-interval '2 days' WHERE id=:oid",
        oid=oid,
    )
    query(
        connection,
        "UPDATE twiggy.order_status_history SET occurred_at=now()-interval '2 days' WHERE order_id=:oid",
        oid=oid,
    )
    for _ in range(2):
        details = client.get(path, headers=a).json()
        assert [r["status"] for r in details["history"]] == [
            "PLACED",
            "ACCEPTED",
            "PREPARING",
            "OUT_FOR_DELIVERY",
            "DELIVERED",
        ]
        assert details["items"][0]["dish_id"] == "D0001"
    assert client.post(path + "/cancel", headers=a).status_code == 409


def test_expiry(client, connection):
    a = account(client)
    data = prepare(client, a)
    query(
        connection,
        "UPDATE twiggy.order_confirmations SET expires_at=now()-interval '1 minute' WHERE id=:cid",
        cid=data["confirmation_id"],
    )
    assert client.post("/api/orders", headers=a, json=data).status_code == 409
