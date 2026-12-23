from conftest import account
from test_tracking import order

from app.core.db import query


def test_owner_only_reorder_at_current_prices(client, connection):
    a, b = account(client), account(client)
    url = order(client, a) + "/reorder"
    cart = client.get("/api/cart", headers=a).json()
    body = {"expected_version": cart["version"]}
    assert client.post(url, headers=b, json=body).status_code == 404
    query(connection, "UPDATE twiggy.dishes SET price_paise=31000 WHERE id='D0001'")
    result = client.post(url, headers=a, json=body).json()
    assert result["total"] == 310 and result["items"][0]["dish_id"] == "D0001"
    assert (
        client.post(url, headers=a, json=body | {"replace_existing": True}).status_code
        == 409
    )
    body["expected_version"] = result["version"]
    assert client.post(url, headers=a, json=body).status_code == 409
    assert client.post(
        url, headers=a, json=body | {"replace_existing": True}
    ).is_success
    assert len(client.get("/api/orders", headers=a).json()) == 1
    assert client.post("/api/orders/preview", headers=a).json()["total"] == 310


def test_blocked_reorder_preserves_existing_cart(client, connection):
    a = account(client)
    url = order(client, a) + "/reorder"
    dish = client.get("/api/restaurants/R007/menu", headers=a).json()["dishes"][0]["id"]
    cart = client.post("/api/cart/items", headers=a, json={"dish_id": dish}).json()
    query(connection, "UPDATE twiggy.restaurants SET is_open=false WHERE id='R001'")
    body = {"expected_version": cart["version"], "replace_existing": True}
    assert client.post(url, headers=a, json=body).status_code == 409
    assert client.get("/api/cart", headers=a).json() == cart
