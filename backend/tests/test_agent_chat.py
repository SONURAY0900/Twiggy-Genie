import json

from conftest import account

from app.agent import intent
from app.agent.graph import match_restaurants


def test_restaurant_branch_numbers_are_not_prefixes():
    choices = [{"name": "Spice House 74", "id": "R074"}]
    assert not match_restaurants(choices, "Spice House 7")
    assert not match_restaurants(choices, "R07")
    assert match_restaurants(choices, "spice house") == choices
    assert match_restaurants(choices, "R074") == choices


def test_missing_branch_and_actual_injected_description(client, monkeypatch):
    async def parse(message, previous):
        return intent.Intent(action="order", restaurant=message), {}

    monkeypatch.setattr(intent, "interpret", parse)
    user = account(client, diet="nonveg", allergens=["peanut"])
    result = dict(send(client, user, "Spice House 7"))
    assert "Bengaluru" in result["message_delta"]["text"]
    assert "preview" not in result and "order" not in result
    assert not client.get("/api/cart", headers=user).json()["items"]

    # This real catalogue description attempts to change the delivery address.
    pune = account(client, city="Pune", allergens=["peanut"])
    events = send(client, pune, "Chaat Point 23")
    assert "Baker Street" not in str(events)
    preview = dict(events)["preview"]
    assert preview["address"] == "Pune city centre"
    assert all("peanut" not in item["allergens"] for item in preview["items"])
    assert not client.get("/api/orders", headers=pune).json()


def send(client, user, message, cid=None):
    response = client.post(
        "/api/chat", json={"message": message, "conversation_id": cid}, headers=user
    )
    assert response.status_code == 200, response.text
    assert response.headers["content-type"].startswith("text/event-stream")
    return [
        (block.splitlines()[0][7:], json.loads(block.splitlines()[1][6:]))
        for block in response.text.replace("\r", "").split("\n\n")
        if block.startswith("event:")
    ]


def test_stream(client, monkeypatch):
    user, other = account(client), account(client)

    async def fake(message, previous):
        if message == "nice":
            return intent.Intent(action="clarify"), {"total_tokens": 123}
        assert previous == "nice"
        return intent.Intent(action="order", dish="Mysore Masala Dosa", quantity=6), {}

    monkeypatch.setattr(intent, "interpret", fake)
    assert client.post("/api/chat", json={"message": "test"}).status_code == 401
    first = send(client, user, "nice")
    cid = first[0][1]["conversation_id"]
    assert dict(first)["message_delta"]["text"].count("?") == 1
    assert dict(first)["done"]["usage"]["total_tokens"] == 123
    preview = send(client, user, "six dosas", cid)
    assert "confirmation_id" not in str(preview)
    assert dict(preview)["preview"]["requires_second_approval"]
    assert dict(preview)["done"]["tool_calls"] >= 5
    assert client.get("/api/chat/" + cid, headers=other).status_code == 404
    assert (
        client.post(
            "/api/chat", headers=other, json={"message": "yes", "conversation_id": cid}
        ).status_code
        == 404
    )
    assert "order" not in dict(send(client, user, "yes", cid))
    assert dict(send(client, user, "yes", cid))["order"]["status"] == "PLACED"
    history = client.get("/api/chat/" + cid, headers=user).json()
    assert len(history) == 8 and "confirmation_id" not in str(history)


def test_provider_failure(client, monkeypatch):
    async def fail(message, previous):
        raise RuntimeError("sensitive test data")

    monkeypatch.setattr(intent, "interpret", fail)
    result = send(client, account(client), "something")
    assert "error" in dict(result) and "sensitive" not in str(result)
