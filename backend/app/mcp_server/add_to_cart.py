from typing import Annotated, Literal

from pydantic import BaseModel, Field

from app.services.cart import edit, replace_line

from .runtime import execute


class Item(BaseModel):
    dish_id: str
    name: str
    quantity: int
    price: float
    price_paise: int
    allergens: list[str]
    veg_type: str
    jain_friendly: bool


class Cart(BaseModel):
    max_total: float | None
    restaurant_id: str | None
    version: int
    items: list[Item]
    total: float
    total_paise: int
    over_budget: bool
    eta_minutes: int


async def add_to_cart(
    dish_id: str,
    replace_dish_id: str | None = None,
    quantity: Annotated[int, Field(strict=True, ge=1, le=100)] = 1,
    action: Literal["add", "set", "remove"] = "add",
    max_total: Annotated[int, Field(strict=True, gt=0, le=1000000)] | None = None,
) -> Cart:
    """Add portions by dish ID. Use set for absolute quantity or remove for a line. Pass any explicit whole-cart cap in rupees as max_total. It can only decrease until empty. Edits invalidate previews."""
    if replace_dish_id is not None:
        if action != "add":
            raise ValueError("Replacement requires add")
        return await execute(
            Cart,
            lambda db, uid: replace_line(
                db, uid, replace_dish_id, dish_id, quantity, max_total
            ),
        )
    amount = 0 if action == "remove" else quantity
    return await execute(
        Cart,
        lambda db, uid: edit(
            db, uid, dish_id, amount, increment=action == "add", max_total=max_total
        ),
    )
