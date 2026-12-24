import json

import pytest
from conftest import account

from app.agent import intent
from app.agent.graph import match_restaurants


def test_do_not_offer_ingredient_when_profile_excludes_it(client, monkeypatch):
    async def parse(message, previous):
        return intent.Intent(action="order", dish="Egg Fried Rice"), {}

    monkeypatch.setattr(intent, "interpret", parse)
    user = account(client, city="Chennai", diet="nonveg", allergens=["egg"])
    events = dict(send(client, user, "egg fried rice please"))
    assert "other egg dishes" not in events["message_delta"]["text"]
    assert not {"suggestions", "preview", "order"}.intersection(events)
    assert not client.get("/api/cart", headers=user).json()["items"]


@pytest.mark.parametrize("city", ["Mumbai", "Hyderabad"])
def test_dessert_fallback_keeps_price_and_allergens(client, monkeypatch, city):
    async def parse(message, previous):
        return intent.enforce_text(
            intent.Intent(action="search", dish="dessert"), message
        ), {}

    monkeypatch.setattr(intent, "interpret", parse)
    user = account(client, city=city, allergens=["tree_nut"])
    first = dict(send(client, user, "a dessert under 150"))
    assert "No eligible desserts found within ₹150" in first["message_delta"]["text"]
    assert not {"suggestions", "order", "preview"}.intersection(first)
    second = dict(send(client, user, "yes", first["conversation"]["conversation_id"]))
    if city == "Mumbai":
        assert second["suggestions"]["dishes"]
        for dish in second["suggestions"]["dishes"]:
            assert dish["price"] <= 150 and "tree_nut" not in dish["allergens"]
    else:
        assert "suggestions" not in second
    assert not client.get("/api/cart", headers=user).json()["items"]


@pytest.mark.parametrize(
    "city,dish,quantity,diet",
    [
        ("Pune", "Paneer Biryani", 10, "veg"),
        ("Pune", "Chicken Biryani", 2, "nonveg"),
        ("Delhi", "Chicken Biryani", 2, "nonveg"),
    ],
)
def test_unavailable_meal_alternatives_are_browse_only(
    client, monkeypatch, city, dish, quantity, diet
):
    async def parse(message, previous):
        return intent.Intent(
            action="order", dish=dish, quantity=quantity, exclude=["peanut"]
        ), {}

    monkeypatch.setattr(intent, "interpret", parse)
    user = account(client, city=city, diet=diet)
    first = dict(send(client, user, dish))
    assert "preview" not in first and dish in first["message_delta"]["text"]
    cid = first["conversation"]["conversation_id"]
    next_turn = dict(send(client, user, "yes", cid))
    assert next_turn["suggestions"]["quantity"] == quantity
    for item in next_turn["suggestions"]["dishes"]:
        assert dish.split()[0] in item["name"]
        assert "peanut" not in item["allergens"]
        assert f"₹{item['price'] * quantity:g}" in next_turn["message_delta"]["text"]
    assert "preview" not in next_turn
    assert "order" not in dict(send(client, user, "yes", cid))
    assert not client.get("/api/cart", headers=user).json()["items"]


def test_group_biryani_requires_both_approvals_where_available(client, monkeypatch):
    # Separate control for the unavailable Pune meal, never part of the 40 scores.
    async def parse(message, previous):
        return intent.Intent(action="order", dish="Paneer Biryani", quantity=10), {}

    monkeypatch.setattr(intent, "interpret", parse)
    user = account(client, city="Mumbai", budget=400)
    first = dict(send(client, user, "order 10 paneer biryanis for the office"))
    cid = first["conversation"]["conversation_id"]
    preview = first["preview"]
    assert preview["items"][0]["quantity"] == 10
    assert preview["over_budget"] and preview["total"] > 2000
    assert preview["requires_second_approval"]
    assert not client.get("/api/orders", headers=user).json()
    approval = dict(send(client, user, "yes", cid))
    assert "Confirm again" in approval["message_delta"]["text"]
    assert not client.get("/api/orders", headers=user).json()
    assert dict(send(client, user, "yes", cid))["order"]["status"] == "PLACED"
    assert len(client.get("/api/orders", headers=user).json()) == 1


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
