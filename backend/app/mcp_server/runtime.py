from contextlib import contextmanager
from contextvars import ContextVar
from uuid import UUID

from fastapi import HTTPException
from mcp.server.fastmcp.exceptions import ToolError
from starlette.concurrency import run_in_threadpool

from app.api.auth import current_user
from app.core.db import transaction

principal: ContextVar[tuple[UUID, bool]] = ContextVar("twiggy_principal")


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
