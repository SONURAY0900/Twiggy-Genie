from conftest import account

from app.agent import intent
from app.agent.client import commerce
from app.agent.graph import turn
from app.main import app


def test_graph(client, monkeypatch):
    user = account(client)
    plans = {
        "dosa": {"action": "order", "dish": "Mysore Masala Dosa"},
        "two": {"action": "quantity", "quantity": 2},
        "swap": {"action": "swap", "less_spicy": True},
        "track": {"action": "track"},
        "cancel": {"action": "cancel"},
    }

    async def fake(msg, previous):
        return intent.Intent(**plans[msg]), {}

    monkeypatch.setattr(intent, "interpret", fake)

    async def scenario():
        memo = {}
        events = []

        async def send(message):
            nonlocal memo
            async with commerce(
                app, user["Authorization"], lambda k, v: events.append((k, v))
            ) as c:
                result = await turn(c, c.emit, message, memo)
                memo = result["memory"]
                return result["reply"]

        assert "Which" in await send("two")
        assert "343" in await send("dosa")
        assert "686" in await send("two")
        assert "Mysore Masala Dosa" not in await send("swap")
        assert "pending" in memo
        assert not any(k == "order" for k, _ in events)
        assert "placed" in await send("yes")
        assert "no pending" in await send("yes")
        assert "placed" in await send("track")
        assert "Cancel order" in await send("cancel")
        assert "cancelled" in await send("yes")

    client.portal.call(scenario)
