from contextlib import contextmanager
from unittest.mock import Mock
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError, TimeoutError as PoolTimeout

from app.api.auth import current_user
from app.main import app


@pytest.mark.parametrize("failure", ["connect", "commit", "pool"])
def test_cart_outage(monkeypatch, failure):
    @contextmanager
    def begin():
        if failure == "pool":
            raise PoolTimeout("private details")
        if failure == "commit":
            yield Mock()
        raise OperationalError(
            None, None, Exception("private details"), connection_invalidated=failure == "commit"
        )

    engine = Mock()
    engine.begin.side_effect = begin
    monkeypatch.setattr("app.core.db.engine", lambda: engine)
    monkeypatch.setitem(app.dependency_overrides, current_user, lambda: uuid4())
    monkeypatch.setattr("app.api.cart.locked_cart", lambda *_: ())
    monkeypatch.setattr("app.api.cart.snapshot", lambda *_: {})
    client = TestClient(app)
    response = client.get("/api/cart")
    assert response.status_code == 503
    assert response.json()["code"] == "database_unavailable"
    assert "private details" not in response.text
    assert response.headers["Retry-After"] == "1"
    engine.begin.assert_called_once()

    change = Mock(return_value={})
    monkeypatch.setattr("app.api.cart.edit", change)
    response = client.post("/api/cart/items", json={"dish_id": "D0001"})
    assert response.status_code == 503
    assert "Retry-After" not in response.headers
    assert change.call_count == int(failure == "commit")
