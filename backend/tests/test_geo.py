from conftest import account
from test_checkout import prepare

from app.services.geo import CENTERS, service_city


def test_six_cities_and_boundary():
    for city, point in CENTERS.items():
        assert service_city(*point) == city
    lat, lng = CENTERS["Bengaluru"]
    assert service_city(lat + 0.269, lng) == "Bengaluru"
    assert service_city(lat + 0.271, lng) is None
    assert service_city(23.3441, 85.3096) is None


def test_coverage_and_profile(client):
    a = account(client)
    url = "/api/geo/serviceability?lat=23.3441&lng=85.3096"
    assert client.get(url).status_code == 401
    assert client.get(url, headers=a).json() == {"city": None}
    assert client.get(
        "/api/geo/serviceability?lat=12.97&lng=77.6", headers=a
    ).json() == {"city": "Bengaluru"}
    data = {
        "diet": "veg",
        "budget": 500,
        "allergens": [],
        "city": "Bengaluru",
        "lat": 23.3441,
        "lng": 85.3096,
        "address": "Test",
    }
    assert client.put("/api/profile", headers=a, json=data).status_code == 422
    assert (
        client.put(
            "/api/profile", headers=a, json=data | {"lat": 28.61, "lng": 77.21}
        ).status_code
        == 422
    )


def test_change_city_clears_only_own_cart(client):
    a, b = account(client), account(client)
    confirm = prepare(client, a)
    prepare(client, b)
    data = {
        "diet": "veg",
        "budget": 500,
        "allergens": [],
        "city": "Delhi",
        "lat": 28.61,
        "lng": 77.21,
        "address": "Delhi",
    }
    assert client.put("/api/profile", headers=a, json=data).is_success
    cart = client.get("/api/cart", headers=a).json()
    assert (
        cart["items"] == []
        and cart["restaurant_id"] is None
        and cart["max_total"] is None
    )
    assert client.post("/api/orders", headers=a, json=confirm).status_code == 409
    assert client.get("/api/cart", headers=b).json()["items"]
