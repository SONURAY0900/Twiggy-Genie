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


def test_browse_only_explains_blocks(client):
    user = account(client, allergens=["gluten"])
    listing = client.get("/api/restaurants?browse=true", headers=user).json()
    closed = next(r for r in listing if not r["is_open"])
    assert closed["price_band"] and closed["eta_minutes"] > 0
    assert all(
        r["is_open"] for r in client.get("/api/restaurants", headers=user).json()
    )
    for rid in ("R001", closed["id"]):
        url = f"/api/restaurants/{rid}/menu"
        menu = client.get(url + "?browse=true", headers=user).json()
        assert "description" not in menu
        safe = client.get(url, headers=user).json()["dishes"]
        blocked = [d for d in menu["dishes"] if d["disabled_reason"]]
        assert blocked
        assert {d["id"] for d in safe} == {
            d["id"] for d in menu["dishes"] if not d["disabled_reason"]
        }
        if rid == "R001":
            assert any("gluten" in d["disabled_reason"] for d in blocked)
        else:
            assert all(d["disabled_reason"] == "Restaurant closed" for d in blocked)
        assert (
            client.post(
                "/api/cart/items", headers=user, json={"dish_id": blocked[0]["id"]}
            ).status_code
            == 409
        )
