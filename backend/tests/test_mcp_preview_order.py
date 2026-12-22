from conftest import account
from test_mcp import call


def test_preview(client):
    a = account(client)
    call(client, a, "preview_order", error=True)
    call(client, a, "add_to_cart", dish_id="D0001", quantity=6)
    p = call(client, a, "preview_order")
    assert p["confirmation_id"] and p["expires_at"] and p["requires_second_approval"]
    assert p["total"] == 2058 and p["over_budget"]
    assert not client.get("/api/orders", headers=a).json()
