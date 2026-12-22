from math import asin, ceil, cos, radians, sin, sqrt

from app.core.db import query


def travel(profile, restaurant):
    if profile["lat"] is None or profile["lng"] is None:
        raise ValueError("Missing delivery coordinates")
    lat1, lat2 = map(radians, (profile["lat"], restaurant["lat"]))
    delta = radians(restaurant["lng"] - profile["lng"])
    a = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin(delta / 2) ** 2
    km = 12742 * asin(sqrt(min(1, a)))
    return ceil(km * 60 / 20)


def safe(profile, dish):
    if set(profile["allergens"]).intersection(dish["allergens"]):
        return False
    kind = dish["veg_type"]
    return {
        "veg": kind == "veg",
        "jain": kind == "veg" and dish["jain_friendly"],
        "eggetarian": kind in ("veg", "egg"),
        "nonveg": True,
    }[profile["diet"]]


def catalogue(db, profile, filters, rid=None):
    rows = query(
        db,
        """SELECT r.id as rid,r.name as restaurant,r.cuisine,r.city,r.lat,r.lng,
        r.rating as restaurant_rating,r.open_hours,r.price_band,d.*
        FROM twiggy.restaurants r JOIN twiggy.dishes d ON r.id=d.restaurant_id
        WHERE r.city=:city AND r.is_open AND r.rating>=:rating
        AND (:rid='' OR r.id=:rid)
        AND (:cuisine='' OR lower(r.cuisine)=lower(:cuisine))
        ORDER BY r.rating DESC,r.id,d.rating DESC,d.id""",
        city=profile["city"],
        rating=filters.min_rating,
        rid=rid or "",
        cuisine=filters.cuisine,
    )
    results = {}
    for row in rows:
        if not safe(profile, row):
            continue
        if filters.veg is not None and (row["veg_type"] == "veg") != filters.veg:
            continue
        if (
            filters.max_price is not None
            and row["price_paise"] > filters.max_price * 100
        ):
            continue
        if (
            filters.q.casefold()
            not in (row["restaurant"] + " " + row["name"]).casefold()
        ):
            continue
        eta = travel(profile, row) + row["prep_minutes"]
        if eta > filters.max_eta or row["spice_level"] < filters.min_spice:
            continue
        restaurant = results.setdefault(
            row["rid"],
            {
                "id": row["rid"],
                "name": row["restaurant"],
                "city": row["city"],
                "cuisine": row["cuisine"],
                "rating": row["restaurant_rating"],
                "is_open": True,
                "open_hours": row["open_hours"],
                "price_band": row["price_band"],
                "dishes": [],
            },
        )
        dish = {
            k: row[k]
            for k in (
                "id",
                "name",
                "restaurant_id",
                "veg_type",
                "jain_friendly",
                "allergens",
                "spice_level",
                "rating",
                "prep_minutes",
            )
        }
        restaurant["dishes"].append(
            {**dish, "price": row["price_paise"] / 100, "eta_minutes": eta}
        )
    return list(results.values())
