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


def test_explore_every_city_without_moving_delivery(client):
    user = account(client, allergens=["gluten"])
    path = "/api/restaurants?browse=true&city="
    venues = client.get(path + "all", headers=user).json()
    assert len(venues) == 120
    assert sum(r["matches"] for r in venues) == 3000
    assert sum(not r["is_open"] for r in venues) == 9
    for city in {r["city"] for r in venues}:
        local = client.get(path + city, headers=user).json()
        assert len(local) == 20
        assert sum(r["matches"] for r in local) == 500
        assert all(r["city"] == city for r in local)
    assert client.get(path + "Atlantis", headers=user).status_code == 422
    assert client.get("/api/restaurants?city=all", headers=user).status_code == 422
    remote = next(r for r in venues if r["city"] == "Mumbai" and r["is_open"])
    assert remote["eta_minutes"] is None
    url = f"/api/restaurants/{remote['id']}/menu"
    assert client.get(url, headers=user).status_code == 404
    menu = client.get(url + "?browse=true&city=all", headers=user).json()
    assert len(menu["dishes"]) == 25
    assert all(
        d["disabled_reason"] == "Outside your delivery city" for d in menu["dishes"]
    )
    assert (
        client.post(
            "/api/cart/items", headers=user, json={"dish_id": menu["dishes"][0]["id"]}
        ).status_code
        == 409
    )
    assert client.get("/api/profile", headers=user).json()["city"] == "Bengaluru"
    assert client.get("/api/cart", headers=user).json()["items"] == []


def test_dish_browse_pages_and_filters(client):
    user = account(client)
    url = "/api/dishes?browse=true&city=all"
    first = client.get(url, headers=user).json()
    last = client.get(url + "&offset=2976", headers=user).json()
    assert (first["total"], first["restaurants"]) == (3000, 120)
    assert len(first["dishes"]) == 48 and len(last["dishes"]) == 24
    assert all(d["disabled_reason"] for d in last["dishes"])
    result = client.get(
        "/api/dishes?browse=true&city=Mumbai&veg=true&sort=price&max_price=300",
        headers=user,
    ).json()
    assert result["dishes"]
    assert all(
        d["price"] <= 300 and d["veg_type"] == "veg" and d["city"] == "Mumbai"
        for d in result["dishes"]
    )
