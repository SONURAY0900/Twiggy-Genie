import json
from uuid import uuid4

from conftest import account

from app.agent import intent


def events(response):
    assert response.is_success, response.text
    return [
        (part.splitlines()[0][7:], json.loads(part.splitlines()[1][6:]))
        for part in response.text.replace("\r", "").split("\n\n")
        if part.startswith("event:")
    ]


def test_thread_confirmation(client, monkeypatch):
    a, b = account(client), account(client)

    async def parse(message, previous):
        return intent.Intent(action="order", dish="Mysore Masala Dosa", quantity=6), {}

    monkeypatch.setattr(intent, "interpret", parse)
    tid = str(uuid4())
    data = events(
        client.post(
            "/api/chat", headers=a, json={"thread_id": tid, "message": "six dosas"}
        )
    )
    stream = dict(data)
    assert stream["thread"]["thread_id"] == tid
    assert stream["cart"]["cart"]["total"] == 2058
    assert stream["tool_end"]["summary"] and "args" in stream["tool_start"]
    assert len([e for e, _ in data if e == "token"]) > 1
    p = stream["preview"]
    url = "/api/chat/" + tid + "?rich=true"
    assert client.get(url, headers=b).status_code == 404
    restored = client.get(url, headers=a).json()[-1]
    assert restored["preview"] == p and restored["tools"][-1]["ok"]
    assert "pending" not in restored
    assert p["high_value"] and not p["second"] and p["eta"] > 0
    body = {
        "thread_id": tid,
        "confirmation_id": p["confirmation_id"],
        "confirm_high_value": False,
    }

    def approve(payload, user=a):
        return client.post("/api/chat/confirm", headers=user, json=payload)

    assert approve(body, b).status_code == 404
    assert approve(body | {"confirm_high_value": True}).status_code == 409
    assert approve(body | {"confirmation_id": str(uuid4())}).status_code == 409
    first = dict(events(approve(body)))
    assert first["preview"]["second"] and "order" not in first
    history = client.get(url, headers=a).json()
    assert history[-1]["preview"]["second"] and "preview" not in history[1]
    assert approve(body).status_code == 409
    second = body | {
        "confirmation_id": first["preview"]["confirmation_id"],
        "confirm_high_value": True,
    }
    placed = dict(events(approve(second)))
    assert placed["order"]["status"] == "PLACED"
    history = client.get(url, headers=a).json()
    assert history[-1]["order"] == placed["order"]
    assert "confirmation_id" not in str(history)
    assert "confirmation_id" not in placed["tool_start"]["args"]
    assert not placed["cart"]["cart"]["items"]
    assert approve(second).status_code == 409
    assert len(client.get("/api/orders", headers=a).json()) == 1


def test_decline(client, monkeypatch):
    user = account(client)

    async def parse(message, previous):
        return intent.Intent(action="order", dish="Mysore Masala Dosa", quantity=1), {}

    monkeypatch.setattr(intent, "interpret", parse)
    data = dict(
        events(
            client.post(
                "/api/chat",
                headers=user,
                json={"thread_id": None, "message": "one dosa"},
            )
        )
    )
    body = {
        "thread_id": data["thread"]["thread_id"],
        "confirmation_id": data["preview"]["confirmation_id"],
    }
    declined = dict(
        events(
            client.post("/api/chat/confirm", headers=user, json=body | {"cancel": True})
        )
    )
    assert "order" not in declined
    assert client.post("/api/chat/confirm", headers=user, json=body).status_code == 409
    assert not client.get("/api/orders", headers=user).json()
