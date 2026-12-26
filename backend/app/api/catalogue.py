from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field, model_validator

from app.api.auth import User, profile_for
from app.core.db import DB, query
from app.guardrails.catalogue import known_restaurant
from app.services.catalogue import catalogue
from app.services.geo import CENTERS

router = APIRouter(tags=["Catalogue"])


class Filters(BaseModel):
    browse: bool = False
    city: str | None = None

    @model_validator(mode="after")
    def validate_city(self):
        if self.city is not None and (
            not self.browse or (self.city != "all" and self.city not in CENTERS)
        ):
            raise ValueError("Choose a supported city in browse mode")
        return self

    q: str = Field(default="", max_length=100)
    cuisine: str = Field(default="", max_length=100)
    veg: bool | None = None
    max_price: int | None = Field(default=None, ge=0)
    min_rating: float = Field(default=0, ge=0, le=5)
    max_eta: int = Field(default=100000, ge=0)
    min_spice: int = Field(default=0, ge=0, le=5)


class RestaurantInfo(BaseModel):
    id: str
    name: str
    city: str
    cuisine: str
    rating: float
    is_open: bool
    open_hours: str
    price_band: int


class RestaurantCard(RestaurantInfo):
    min_price: float
    eta_minutes: int | None
    matches: int


class MenuDish(BaseModel):
    id: str
    name: str
    restaurant_id: str
    price: float
    rating: float
    veg_type: str
    allergens: list[str]
    jain_friendly: bool
    spice_level: int
    prep_minutes: int
    eta_minutes: int | None
    disabled_reason: str | None = None


class RestaurantMenu(RestaurantInfo):
    dishes: list[MenuDish]


@router.get("/restaurants", response_model=list[RestaurantCard])
def search(uid: User, db: DB, filters: Annotated[Filters, Query()]):
    matches = catalogue(db, profile_for(db, uid), filters)
    for r in matches:
        dishes = r.pop("dishes")
        r.update(
            min_price=min(d["price"] for d in dishes),
            eta_minutes=min(
                (d["eta_minutes"] for d in dishes if d["eta_minutes"] is not None),
                default=None,
            ),
            matches=len(dishes),
        )
    return matches


@router.get(
    "/restaurants/{restaurant_id}/menu",
    response_model=RestaurantMenu,
    response_model_exclude_unset=True,
)
def menu(restaurant_id: str, uid: User, db: DB, filters: Annotated[Filters, Query()]):
    profile = profile_for(db, uid)
    restaurant = query(
        db,
        "SELECT id,name,is_open,city,cuisine,open_hours,rating,price_band FROM twiggy.restaurants WHERE id=:rid AND (:city='all' OR city=:city)",
        rid=restaurant_id,
        city=filters.city if filters.browse and filters.city else profile["city"],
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


class DishFilters(Filters):
    offset: int = Field(default=0, ge=0)
    sort: Literal["rating", "price", "eta", "recommended"] = "recommended"


class DishResult(MenuDish):
    city: str
    restaurant: str
    cuisine: str


class DishPage(BaseModel):
    total: int
    restaurants: int
    dishes: list[DishResult]


@router.get("/dishes")
def browse_dishes(
    uid: User, db: DB, filters: Annotated[DishFilters, Query()]
) -> DishPage:
    profile = profile_for(db, uid)
    options = filters.model_copy(update={"browse": True, "city": filters.city or "all"})
    venues = catalogue(db, profile, options)
    pairs = [(r, d) for r in venues for d in r["dishes"]]

    def key(pair):
        venue, dish = pair
        score = {
            "price": dish["price"],
            "rating": -dish["rating"],
            "eta": dish["eta_minutes"] or float("inf"),
            "recommended": (
                venue["city"] != profile["city"],
                bool(dish["disabled_reason"]),
                -dish["rating"],
            ),
        }
        return not venue["is_open"], score[filters.sort]

    pairs.sort(key=key)
    return DishPage(
        total=len(pairs),
        restaurants=len(venues),
        dishes=[
            DishResult(**d, restaurant=r["name"], city=r["city"], cuisine=r["cuisine"])
            for r, d in pairs[filters.offset : filters.offset + 48]
        ],
    )
