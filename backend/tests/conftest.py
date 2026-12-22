import os
import secrets

import pytest
from fastapi.testclient import TestClient

from app.core.db import engine, transaction
from app.main import app


@pytest.fixture
def client(monkeypatch):
    if not os.getenv("TEST_DATABASE_URL"):
        pytest.skip("Set TEST_DATABASE_URL to a migrated, seeded test database")
    monkeypatch.setenv("DATABASE_URL", os.environ["TEST_DATABASE_URL"])
    monkeypatch.setenv("JWT_SECRET", secrets.token_urlsafe(40))
    engine.cache_clear()
    with engine().connect() as conn:
        outer = conn.begin()

        def test_transaction():
            with conn.begin_nested():
                yield conn

        app.dependency_overrides[transaction] = test_transaction
        monkeypatch.setattr("app.mcp_server.runtime.transaction", test_transaction)
        app.state.test_connection = conn
        try:
            with TestClient(app, base_url="http://localhost:8000") as c:
                yield c
        finally:
            app.dependency_overrides.clear()
            del app.state.test_connection
            outer.rollback()
    engine().dispose()
    engine.cache_clear()


@pytest.fixture
def connection(client):
    return app.state.test_connection


def account(client, **options):
    data = {"city": "Bengaluru", "budget": 500, "diet": "veg", "allergens": []}
    result = client.post("/api/eval/token", json=data | options)
    return {"Authorization": "Bearer " + result.json()["token"]}
