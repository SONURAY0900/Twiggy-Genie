from datetime import datetime
from uuid import UUID

from app.services.checkout import preview

from .add_to_cart import Cart
from .runtime import execute


class Preview(Cart):
    confirmation_id: UUID
    expires_at: datetime
    address: str
    requires_second_approval: bool


async def preview_order() -> Preview:
    """Preview the exact cart. Show items, address, total, ETA and budget warnings. Wait for explicit approval before using the five-minute confirmation ID."""
    return await execute(Preview, preview)
