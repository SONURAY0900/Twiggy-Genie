"""An isolated SDK session per chat turn, using the same ASGI /mcp route as remote clients."""

from contextlib import asynccontextmanager

import httpx
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client


class ToolFailure(Exception):
    pass


class Commerce:
    def __init__(self, session, emit):
        self.session = session
        self.emit = emit
        self.calls = 0

    async def call(self, name, **arguments):
        self.calls += 1
        visible = {
            "restaurant_id",
            "dish_id",
            "quantity",
            "action",
            "max_total",
            "max_eta",
            "max_price",
            "min_spice",
            "veg",
            "cuisine",
            "q",
            "replace_dish_id",
        }
        self.emit(
            "tool_started",
            {
                "name": name,
                "args": {
                    k: v
                    for k, v in arguments.items()
                    if k in visible and v not in (None, "")
                },
            },
        )
        result = await self.session.call_tool(name, arguments)
        ok = not result.isError and result.structuredContent is not None
        data = result.structuredContent or {}
        summary = "Request declined"
        if ok:
            if "restaurants" in data:
                summary = f"{len(data['restaurants'])} restaurants"
            elif "dishes" in data:
                summary = f"{len(data['dishes'])} dishes"
            elif "status" in data:
                summary = data["status"].replace("_", " ").capitalize()
            elif "total" in data:
                summary = f"Total ₹{data['total']:g}"
            else:
                summary = "Completed"
        self.emit("tool_completed", {"name": name, "ok": ok, "summary": summary})
        if not ok:
            raise ToolFailure(name)
        if name in {"view_cart", "add_to_cart"}:
            self.emit("cart_updated", data)
        return data


@asynccontextmanager
async def commerce(app, authorization, emit):
    async with (
        httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            headers={"Authorization": authorization},
            timeout=30,
        ) as client,
        streamable_http_client("http://127.0.0.1:8000/mcp", http_client=client) as (
            read,
            write,
            _,
        ),
        ClientSession(read, write) as session,
    ):
        await session.initialize()
        yield Commerce(session, emit)
