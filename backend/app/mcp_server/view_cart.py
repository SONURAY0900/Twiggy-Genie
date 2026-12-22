from app.services.cart import locked_cart, snapshot

from .add_to_cart import Cart
from .runtime import execute


async def view_cart() -> Cart:
    """Read your current cart, quantities, total in rupees, delivery minutes and budget warning."""
    return await execute(Cart, lambda db, uid: snapshot(db, *locked_cart(db, uid)))
