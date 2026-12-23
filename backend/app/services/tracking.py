from datetime import timedelta

from fastapi import HTTPException

from app.core.db import query
from app.guardrails.catalogue import display_name, reference

# Simulated milestones as fractions of the original delivery estimate.
STAGES = (
    ("ACCEPTED", 0.05),
    ("PREPARING", 0.15),
    ("OUT_FOR_DELIVERY", 0.65),
    ("DELIVERED", 1.0),
)


def advance(db, order, now):
    status = order["status"]
    if status in ("DELIVERED", "CANCELLED"):
        return status
    completed = ["PLACED", *(name for name, _ in STAGES)].index(status)
    for stage, fraction in STAGES[completed:]:
        due = order["placed_at"] + timedelta(minutes=order["eta_minutes"] * fraction)
        if now < due:
            break
        query(
            db,
            """INSERT INTO twiggy.order_status_history(order_id,status,occurred_at)
            VALUES(:oid,:stage,:due) ON CONFLICT DO NOTHING""",
            oid=order["id"],
            stage=stage,
            due=due,
        )
        status = stage
    if status != order["status"]:
        query(
            db,
            "UPDATE twiggy.orders SET status=:status WHERE id=:oid",
            status=status,
            oid=order["id"],
        )
    return status


def read_orders(db, uid, oid=None, cancel=False, limit=20, offset=0, delivery=False):
    sql = """SELECT o.*, (SELECT sum(quantity) FROM twiggy.order_items WHERE order_id=o.id) AS item_count
    FROM twiggy.orders o WHERE user_id=:uid"""
    if oid:
        sql += " AND id=:oid"
    rows = query(
        db,
        sql + " ORDER BY placed_at DESC,id LIMIT :limit OFFSET :offset FOR UPDATE",
        uid=uid,
        oid=oid,
        limit=limit,
        offset=offset,
    ).all()
    if oid and not rows:
        raise HTTPException(404, "Order not found")
    now = query(db, "SELECT clock_timestamp() AS stamp").one()["stamp"]
    results = []
    for row in rows:
        status = advance(db, row, now)
        if cancel:
            if status not in ("PLACED", "ACCEPTED"):
                raise HTTPException(409, "Order can no longer be cancelled")
            status = "CANCELLED"
            query(
                db, "UPDATE twiggy.orders SET status='CANCELLED' WHERE id=:oid", oid=oid
            )
            query(
                db,
                "INSERT INTO twiggy.order_status_history(order_id,status,occurred_at) VALUES(:oid,'CANCELLED',:now)",
                oid=oid,
                now=now,
            )
        eta = row["placed_at"] + timedelta(minutes=row["eta_minutes"])
        margin = timedelta(minutes=max(1, round(row["eta_minutes"] * 0.1)))
        results.append(
            {
                "order_id": row["id"],
                "restaurant_id": row["restaurant_id"],
                "status": status,
                "total": row["total_paise"] / 100,
                "placed_at": row["placed_at"],
                "eta_minutes": row["eta_minutes"],
                "estimated_delivery": eta,
                "eta_start": eta - margin,
                "eta_end": eta + margin,
                "server_time": now,
                "restaurant_name": reference()[0].get(
                    row["restaurant_id"], ("Restaurant",)
                )[0],
                "item_count": row["item_count"],
            }
        )
    if not oid:
        return results
    if delivery:
        results[0]["route"] = query(
            db,
            "SELECT preview_snapshot->'route' AS route FROM twiggy.order_confirmations WHERE id=:cid AND user_id=:uid",
            cid=rows[0]["confirmation_id"],
            uid=uid,
        ).one()["route"]
    return {
        **results[0],
        "address": rows[0]["address"],
        "items": [
            {**line, "name": display_name(line["dish_id"], line["name"])}
            for line in query(
                db,
                "SELECT dish_id,name,quantity,unit_price_paise FROM twiggy.order_items WHERE order_id=:oid ORDER BY dish_id",
                oid=oid,
            ).all()
        ],
        "history": query(
            db,
            "SELECT status,occurred_at FROM twiggy.order_status_history WHERE order_id=:oid ORDER BY occurred_at",
            oid=oid,
        ).all(),
    }
