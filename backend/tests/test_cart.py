from conftest import account

from app.services.catalogue import safe


def test_cart(client):
    a, b = account(client, allergens=["gluten"]), account(client)
    url = "/api/cart/items"
    for dish in ("D0002", "D0003", "D0026"):
        assert client.post(url, headers=a, json={"dish_id": dish}).status_code == 409
    for n in (1, 2):
        result = client.post(url, headers=a, json={"dish_id": "D0001"}).json()
        assert result["total"] == 343 * n
    assert result["over_budget"]
    assert client.get("/api/cart", headers=b).json()["items"] == []
    assert client.delete(url + "/D0001", headers=b).status_code == 404
    assert (
        client.patch(url + "/D0001", headers=a, json={"quantity": 3}).json()["total"]
        == 1029
    )
    assert client.delete(url + "/D0001", headers=a).json()["restaurant_id"] is None


def test_closed_and_mixed_restaurants(client):
    headers = account(client)
    for dish, status in [("D0301", 409), ("D0001", 200), ("D0151", 409)]:
        assert (
            client.post(
                "/api/cart/items", headers=headers, json={"dish_id": dish}
            ).status_code
            == status
        )


def test_restrictions():
    for diet, kinds in (
        ("veg", ["veg"]),
        ("eggetarian", ["egg", "veg"]),
        ("nonveg", ["egg", "veg", "nonveg"]),
        ("jain", []),
    ):
        for kind in ["veg", "egg", "nonveg"]:
            assert safe(
                {"diet": diet, "allergens": []},
                {"veg_type": kind, "allergens": [], "jain_friendly": False},
            ) == (kind in kinds)
