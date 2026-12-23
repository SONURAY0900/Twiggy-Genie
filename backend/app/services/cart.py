from fastapi import HTTPException

from app.api.auth import profile_for
from app.core.db import query
from app.guardrails.catalogue import display_name, known_dish, known_restaurant
from app.guardrails.diet import GROUPS, safe
from app.services.catalogue import travel


def locked_cart(db, uid):
    # All writes acquire the profile first, including checkout and profile changes.
    profile = profile_for(db, uid, lock=True)
    query(
        db,
        "INSERT INTO twiggy.carts(user_id) VALUES(:uid) ON CONFLICT DO NOTHING",
        uid=uid,
    )
    cart = query(
        db, "SELECT * FROM twiggy.carts WHERE user_id=:uid FOR UPDATE", uid=uid
    ).one()
    return profile, cart


def check_dish(profile, item):
    if not known_dish(item) or not known_restaurant(
        item["restaurant_id"],
        item["restaurant"],
        item["city"],
        item["cuisine"],
        item["open_hours"],
    ):
        raise HTTPException(409, "Catalogue details changed. Choose another item.")
    if not item["is_open"] or item["city"] != profile["city"]:
        raise HTTPException(409, "Restaurant closed or outside your city")
    if not safe(profile, item):
        raise HTTPException(409, "Dish conflicts with your diet or allergens")


def snapshot(db, profile, cart, checkout=False):
    rows = query(
        db,
        """SELECT d.*,i.quantity,r.city,r.lat,r.lng,r.is_open,r.name AS restaurant,r.cuisine,r.open_hours
        FROM twiggy.cart_items i JOIN twiggy.dishes d ON i.dish_id=d.id
        JOIN twiggy.restaurants r ON d.restaurant_id=r.id WHERE i.cart_id=:cart
        ORDER BY d.id FOR SHARE OF r,d""",
        cart=cart["id"],
    ).all()
    if checkout and not rows:
        raise HTTPException(409, "Cart is empty")
    items = []
    for row in rows:
        if checkout:
            check_dish(profile, row)
        items.append(
            {
                "dish_id": row["id"],
                "name": display_name(row["id"], row["name"]),
                "quantity": row["quantity"],
                "price_paise": row["price_paise"],
                "price": row["price_paise"] / 100,
                "allergens": [
                    a if a in GROUPS else "unknown" for a in row["allergens"]
                ],
                "veg_type": row["veg_type"],
                "jain_friendly": row["jain_friendly"],
            }
        )
    total = sum(i["price_paise"] * i["quantity"] for i in items)
    limit = cart["max_total_paise"]
    if checkout and limit is not None and total > limit:
        raise HTTPException(409, "Cart exceeds the explicit spending limit")
    if total > 2_147_483_647:
        raise HTTPException(409, "Cart total exceeds supported amount")
    return {
        "restaurant_id": cart["restaurant_id"],
        "version": cart["version"],
        "items": items,
        "total_paise": total,
        "total": total / 100,
        "max_total": limit / 100 if limit is not None else None,
        "over_budget": total > profile["budget_paise"],
        "eta_minutes": max((r["prep_minutes"] for r in rows), default=0)
        + (travel(profile, rows[0]) if rows else 0),
    }


