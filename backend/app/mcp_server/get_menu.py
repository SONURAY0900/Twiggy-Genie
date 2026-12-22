from pydantic import BaseModel

from app.api.catalogue import Filters, menu

from .runtime import execute


class Dish(BaseModel):
    id: str
    restaurant_id: str
    name: str
    price: float
    rating: float
    veg_type: str
    allergens: list[str]
    jain_friendly: bool
    spice_level: int
    prep_minutes: int
    eta_minutes: int


class Menu(BaseModel):
    id: str
    name: str
    is_open: bool
    dishes: list[Dish]


async def get_menu(
    restaurant_id: str,
    q: str = "",
    veg: bool | None = None,
    max_price: int | None = None,
    min_spice: int = 0,
    max_eta: int = 100000,
) -> Menu:
    """Read eligible dishes for one restaurant ID. Filter by name, veg, price in rupees, minimum spice and delivery minutes."""
    filters = Filters(
        q=q, veg=veg, max_price=max_price, min_spice=min_spice, max_eta=max_eta
    )
    return await execute(Menu, lambda db, uid: menu(restaurant_id, uid, db, filters))
