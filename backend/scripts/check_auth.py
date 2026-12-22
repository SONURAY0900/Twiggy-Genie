"""Check hosted password auth without saving credentials or changing profile data."""

import os
import secrets
from pathlib import Path

import httpx
from dotenv import dotenv_values
from fastapi.testclient import TestClient

from app.main import app


def main():
    url = os.environ["SUPABASE_URL"].rstrip("/")
    key = os.environ["SUPABASE_PUBLISHABLE_KEY"]
    browser = dotenv_values(Path(__file__).resolve().parents[2] / "frontend/.env")
    if (
        browser.get("VITE_SUPABASE_URL", "").rstrip("/") != url
        or browser.get("VITE_SUPABASE_PUBLISHABLE_KEY") != key
    ):
        raise SystemExit("Frontend and backend Supabase configuration differ.")
    headers = {"apikey": key}
    settings = (
        httpx.get(url + "/auth/v1/settings", headers=headers).raise_for_status().json()
    )
    if not settings["external"]["email"]:
        raise SystemExit("Email login disabled.")
    print("Hosted Auth available, email enabled, browser configuration matches.")
    with TestClient(app) as client:
        if client.get("/api/profile").status_code not in (401, 403):
            raise SystemExit("Profile did not reject anonymous request.")
        login = client.post(
            "/api/auth/login",
            json={
                "email": "invalid-" + secrets.token_hex(8) + "@example.com",
                "password": secrets.token_urlsafe(32),
            },
        )
        if login.status_code != 401:
            raise SystemExit(f"Unexpected rejection status {login.status_code}")
        print("Anonymous profile and invalid login rejected.")
        email = os.getenv("TEST_AUTH_EMAIL")
        password = os.getenv("TEST_AUTH_PASSWORD")
        if not email or not password:
            raise SystemExit(
                "Set TEST_AUTH_EMAIL and TEST_AUTH_PASSWORD for positive test."
            )
        login = client.post(
            "/api/auth/login", json={"email": email, "password": password}
        )
        if login.status_code != 200:
            raise SystemExit(f"Test login failed ({login.status_code})")
        auth = {"Authorization": "Bearer " + login.json()["access_token"]}
        try:
            user = (
                httpx.get(url + "/auth/v1/user", headers=headers | auth)
                .raise_for_status()
                .json()
            )
            if user["email"].casefold() != email.casefold():
                raise SystemExit("Unexpected identity.")
            client.get("/api/orders", headers=auth).raise_for_status()
            print(
                "Password login, hosted identity and authenticated order history passed."
            )
        finally:
            httpx.post(
                url + "/auth/v1/logout?scope=local", headers=headers | auth
            ).raise_for_status()
            print("Test session signed out.")


if __name__ == "__main__":
    main()
