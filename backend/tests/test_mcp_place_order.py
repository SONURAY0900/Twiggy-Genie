from conftest import account
from test_mcp import call


def test_checkout(client):
    a, b = account(client), account(client)
    call(client, a, "place_order", error=True, confirmed=True)
    call(client, a, "add_to_cart", dish_id="D0001")
    cid = call(client, a, "preview_order")["confirmation_id"]
    args = {"confirmation_id": cid, "confirmed": True}
    call(client, b, "place_order", error=True, **args)
    call(client, a, "place_order", error=True, confirmation_id=cid, confirmed=False)
    call(client, a, "add_to_cart", dish_id="D0001", quantity=5)
    call(client, a, "place_order", error=True, **args)
    args["confirmation_id"] = call(client, a, "preview_order")["confirmation_id"]
    call(client, a, "place_order", error=True, **args)
    args["accept_over_budget"] = True
    assert (
        call(client, a, "place_order", **args)["status"] == "SECOND_APPROVAL_REQUIRED"
    )
    args["second_approval"] = True
    assert call(client, a, "place_order", **args)["order_id"]
    call(client, a, "place_order", error=True, **args)
    assert not call(client, a, "view_cart")["items"]
