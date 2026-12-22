from pydantic import BaseModel

from app.api.catalogue import Filters, search

from .runtime import execute


class Restaurant(BaseModel):
    id: str
    name: str
    cuisine: str
    city: str
    rating: float
    price_band: int
    open_hours: str
    is_open: bool
    min_price: float
    eta_minutes: int
    matches: int


class Results(BaseModel):
    restaurants: list[Restaurant]


async def search_restaurants(
    q: str = "",
    cuisine: str = "",
    veg: bool | None = None,
    max_price: int | None = None,
    min_rating: float = 0,
    max_eta: int = 100000,
    min_spice: int = 0,
) -> Results:
    """Find open restaurants in the user's city with safe dishes. Price is rupees per dish, ETA is minutes, rating and spice are 0–5. Use get_menu to check a specific dish."""
    filters = Filters(**locals())
    return await execute(
        Results, lambda db, uid: {"restaurants": search(uid, db, filters)}
    )
