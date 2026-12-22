from uuid import UUID

import pytest
from conftest import account
from fastapi import HTTPException

from app.agent.memory import begin_turn, finish_turn, history


def test_memory(client, connection):
    def user():
        return UUID(
            client.get("/api/profile", headers=account(client)).json()["user_id"]
        )

    a, b = user(), user()
    cid, lease, memo = begin_turn(connection, a, None, "dosa")
    assert not memo
    with pytest.raises(HTTPException) as error:
        begin_turn(connection, a, cid, "yes")
    assert error.value.status_code == 409
    finish_turn(
        connection,
        a,
        cid,
        lease,
        "confirm?",
        {"pending": {"confirmation_id": "private"}},
    )
    assert [r["content"] for r in history(connection, a, cid)] == ["dosa", "confirm?"]
    with pytest.raises(HTTPException) as error:
        history(connection, b, cid)
    assert error.value.status_code == 404
    assert (
        begin_turn(connection, a, cid, "yes")[2]["pending"]["confirmation_id"]
        == "private"
    )
