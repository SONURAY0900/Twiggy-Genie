from conftest import account
from test_mcp import call


def test_add(client):
    user = account(client, allergens=["gluten"])
    for dish in ["D0002", "D0003", "D0301"]:
        call(client, user, "add_to_cart", dish_id=dish, error=True)
    assert call(client, user, "add_to_cart", dish_id="D0001")["total"] == 343
    assert call(client, user, "add_to_cart", dish_id="D0001", quantity=2, action="set")[
        "over_budget"
    ]
    assert not call(client, user, "add_to_cart", dish_id="D0001", action="remove")[
        "items"
    ]
