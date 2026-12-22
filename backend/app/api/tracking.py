from uuid import UUID

from fastapi import APIRouter, Query

from app.api.auth import User
from app.core.db import DB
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
