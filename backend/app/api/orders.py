from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, StrictBool, field_validator

from app.api.auth import User
from app.core.db import DB
from app.services.checkout import place, preview

router = APIRouter(prefix="/orders", tags=["Orders"])


class Approval(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirmation_id: UUID
    confirmed: StrictBool
    accept_over_budget: StrictBool = False
    second_approval: StrictBool = False

    @field_validator("confirmed")
    @classmethod
    def explicit_yes(cls, v):
        if not v:
            raise ValueError("Approval required")
        return v


@router.post("/preview")
def preview_order(uid: User, db: DB):
    return preview(db, uid)


@router.post("")
def place_order(body: Approval, uid: User, db: DB):
    return place(db, uid, body)
