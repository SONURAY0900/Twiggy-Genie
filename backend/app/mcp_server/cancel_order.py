from uuid import UUID

from app.services.tracking import read_orders

from .runtime import execute
from .track_order import Order


async def cancel_order(order_id: UUID) -> Order:
    """Cancel your order only on explicit request while PLACED or ACCEPTED. Return its updated timeline."""
    return await execute(
        Order, lambda db, uid: read_orders(db, uid, order_id, cancel=True)
    )
