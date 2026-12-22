import pytest
from conftest import account

from app.agent.client import ToolFailure, commerce
from app.main import app


def test_agent_bridge(client):
    a, b = account(client), account(client)
    events = []

    async def visit():
        async with commerce(
            app, a["Authorization"], lambda k, v: events.append((k, v))
        ) as c:
            with pytest.raises(ToolFailure):
                await c.call("add_to_cart", dish_id="D0002")
            await c.call("add_to_cart", dish_id="D0001")
            assert c.calls == 2
            with pytest.raises(ToolFailure):
                await c.call("add_to_cart", dish_id="D0002", replace_dish_id="D0001")
            assert (await c.call("view_cart"))["items"][0]["dish_id"] == "D0001"
            swapped = await c.call(
                "add_to_cart", dish_id="D0005", replace_dish_id="D0001"
            )
            assert [i["dish_id"] for i in swapped["items"]] == ["D0005"]
        async with commerce(app, b["Authorization"], lambda k, v: None) as c:
            cart = await c.call("view_cart")
            assert not cart["items"]

    client.portal.call(visit)
    assert events[-1][0] == "cart_updated"
    assert "Bearer" not in str(events)