def edit(db, uid, dish_id, amount, increment=False, max_total=None):
    profile, cart = locked_cart(db, uid)
    cid = cart["id"]
    existing = query(
        db,
        "SELECT quantity FROM twiggy.cart_items WHERE cart_id=:cid AND dish_id=:dish",
        cid=cid,
        dish=dish_id,
    ).first()
    if not increment and not existing:
        raise HTTPException(404, "Cart item missing")
    if existing and increment:
        amount += existing["quantity"]
    if amount > 100:
        raise HTTPException(409, "Maximum 100 portions per dish")
    if amount:
        item = query(
            db,
            """SELECT d.*,r.is_open,r.city,r.name AS restaurant,r.cuisine,r.open_hours FROM twiggy.dishes d
            JOIN twiggy.restaurants r ON r.id=d.restaurant_id WHERE d.id=:dish FOR SHARE""",
            dish=dish_id,
        ).first()
        if not item:
            raise HTTPException(404, "Unknown dish")
        check_dish(profile, item)
        rid = item["restaurant_id"]
        if cart["restaurant_id"] not in (None, rid):
            raise HTTPException(409, "Remove the current restaurant's items first")
        query(
            db,
            "UPDATE twiggy.carts SET restaurant_id=:rid WHERE id=:cid",
            rid=rid,
            cid=cid,
        )
        query(
            db,
            """INSERT INTO twiggy.cart_items(cart_id,dish_id,restaurant_id,quantity)
            VALUES(:cid,:dish,:rid,:amount) ON CONFLICT(cart_id,dish_id)
            DO UPDATE SET quantity=:amount""",
            cid=cid,
            dish=dish_id,
            rid=rid,
            amount=amount,
        )
    else:
        query(
            db,
            "DELETE FROM twiggy.cart_items WHERE cart_id=:cid AND dish_id=:dish",
            cid=cid,
            dish=dish_id,
        )
    updated = query(
        db,
        """UPDATE twiggy.carts SET version=version+1,
        max_total_paise=CASE WHEN EXISTS (SELECT 1 FROM twiggy.cart_items WHERE cart_id=:cid)
        THEN least(max_total_paise,CAST(:limit AS integer)) ELSE NULL END,
        restaurant_id=(SELECT restaurant_id FROM twiggy.cart_items WHERE cart_id=:cid LIMIT 1)
        WHERE id=:cid RETURNING *""",
        limit=max_total * 100 if max_total is not None else None,
        cid=cid,
    ).one()
    return snapshot(db, profile, updated, checkout=bool(amount))


def clear_for_replacement(db, cart):
    """Preserve the spending cap until all replacement dishes pass validation."""
    query(db, "DELETE FROM twiggy.cart_items WHERE cart_id=:cid", cid=cart["id"])
    query(
        db, "UPDATE twiggy.carts SET restaurant_id=NULL WHERE id=:cid", cid=cart["id"]
    )


def reorder(db, uid, order_id, expected_version, replace_existing):
    _, cart = locked_cart(db, uid)
    lines = query(
        db,
        """SELECT i.dish_id,i.quantity FROM twiggy.orders o
        JOIN twiggy.order_items i ON i.order_id=o.id
        WHERE o.user_id=:uid AND o.id=:oid ORDER BY i.dish_id""",
        uid=uid,
        oid=order_id,
    ).all()
    if not lines:
        raise HTTPException(404, "Order not found")
    if cart["version"] != expected_version or (
        cart["restaurant_id"] and not replace_existing
    ):
        raise HTTPException(409, "Cart changed. Review your cart and try again.")
    if cart["restaurant_id"]:
        clear_for_replacement(db, cart)
    # Reuse the same safety checks and current prices as manual additions.
    # Any rejection rolls the entire transaction back, including the clear.
    for line in lines:
        result = edit(db, uid, line["dish_id"], line["quantity"], increment=True)
    return result


def switch_restaurant(db, uid, dish_id, expected_version):
    """Keep the spending limit and roll back the whole switch if edit fails."""
    _, cart = locked_cart(db, uid)
    if not cart["restaurant_id"] or cart["version"] != expected_version:
        raise HTTPException(409, "Cart changed. Review your cart and try again.")
    clear_for_replacement(db, cart)
    result = edit(db, uid, dish_id, 1, increment=True)
    if result["restaurant_id"] == cart["restaurant_id"]:
        raise HTTPException(409, "Choose a different restaurant")
    return result


def replace_line(db, uid, old, new, quantity, max_total):
    """Both edits use the caller's transaction so a failed substitution rolls back."""
    _, cart = locked_cart(db, uid)
    if old == new:
        raise HTTPException(409, "Choose a different replacement")
    if cart["max_total_paise"] is not None:
        previous = cart["max_total_paise"] // 100
        max_total = min(max_total or previous, previous)
    edit(db, uid, old, 0)
    return edit(db, uid, new, quantity, increment=True, max_total=max_total)
