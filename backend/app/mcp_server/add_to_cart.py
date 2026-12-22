from typing import Annotated, Literal

from pydantic import BaseModel, Field

from app.services.cart import edit

from .runtime import execute


class Item(BaseModel):
    dish_id: str
    name: str
    quantity: int
    price: float
    price_paise: int
    allergens: list[str]
    veg_type: str


class Cart(BaseModel):
    restaurant_id: str | None
    version: int
    items: list[Item]
    total: float
    total_paise: int
    over_budget: bool
    eta_minutes: int


async def add_to_cart(
    dish_id: str,
    quantity: Annotated[int, Field(strict=True, ge=1, le=100)] = 1,
    action: Literal["add", "set", "remove"] = "add",
) -> Cart:
    """Add portions by dish ID. Use set for an absolute quantity, remove to delete a line. Changes invalidate checkout previews. Never substitute an unsafe item."""
    amount = 0 if action == "remove" else quantity
    return await execute(
        Cart, lambda db, uid: edit(db, uid, dish_id, amount, increment=action == "add")
    )
