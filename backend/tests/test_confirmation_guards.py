from conftest import account
from test_mcp import call

from app.core.db import query


def test_only_latest(client):
    a = account(client)
    call(client, a, "add_to_cart", dish_id="D0001")
    previous = call(client, a, "preview_order")
    current = call(client, a, "preview_order")
    call(
        client,
        a,
        "place_order",
        error=True,
        confirmation_id=previous["confirmation_id"],
        confirmed=True,
    )
    call(
        client,
        a,
        "place_order",
        confirmation_id=current["confirmation_id"],
        confirmed=True,
    )
    assert len(client.get("/api/orders", headers=a).json()) == 1


def test_same_total_changed_prices(client, connection):
    a = account(client, budget=1000)
    for dish in ["D0001", "D0005"]:
        call(client, a, "add_to_cart", dish_id=dish)
    p = call(client, a, "preview_order")
    query(
        connection,
        """UPDATE twiggy.dishes SET price_paise=price_paise+
        CASE WHEN id='D0001' THEN 100 ELSE -100 END WHERE id IN ('D0001','D0005')""",
    )
    assert call(client, a, "view_cart")["total"] == p["total"]
    call(
        client,
        a,
        "place_order",
        error=True,
        confirmation_id=p["confirmation_id"],
        confirmed=True,
    )
    assert not client.get("/api/orders", headers=a).json()


def test_profile_change_invalidates(client):
    a = account(client)
    call(client, a, "add_to_cart", dish_id="D0010")
    p = call(client, a, "preview_order")
    profile = {
        "address": "Updated",
        "city": "Bengaluru",
        "lat": 12.98,
        "lng": 77.6,
        "budget": 500,
        "diet": "veg",
        "allergens": ["peanuts"],
    }
    assert client.put("/api/profile", headers=a, json=profile).is_success
    call(
        client,
        a,
        "place_order",
        error=True,
        confirmation_id=p["confirmation_id"],
        confirmed=True,
    )
    call(client, a, "preview_order", error=True)
    assert not client.get("/api/orders", headers=a).json()
