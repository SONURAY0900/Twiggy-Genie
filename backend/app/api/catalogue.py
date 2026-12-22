from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from app.api.auth import User, profile_for
from app.core.db import DB, query
from app.guardrails.catalogue import known_restaurant
from app.services.catalogue import catalogue

router = APIRouter(tags=["Catalogue"])


class Filters(BaseModel):
    q: str = Field(default="", max_length=100)
    cuisine: str = Field(default="", max_length=100)
    veg: bool | None = None
    max_price: int | None = Field(default=None, ge=0)
    min_rating: float = Field(default=0, ge=0, le=5)
    max_eta: int = Field(default=100000, ge=0)
    min_spice: int = Field(default=0, ge=0, le=5)


@router.get("/restaurants")
def search(uid: User, db: DB, filters: Annotated[Filters, Query()]):
    matches = catalogue(db, profile_for(db, uid), filters)
    for r in matches:
        dishes = r.pop("dishes")
        r.update(
            min_price=min(d["price"] for d in dishes),
            eta_minutes=min(d["eta_minutes"] for d in dishes),
            matches=len(dishes),
        )
    return matches


@router.get("/restaurants/{restaurant_id}/menu")
def menu(restaurant_id: str, uid: User, db: DB, filters: Annotated[Filters, Query()]):
    profile = profile_for(db, uid)
    restaurant = query(
        db,
        "SELECT id,name,is_open,city,cuisine,open_hours FROM twiggy.restaurants WHERE id=:rid AND city=:city",
        rid=restaurant_id,
        city=profile["city"],
    ).first()
    if not restaurant or not known_restaurant(
        restaurant_id,
        restaurant["name"],
        restaurant["city"],
        restaurant["cuisine"],
        restaurant["open_hours"],
    ):
        raise HTTPException(404, "Restaurant unavailable in your city")
    result = catalogue(db, profile, filters, restaurant_id)
    return result[0] if result else {**restaurant, "dishes": []}
