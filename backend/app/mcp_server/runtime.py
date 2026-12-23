from contextlib import contextmanager
from contextvars import ContextVar
from uuid import UUID

from fastapi import HTTPException
from mcp.server.fastmcp.exceptions import ToolError
from starlette.concurrency import run_in_threadpool

from app.api.auth import current_user
from app.api.mcp_tokens import digest
from app.core.db import query, transaction

principal: ContextVar[tuple[UUID, bool]] = ContextVar("twiggy_principal")


def token_identity(token: str):
    with contextmanager(transaction)() as db:
        user = query(
            db,
            """SELECT u.is_eval,u.id,u.auth_user_id FROM twiggy.mcp_tokens t
            JOIN twiggy.users u ON u.id=t.user_id
            WHERE t.digest=:digest AND t.expires_at>clock_timestamp()""",
            digest=digest(token),
        ).first()
        if not user:
            raise HTTPException(401, "Invalid or expired MCP token")
        return (
            user["id"] if user["is_eval"] else user["auth_user_id"],
            user["is_eval"],
        )


async def execute(model, operation):
    """Validate the output before committing. Never serialize database exceptions."""
    subject = principal.get()

    def run():
        try:
            with contextmanager(transaction)() as db:
                uid = current_user(subject, db)
                return model.model_validate(operation(db, uid))
        except HTTPException as exc:
            raise ToolError(exc.detail) from None
        except Exception:  # noqa: BLE001 - FastMCP otherwise exposes raw exception text
            raise ToolError("Unable to complete commerce operation") from None

    return await run_in_threadpool(run)
