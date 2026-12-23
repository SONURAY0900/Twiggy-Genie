from uuid import uuid4

import httpx
import jwt
from conftest import account


def test_profiles(client):
    assert client.get("/api/profile").status_code == 401
    a, b = account(client), account(client)
    data = {
        "city": "Delhi",
        "diet": "jain",
        "allergens": ["Peanuts"],
        "address": "Test street",
        "lat": 28.61,
        "lng": 77.21,
        "budget": 300,
    }
    assert client.put("/api/profile", json=data, headers=a).json()["allergens"] == [
        "peanut"
    ]
    assert client.get("/api/profile", headers=b).json()["budget"] == 500
    assert (
        client.get(
            "/api/profile", headers={"Authorization": a["Authorization"] + "x"}
        ).status_code
        == 401
    )


def test_auth_provider(client, monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://example.invalid")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test")
    token = jwt.encode({"sub": "example"}, "x" * 48)
    uid = str(uuid4())

    def provider(method, url, **kwargs):
        if url.endswith("/signup") and "data" in kwargs["json"]:
            assert kwargs["json"]["data"] == {
                "name": "Test User",
                "phone": "+919000000001",
            }
        if url.endswith("/user"):
            assert kwargs["headers"]["Authorization"] == "Bearer " + token
            return httpx.Response(200, json={"id": uid})
        return httpx.Response(
            200, json={} if url.endswith("signup") else {"access_token": token}
        )

    monkeypatch.setattr(httpx, "request", provider)
    data = {"email": "test@example.org", "password": "test-only"}
    assert client.post("/api/auth/signup", json=data).json()["confirmation_required"]
    full = data | {"name": " Test User ", "phone": "+919000000001"}
    assert client.post("/api/auth/signup", json=full).json()["confirmation_required"]
    assert (
        client.post("/api/auth/signup", json=full | {"phone": "abc"}).status_code == 422
    )
    t = client.post("/api/auth/login", json=data).json()["access_token"]
    headers = {"Authorization": "Bearer " + t}
    assert client.get("/api/profile", headers=headers).status_code == 409
    data = {
        "city": "Delhi",
        "diet": "veg",
        "allergens": [],
        "address": "Test",
        "lat": 28.61,
        "lng": 77.21,
        "budget": 500,
    }
    assert client.put("/api/profile", headers=headers, json=data).status_code == 200
    assert client.get("/api/profile", headers=headers).json()["city"] == "Delhi"
