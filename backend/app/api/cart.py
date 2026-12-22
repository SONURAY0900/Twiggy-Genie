from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field

from app.api.auth import User
from app.core.db import DB
from app.services.cart import edit, locked_cart, snapshot

router = APIRouter(prefix="/cart", tags=["Cart"])


class Quantity(BaseModel):
    max_total: int | None = Field(default=None, strict=True, gt=0, le=1000000)
    model_config = ConfigDict(extra="forbid")
    quantity: int = Field(ge=1, le=100, strict=True)


class Add(Quantity):
    dish_id: str
    quantity: int = Field(default=1, ge=1, le=100, strict=True)


@router.get("")
def view(uid: User, db: DB):
    return snapshot(db, *locked_cart(db, uid))


@router.post("/items")
def add(body: Add, uid: User, db: DB):
    return edit(
        db, uid, body.dish_id, body.quantity, increment=True, max_total=body.max_total
    )


@router.patch("/items/{dish_id}")
def update(dish_id: str, body: Quantity, uid: User, db: DB):
    return edit(db, uid, dish_id, body.quantity, max_total=body.max_total)


@router.delete("/items/{dish_id}")
def remove(dish_id: str, uid: User, db: DB):
    return edit(db, uid, dish_id, 0)
