from conftest import account
from test_mcp import call


def test_separate_carts(client):
    a, b = account(client), account(client)
    call(client, a, "add_to_cart", dish_id="D0001")
    assert not call(client, b, "view_cart")["items"]
    assert call(client, a, "view_cart")["total"] == 343
