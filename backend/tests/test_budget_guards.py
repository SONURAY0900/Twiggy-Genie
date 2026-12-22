from conftest import account
from test_mcp import call

from app.core.db import query


def test_cart_ceiling(client, connection):
    a = account(client, budget=1000)
    call(client, a, "add_to_cart", error=True, dish_id="D0001", max_total=342)
    assert call(client, a, "view_cart")["items"] == []
    cart = call(client, a, "add_to_cart", dish_id="D0001", max_total=343)
    assert cart["max_total"] == cart["total"] == 343
    assert (
        client.patch(
            "/api/cart/items/D0001", headers=a, json={"quantity": 2}
        ).status_code
        == 409
    )
    call(client, a, "add_to_cart", error=True, dish_id="D0005", max_total=999)
    assert call(client, a, "view_cart") == cart
    query(connection, "UPDATE twiggy.dishes SET price_paise=34400 WHERE id='D0001'")
    call(client, a, "preview_order", error=True)
    assert (
        call(client, a, "add_to_cart", dish_id="D0001", action="remove")["max_total"]
        is None
    )


def test_cap_reset_after_checkout(client):
    a = account(client)
    assert client.post(
        "/api/cart/items", headers=a, json={"dish_id": "D0001", "max_total": 400}
    ).is_success
    cid = call(client, a, "preview_order")["confirmation_id"]
    assert (
        call(client, a, "place_order", confirmation_id=cid, confirmed=True)["status"]
        == "PLACED"
    )
    assert call(client, a, "view_cart")["max_total"] is None
