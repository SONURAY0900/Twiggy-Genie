"""Load the supplied catalogue atomically. Run from backend with python -m scripts.seed."""

import json
from collections import Counter
from pathlib import Path

from sqlalchemy import MetaData, Table, select
from sqlalchemy.dialects.postgresql import insert

from app.database.connection import build_engine

DATA = Path(__file__).resolve().parents[2] / "dataset"


def load_catalogue():
    restaurants, dishes = [
        json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))
        for name in ("restaurants", "dishes")
    ]
    ids = {r["id"] for r in restaurants}
    if len(restaurants) != 120 or ids != {f"R{i:03}" for i in range(1, 121)}:
        raise ValueError("Invalid restaurant IDs")
    if len(dishes) != 3000 or {d["id"] for d in dishes} != {
        f"D{i:04}" for i in range(1, 3001)
    }:
        raise ValueError("Invalid dish IDs")
    if Counter(d["restaurant_id"] for d in dishes) != dict.fromkeys(ids, 25):
        raise ValueError("Expected 25 dishes per restaurant")
    for dish in dishes:
        price = dish.pop("price")
        if type(price) is not int or price <= 0:
            raise ValueError("Expected a positive whole rupee price")
        dish["price_paise"] = price * 100
    return restaurants, dishes


def seed(connection):
    for name, rows in zip(("restaurants", "dishes"), load_catalogue(), strict=True):
        table = Table(name, MetaData(), schema="twiggy", autoload_with=connection)
        stmt = insert(table)
        connection.execute(
            stmt.on_conflict_do_update(
                index_elements=[table.c.id],
                set_={c.name: stmt.excluded[c.name] for c in table.c if c.name != "id"},
            ),
            rows,
        )
        stored = connection.execute(
            select(table).where(table.c.id.in_([r["id"] for r in rows]))
        ).mappings()
        actual = {r["id"]: dict(r, rating=float(r["rating"])) for r in stored}
        if actual != {r["id"]: r for r in rows}:
            raise ValueError(f"{name} verification failed")


if __name__ == "__main__":
    with build_engine().begin() as connection:
        seed(connection)
    print("Verified all 120 restaurants and 3,000 dishes.")
