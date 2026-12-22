from conftest import account

from app.services.catalogue import travel


def test_menu(client):
    headers = account(client, allergens=["gluten"])
    matches = client.get(
        "/api/restaurants?cuisine=South%20Indian&min_rating=4.6&veg=true",
        headers=headers,
    ).json()
    assert "R001" in {r["id"] for r in matches}
    assert all(
        r["rating"] >= 4.6 and r["cuisine"] == "South Indian" and "description" not in r
        for r in matches
    )
    dishes = client.get(
        "/api/restaurants/R001/menu?max_price=350&min_spice=2", headers=headers
    ).json()["dishes"]
    assert "D0001" in {d["id"] for d in dishes}
    assert all(
        d["price"] <= 350
        and d["veg_type"] == "veg"
        and "gluten" not in d["allergens"]
        and d["spice_level"] >= 2
        for d in dishes
    )
    assert client.get("/api/restaurants?max_eta=1", headers=headers).json() == []
    assert client.get("/api/restaurants/R002/menu", headers=headers).status_code == 404


def test_eta():
    point = {"lat": 0, "lng": 0}
    assert travel(point, point) == 0
    assert travel(point, {"lat": 0, "lng": 0.01}) == 4
