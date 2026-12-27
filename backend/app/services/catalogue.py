from math import ceil

from app.core.db import query
from app.guardrails.catalogue import known_dish, known_restaurant
from app.guardrails.diet import GROUPS, restriction
from app.services.geo import distance_km


def travel(profile, restaurant):
    if profile["lat"] is None or profile["lng"] is None:
        raise ValueError("Missing delivery coordinates")
    km = distance_km(
        profile["lat"], profile["lng"], restaurant["lat"], restaurant["lng"]
    )
    return ceil(km * 60 / 20)


def catalogue(db, profile, filters, rid=None):
    # Only explicit browsing can cross city boundaries or include blocked dishes.
    explore = filters.browse and filters.city is not None
    city = filters.city if explore else profile["city"]
    # Group dishes per venue to avoid transferring and decoding the same
    # location, hours and rating thousands of times on the Home request.
    venues = query(
        db,
        """SELECT r.id as rid,r.name as restaurant,r.cuisine,r.city,r.lat,r.lng,
        r.is_open,r.rating as restaurant_rating,r.open_hours,r.price_band,
        json_agg(d ORDER BY d.rating DESC,d.id) AS menu
        FROM twiggy.restaurants r JOIN twiggy.dishes d ON r.id=d.restaurant_id
        WHERE (:city='all' OR r.city=:city) AND (r.is_open OR :browse) AND r.rating>=:rating
        AND (:rid='' OR r.id=:rid)
        AND (:cuisine='' OR lower(r.cuisine)=lower(:cuisine))
        GROUP BY r.id ORDER BY r.rating DESC,r.id""",
        browse=filters.browse,
        city=city,
        rating=filters.min_rating,
        rid=rid or "",
        cuisine=filters.cuisine,
    )
    results = {}
    for venue in venues:
        if not known_restaurant(
            venue["rid"],
            venue["restaurant"],
            venue["city"],
            venue["cuisine"],
            venue["open_hours"],
        ):
            continue
        base = dict(venue)
        menu = base.pop("menu")
        local = venue["city"] == profile["city"]
        if not local and filters.max_eta < 100000:
            continue
        minutes = travel(profile, venue) if local else None
        for item in menu:
            if not known_dish(item):
                continue
            row = base | item
            reason = restriction(profile, row)
            if reason and not (explore or (rid and filters.browse)):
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
                not in (
                    row["restaurant"]
                    + " "
                    + row["name"]
                    + (" " + row["cuisine"] if filters.browse else "")
                ).casefold()
            ):
                continue
            eta = minutes + row["prep_minutes"] if local else None
            if (eta is not None and eta > filters.max_eta) or row[
                "spice_level"
            ] < filters.min_spice:
                continue
            restaurant = results.setdefault(
                row["rid"],
                {
                    "id": row["rid"],
                    "name": row["restaurant"],
                    "city": row["city"],
                    "cuisine": row["cuisine"],
                    "rating": row["restaurant_rating"],
                    "is_open": row["is_open"],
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
            if filters.browse and (rid or explore):
                dish["allergens"] = [
                    a if a in GROUPS else "unknown" for a in dish["allergens"]
                ]
                if not local:
                    reason = "Outside your delivery city"
                dish["disabled_reason"] = (
                    reason if row["is_open"] else "Restaurant closed"
                )
            restaurant["dishes"].append(
                {**dish, "price": row["price_paise"] / 100, "eta_minutes": eta}
            )
    return list(results.values())
