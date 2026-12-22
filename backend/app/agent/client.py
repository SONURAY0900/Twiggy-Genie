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
        self.emit("tool_started", {"name": name})
        result = await self.session.call_tool(name, arguments)
        ok = not result.isError and result.structuredContent is not None
        self.emit("tool_completed", {"name": name, "ok": ok})
        if not ok:
            raise ToolFailure(name)
        data = result.structuredContent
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
