from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.services.tracking import read_orders

from .runtime import execute


class Event(BaseModel):
    status: str
    occurred_at: datetime


class Line(BaseModel):
    dish_id: str
    name: str
    quantity: int
    unit_price_paise: int


class Order(BaseModel):
    order_id: UUID
    restaurant_id: str
    status: str
    total: float
    placed_at: datetime
    eta_minutes: int
    estimated_delivery: datetime
    address: str
    items: list[Line]
    history: list[Event]


async def track_order(order_id: UUID) -> Order:
    """Get your order status, delivery estimate, purchased items and timestamped history."""
    return await execute(Order, lambda db, uid: read_orders(db, uid, order_id))
