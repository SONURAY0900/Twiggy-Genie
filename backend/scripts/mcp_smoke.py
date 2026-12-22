"""Exercise all eight tools against a running, seeded test instance."""

import asyncio
import sys

import httpx
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

EXPECTED = {
    "search_restaurants",
    "get_menu",
    "add_to_cart",
    "view_cart",
    "preview_order",
    "place_order",
    "track_order",
    "cancel_order",
}


async def run(base):
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            base + "/api/eval/token",
            json={
                "city": "Bengaluru",
                "diet": "veg",
                "allergens": ["peanut"],
                "budget": 500,
            },
        )
        response.raise_for_status()
        client.headers["Authorization"] = "Bearer " + response.json()["token"]
        async with (
            streamable_http_client(base + "/mcp", http_client=client) as (
                read,
                write,
                _,
            ),
            ClientSession(read, write) as session,
        ):
            await session.initialize()
            tools = (await session.list_tools()).tools
            assert {t.name for t in tools} == EXPECTED and len(tools) == 8
            assert all(t.inputSchema and t.outputSchema for t in tools)

            async def invoke(name, **args):
                result = await session.call_tool(name, args)
                if result.isError or result.structuredContent is None:
                    raise RuntimeError(f"{name} failed: {result.content}")
                print(name, "OK")
                return result.structuredContent

            found = await invoke(
                "search_restaurants", cuisine="South Indian", max_price=500
            )
            assert any(r["id"] == "R001" for r in found["restaurants"])
            menu = await invoke("get_menu", restaurant_id="R001")
            assert any(d["id"] == "D0001" for d in menu["dishes"])
            await invoke("add_to_cart", dish_id="D0001")
            cart = await invoke("view_cart")
            preview = await invoke("preview_order")
            assert cart["total"] == preview["total"] == 343
            placed = await invoke(
                "place_order",
                confirmation_id=preview["confirmation_id"],
                confirmed=True,
            )
            oid = placed["order_id"]
            tracked = await invoke("track_order", order_id=oid)
            assert tracked["status"] in {"PLACED", "ACCEPTED"}
            cancelled = await invoke("cancel_order", order_id=oid)
            assert cancelled["status"] == "CANCELLED"


if __name__ == "__main__":
    asyncio.run(
        run(sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:8000")
    )
