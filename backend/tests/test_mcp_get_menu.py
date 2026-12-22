from conftest import account
from test_mcp import call


def test_menu(client):
    user = account(client, allergens=["gluten"])
    dishes = call(client, user, "get_menu", restaurant_id="R001", max_price=350)[
        "dishes"
    ]
    assert "D0001" in {d["id"] for d in dishes}
    assert all(
        d["veg_type"] == "veg" and "gluten" not in d["allergens"] and d["price"] <= 350
        for d in dishes
    )
    assert call(client, user, "get_menu", restaurant_id="R013")["dishes"] == []
    call(client, user, "get_menu", error=True, restaurant_id="R002")
