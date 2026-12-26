"""Validate an optional owner-supplied catalogue without changing the benchmark."""

import argparse
import os
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter
from sqlalchemy import MetaData, Table

from app.database.connection import build_engine
from app.guardrails.diet import GROUPS
from app.services.geo import service_city
from scripts.seed import load_catalogue

Name = Annotated[str, Field(min_length=1, max_length=100, pattern=r"^[^\x00-\x1f]+$")]
Rating = Annotated[float, Field(ge=0, le=5, multiple_of=0.01)]
RestaurantId = Annotated[str, Field(pattern=r"^R[1-9][0-9]{2,7}$")]


class Entry(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", str_strip_whitespace=True)
    name: Name
    rating: Rating


class Restaurant(Entry):
    id: RestaurantId
    city: Name
    cuisine: Name
    description: str = ""
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    is_open: bool
    open_hours: str = Field(
        pattern=r"^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$"
    )
    price_band: int = Field(ge=1, le=4)


class Dish(Entry):
    id: str = Field(pattern=r"^D[1-9][0-9]{3,8}$")
    restaurant_id: RestaurantId
    veg_type: Literal["veg", "egg", "nonveg"]
    jain_friendly: bool
    allergens: list[str]
    spice_level: int = Field(ge=0, le=5)
    prep_minutes: int = Field(ge=1, le=1440)
    price: int = Field(ge=1, le=21474836)


def load_extra(folder: Path):
    restaurants = TypeAdapter(list[Restaurant]).validate_json(
        (folder / "restaurants.json").read_bytes()
    )
    dishes = TypeAdapter(list[Dish]).validate_json(
        (folder / "dishes.json").read_bytes()
    )
    ids = {r.id for r in restaurants}
    if (
        not ids
        or len(ids) != len(restaurants)
        or len({d.id for d in dishes}) != len(dishes)
    ):
        raise ValueError("Missing restaurants or duplicate IDs")
    if ids != {d.restaurant_id for d in dishes}:
        raise ValueError(
            "Every new restaurant needs a menu and every dish needs a new restaurant"
        )
    for base, extra in zip(load_catalogue(), (restaurants, dishes), strict=True):
        if {r["id"] for r in base}.intersection(r.id for r in extra):
            raise ValueError("ID already exists in the original dataset")
    for r in restaurants:
        if service_city(r.lat, r.lng) != r.city:
            raise ValueError(f"Unsupported location for {r.id}")
    rows = []
    for d in dishes:
        if set(d.allergens) - GROUPS.keys() or (
            d.jain_friendly and d.veg_type != "veg"
        ):
            raise ValueError(f"Check diet and allergens for {d.id}")
        rows.append({**d.model_dump(exclude={"price"}), "price_paise": d.price * 100})
    return [r.model_dump() for r in restaurants], rows


def configured_extra():
    folder = os.getenv("TWIGGY_EXTRA_CATALOGUE")
    return load_extra(Path(folder)) if folder else ([], [])


def insert_extra(connection, data):
    for name, rows in zip(("restaurants", "dishes"), data, strict=True):
        table = Table(name, MetaData(), schema="twiggy", autoload_with=connection)
        connection.execute(table.insert(), rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("--insert", action="store_true")
    args = parser.parse_args()
    data = load_extra(args.folder)
    print(f"Validated {len(data[0])} restaurants and {len(data[1])} dishes")
    if args.insert:
        with build_engine().begin() as db:
            insert_extra(db, data)
        print("Imported additional menus")
