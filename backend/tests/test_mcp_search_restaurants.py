from conftest import account
from test_mcp import call


def test_search(client):
    user = account(client)
    data = call(
        client, user, "search_restaurants", cuisine="South Indian", min_rating=4.6
    )
    assert "R001" in [r["id"] for r in data["restaurants"]]
    assert "description" not in str(data)
    assert not call(client, user, "search_restaurants", max_eta=1)["restaurants"]
