from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, StrictBool

from app.api.orders import Approval
from app.services.checkout import place

from .runtime import execute


class Placement(BaseModel):
    status: Literal["PLACED", "SECOND_APPROVAL_REQUIRED"]
    total: float
    order_id: UUID | None = None
    eta_minutes: int | None = None
    placed_at: datetime | None = None
    confirmation_id: UUID | None = None


async def place_order(
    confirmation_id: UUID,
    confirmed: StrictBool,
    accept_over_budget: StrictBool = False,
    second_approval: StrictBool = False,
) -> Placement:
    """Only after the user approves the displayed preview, send confirmed=true. Require explicit permission for accept_over_budget. For SECOND_APPROVAL_REQUIRED ask again, then repeat with second_approval=true and the same ID."""
    approval = Approval(
        confirmation_id=confirmation_id,
        confirmed=confirmed,
        accept_over_budget=accept_over_budget,
        second_approval=second_approval,
    )
    return await execute(Placement, lambda db, uid: place(db, uid, approval))
