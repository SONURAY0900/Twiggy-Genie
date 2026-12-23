import json

from fastapi import HTTPException

from app.core.db import query
from app.services.cart import locked_cart, snapshot


def preview(db, uid):
    profile, cart = locked_cart(db, uid)
    view = snapshot(db, profile, cart, checkout=True)
    # Profile and cart are already locked. Only the latest preview may be used.
    query(
        db,
        """UPDATE twiggy.order_confirmations SET expires_at=clock_timestamp()
        WHERE cart_id=:cart AND used_at IS NULL AND expires_at>clock_timestamp()""",
        cart=cart["id"],
    )
    confirmation = query(
        db,
        """INSERT INTO twiggy.order_confirmations
        (user_id,cart_id,cart_version,profile_version,total_paise,address,expires_at,preview_snapshot)
        VALUES (:uid,:cid,:cv,:pv,:total,:address,clock_timestamp()+interval '5 minutes',CAST(:snapshot AS json))
        RETURNING id AS confirmation_id,expires_at""",
        uid=uid,
        cid=cart["id"],
        cv=cart["version"],
        pv=profile["version"],
        total=view["total_paise"],
        address=profile["address"],
        snapshot=json.dumps(view),
    ).one()
    return {
        **view,
        **confirmation,
        "address": profile["address"],
        "requires_second_approval": view["total_paise"] > 200000,
    }


def place(db, uid, request):
    profile, cart = locked_cart(db, uid)
    cid = request.confirmation_id
    confirmation = query(
        db,
        """SELECT * FROM twiggy.order_confirmations
        WHERE id=:id AND user_id=:uid AND cart_id=:cart AND cart_version=:cv AND profile_version=:pv
        AND used_at IS NULL AND expires_at>clock_timestamp() FOR UPDATE""",
        id=cid,
        uid=uid,
        cart=cart["id"],
        cv=cart["version"],
        pv=profile["version"],
    ).first()
    if not confirmation:
        raise HTTPException(409, "Invalid or stale confirmation. Preview again.")
    view = snapshot(db, profile, cart, checkout=True)
    total = view["total_paise"]
    if (
        total != confirmation["total_paise"]
        or view != confirmation["preview_snapshot"]
        or profile["address"] != confirmation["address"]
    ):
        raise HTTPException(409, "Order changed. Preview again.")
    if view["over_budget"] and not request.accept_over_budget:
        raise HTTPException(
            409, "Explicit approval required to exceed your default budget"
        )
    high = total > 200000
    if high and confirmation["approvals"] == 0:
        if request.second_approval:
            raise HTTPException(409, "First approval required")
        query(
            db, "UPDATE twiggy.order_confirmations SET approvals=1 WHERE id=:id", id=cid
        )
        return {
            "status": "SECOND_APPROVAL_REQUIRED",
            "confirmation_id": cid,
            "total": view["total"],
        }
    if high != request.second_approval:
        raise HTTPException(409, "Wrong approval stage")
    # Record the delivery endpoints only after the original preview was verified.
    origin = query(
        db,
        "SELECT lat,lng FROM twiggy.restaurants WHERE id=:rid",
        rid=cart["restaurant_id"],
    ).one()
    route = {
        "restaurant": dict(origin),
        "home": {"lat": profile["lat"], "lng": profile["lng"]},
    }
    consumed = query(
        db,
        """UPDATE twiggy.order_confirmations SET used_at=clock_timestamp(), approvals=:count,
        preview_snapshot=CAST(:receipt AS jsonb)
        WHERE id=:id AND used_at IS NULL AND expires_at>clock_timestamp() RETURNING id""",
        id=cid,
        count=2 if high else 1,
        receipt=json.dumps({**view, "route": route}),
    ).first()
    if not consumed:
        raise HTTPException(409, "Confirmation expired")
    order = query(
        db,
        """INSERT INTO twiggy.orders(user_id,confirmation_id,restaurant_id,address,total_paise,eta_minutes)
        VALUES(:uid,:id,:rid,:address,:total,:eta) RETURNING id AS order_id,status,placed_at,eta_minutes""",
        uid=uid,
        id=cid,
        rid=cart["restaurant_id"],
        address=profile["address"],
        total=total,
        eta=view["eta_minutes"],
    ).one()
    query(
        db,
        """INSERT INTO twiggy.order_items(order_id,dish_id,name,unit_price_paise,quantity)
        SELECT :oid,d.id,d.name,d.price_paise,i.quantity FROM twiggy.cart_items i
        JOIN twiggy.dishes d ON d.id=i.dish_id WHERE i.cart_id=:cart""",
        oid=order["order_id"],
        cart=cart["id"],
    )
    query(
        db,
        "INSERT INTO twiggy.order_status_history(order_id,status) VALUES(:oid,'PLACED')",
        oid=order["order_id"],
    )
    query(db, "DELETE FROM twiggy.cart_items WHERE cart_id=:cart", cart=cart["id"])
    query(
        db,
        "UPDATE twiggy.carts SET version=version+1, restaurant_id=NULL,max_total_paise=NULL WHERE id=:cart",
        cart=cart["id"],
    )
    return {**order, "total": view["total"]}
