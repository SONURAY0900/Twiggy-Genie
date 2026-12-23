import hashlib
import secrets
from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel

from app.api.auth import User, profile_for
from app.core.db import DB, query

router = APIRouter(prefix="/mcp-token", tags=["Accounts"])
PREFIX = "twg_mcp_"


def digest(value: str) -> bytes:
    return hashlib.sha256(value.encode()).digest()


class TokenInfo(BaseModel):
    id: UUID
    created_at: datetime
    expires_at: datetime


class IssuedToken(TokenInfo):
    token: str


@router.get("", response_model=TokenInfo | None)
def status(uid: User, db: DB, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return query(
        db,
        "SELECT id,created_at,expires_at FROM twiggy.mcp_tokens WHERE user_id=:uid AND expires_at>now()",
        uid=uid,
    ).first()


@router.post("", response_model=IssuedToken, status_code=201)
def issue(uid: User, db: DB, response: Response):
    profile_for(db, uid, lock=True)
    token = PREFIX + secrets.token_urlsafe(32)
    row = query(
        db,
        """INSERT INTO twiggy.mcp_tokens AS t(user_id,digest,expires_at)
        SELECT id,:digest,now()+CASE WHEN is_eval THEN interval '1 day' ELSE interval '30 days' END
        FROM twiggy.users WHERE id=:uid
        ON CONFLICT(user_id) DO UPDATE SET digest=excluded.digest,id=excluded.id,
        created_at=excluded.created_at,expires_at=excluded.expires_at
        WHERE t.expires_at<=now()
        RETURNING id,created_at,expires_at""",
        uid=uid,
        digest=digest(token),
    ).first()
    if not row:
        raise HTTPException(
            409, "Revoke your active MCP token before creating another."
        )
    response.headers["Cache-Control"] = "no-store"
    return {**row, "token": token}


@router.delete("/{token_id}", status_code=204)
def revoke(token_id: UUID, uid: User, db: DB):
    if not query(
        db,
        "DELETE FROM twiggy.mcp_tokens WHERE user_id=:uid AND id=:tid RETURNING id",
        uid=uid,
        tid=token_id,
    ).first():
        raise HTTPException(404, "Token no longer active.")
