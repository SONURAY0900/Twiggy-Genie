from conftest import account
from test_mcp import call


def purchase(client, user):
    call(client, user, "add_to_cart", dish_id="D0001")
    cid = call(client, user, "preview_order")["confirmation_id"]
    return call(client, user, "place_order", confirmation_id=cid, confirmed=True)[
        "order_id"
    ]


def test_track(client):
    a, b = account(client), account(client)
    oid = purchase(client, a)
    call(client, b, "track_order", error=True, order_id=oid)
    order = call(client, a, "track_order", order_id=oid)
    assert order["history"][0]["status"] == "PLACED"
    assert order["items"][0]["dish_id"] == "D0001"
