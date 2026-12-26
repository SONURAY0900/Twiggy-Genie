"""Only approved catalogue fields may reach tools. Descriptions are never selected."""

from functools import cache

from scripts.seed import load_catalogue
from scripts.supplement import configured_extra


@cache
def reference():
    restaurants, dishes = load_catalogue()
    extra_restaurants, extra_dishes = configured_extra()
    restaurants.extend(extra_restaurants)
    dishes.extend(extra_dishes)
    return (
        {
            r["id"]: (r["name"], r["city"], r["cuisine"], r["open_hours"])
            for r in restaurants
        },
        {
            d["id"]: (
                d["restaurant_id"],
                d["name"],
                d["veg_type"],
                d["jain_friendly"],
                frozenset(d["allergens"]),
            )
            for d in dishes
        },
    )


def known_restaurant(rid, name, city, cuisine, hours):
    return reference()[0].get(rid) == (name, city, cuisine, hours)


def known_dish(row):
    original = reference()[1].get(row["id"])
    if not original:
        return False
    # Additional declared allergens are conservative. Missing ones must block sale.
    return original[:4] == (
        row["restaurant_id"],
        row["name"],
        row["veg_type"],
        row["jain_friendly"],
    ) and original[4].issubset(row["allergens"])


def display_name(dish_id, name):
    original = reference()[1].get(dish_id)
    return name if original and name == original[1] else "Unavailable item"
