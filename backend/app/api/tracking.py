import asyncio
import json
from contextlib import contextmanager
from uuid import UUID

from fastapi import APIRouter, Query
from fastapi.encoders import jsonable_encoder
from sse_starlette.sse import EventSourceResponse
from starlette.concurrency import run_in_threadpool

from app.api.auth import User
from app.core.db import DB, transaction
from app.services.tracking import read_orders

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.get("")
def history(
    uid: User, db: DB, limit: int = Query(20, ge=1, le=50), offset: int = Query(0, ge=0)
):
    return read_orders(db, uid, limit=limit, offset=offset)


@router.get("/{order_id}")
def track(order_id: UUID, uid: User, db: DB):
    return read_orders(db, uid, order_id)


@router.post("/{order_id}/cancel")
def cancel(order_id: UUID, uid: User, db: DB):
    return read_orders(db, uid, order_id, cancel=True)


@router.get("/{order_id}/stream", response_class=EventSourceResponse)
def stream_order(order_id: UUID, uid: User, db: DB):
    initial = read_orders(db, uid, order_id)

    def refresh():
        with contextmanager(transaction)() as conn:
            return read_orders(conn, uid, order_id)

    async def updates():
        current = initial
        previous = None
        # Close periodically so reconnecting clients revalidate their access token.
        for _ in range(30):
            if current["status"] != previous:
                yield {"event": "order", "data": json.dumps(jsonable_encoder(current))}
                previous = current["status"]
            if previous in {"DELIVERED", "CANCELLED"}:
                return
            await asyncio.sleep(10)
            current = await run_in_threadpool(refresh)

    return EventSourceResponse(updates(), headers={"Cache-Control": "no-store"})
