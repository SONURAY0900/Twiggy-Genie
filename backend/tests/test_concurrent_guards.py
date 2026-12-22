"""Real commits on an opt-in, disposable local test database only."""

import os
import secrets
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest
from conftest import account
from fastapi.testclient import TestClient
from sqlalchemy.engine import make_url
from test_mcp import call

from app.core.db import engine
from app.main import app


def test_simultaneous_checkout(monkeypatch):
    url = os.getenv("RACE_TEST_DATABASE_URL")
    if not url or make_url(url).host not in {"127.0.0.1", "localhost"}:
        pytest.skip("Requires disposable local RACE_TEST_DATABASE_URL")
    monkeypatch.setenv("DATABASE_URL", url)
    monkeypatch.setenv("JWT_SECRET", secrets.token_urlsafe(48))
    engine.cache_clear()
    try:
        with TestClient(app, base_url="http://localhost:8000") as client:
            user = account(client)
            call(client, user, "add_to_cart", dish_id="D0001")
            preview = call(client, user, "preview_order")
            approval = {
                "confirmed": True,
                "confirmation_id": preview["confirmation_id"],
            }
            barrier = Barrier(4, timeout=10)

            def submit():
                barrier.wait()
                return client.post(
                    "/api/orders", headers=user, json=approval
                ).status_code

            with ThreadPoolExecutor(max_workers=4) as pool:
                tasks = [pool.submit(submit) for _ in range(4)]
                assert sorted(t.result(timeout=20) for t in tasks) == [
                    200,
                    409,
                    409,
                    409,
                ]
            assert len(client.get("/api/orders", headers=user).json()) == 1
            assert not call(client, user, "view_cart")["items"]
    finally:
        engine().dispose()
        engine.cache_clear()
