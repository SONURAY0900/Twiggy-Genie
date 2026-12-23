import asyncio
import json
from contextlib import contextmanager
from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Query
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, ConfigDict, Field, StrictBool
from sse_starlette.sse import EventSourceResponse
from starlette.concurrency import run_in_threadpool

from app.api.auth import User
from app.core.db import DB, transaction
from app.services.cart import reorder
from app.services.tracking import read_orders

router = APIRouter(prefix="/orders", tags=["Orders"])


class OrderSummary(BaseModel):
    order_id: UUID
    restaurant_id: str
    restaurant_name: str
    status: str
    total: float
    placed_at: datetime
    eta_minutes: int
    estimated_delivery: datetime
    eta_start: datetime
    eta_end: datetime
    server_time: datetime
    item_count: int


class Pin(BaseModel):
    lat: float
    lng: float


class DeliveryRoute(BaseModel):
    restaurant: Pin
    home: Pin


class PurchasedItem(BaseModel):
    dish_id: str
    name: str
    quantity: int
    unit_price_paise: int


class Milestone(BaseModel):
    status: str
    occurred_at: datetime


class OrderDetails(OrderSummary):
    address: str
    route: DeliveryRoute | None
    items: list[PurchasedItem]
    history: list[Milestone]


@router.get("", response_model=list[OrderSummary])
def history(
    uid: User, db: DB, limit: int = Query(20, ge=1, le=50), offset: int = Query(0, ge=0)
):
    return read_orders(db, uid, limit=limit, offset=offset)


@router.get("/{order_id}", response_model=OrderDetails)
def track(order_id: UUID, uid: User, db: DB):
    return read_orders(db, uid, order_id, delivery=True)


class Reorder(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_version: int = Field(strict=True, ge=1)
    replace_existing: StrictBool = False


@router.post("/{order_id}/reorder")
def reorder_items(order_id: UUID, body: Reorder, uid: User, db: DB):
    return reorder(db, uid, order_id, body.expected_version, body.replace_existing)


@router.post("/{order_id}/cancel", response_model=OrderDetails)
def cancel(order_id: UUID, uid: User, db: DB):
    return read_orders(db, uid, order_id, cancel=True, delivery=True)


@router.get("/{order_id}/stream", response_class=EventSourceResponse)
def stream_order(order_id: UUID, uid: User, db: DB):
    initial = read_orders(db, uid, order_id, delivery=True)

    def refresh():
        with contextmanager(transaction)() as conn:
            return read_orders(conn, uid, order_id, delivery=True)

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
