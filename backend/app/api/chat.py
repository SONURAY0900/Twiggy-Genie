import asyncio
import json
import logging
from contextlib import contextmanager
from uuid import UUID

from fastapi import APIRouter, Request
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, ConfigDict, Field
from sse_starlette.sse import EventSourceResponse
from starlette.concurrency import run_in_threadpool

from app.agent.client import commerce
from app.agent.graph import turn
from app.agent.memory import begin_turn, finish_turn, history
from app.api.auth import User, profile_for
from app.core.db import DB, transaction

router = APIRouter(tags=["Genie"])
logger = logging.getLogger(__name__)


class Message(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    conversation_id: UUID | None = None
    message: str = Field(min_length=1, max_length=1500)


@router.get("/chat/{conversation_id}")
def messages(conversation_id: UUID, uid: User, db: DB):
    return history(db, uid, conversation_id)


@router.post("/chat", response_class=EventSourceResponse)
def chat(body: Message, request: Request, uid: User, db: DB):
    profile_for(db, uid)
    cid, lease, memo = begin_turn(db, uid, body.conversation_id, body.message)
    app = request.app
    authorization = request.headers["authorization"]

    # The request transaction closes before streaming. Reopen only to persist the result.
    def persist(reply, memory):
        factory = app.dependency_overrides.get(transaction, transaction)
        with contextmanager(factory)() as connection:
            finish_turn(connection, uid, cid, lease, reply, memory)

    async def stream():
        events = asyncio.Queue()
        usage = {}

        def emit(kind, payload):
            if kind == "model_usage":
                usage.update(payload)
            events.put_nowait(
                {
                    "event": kind,
                    "data": json.dumps(jsonable_encoder(payload), ensure_ascii=False),
                }
            )

        async def generate():
            try:
                async with (
                    asyncio.timeout(100),
                    commerce(app, authorization, emit) as tools,
                ):
                    result = await turn(tools, emit, body.message, memo)
                await run_in_threadpool(persist, result["reply"], result["memory"])
                for part in result["reply"].splitlines(keepends=True):
                    emit("message_delta", {"text": part})
                emit(
                    "done",
                    {
                        "conversation_id": cid,
                        "tool_calls": tools.calls,
                        "usage": usage,
                    },
                )
            except Exception as exc:  # noqa: BLE001 - keep provider errors out of SSE
                logger.warning("Genie turn failed (%s)", type(exc).__name__)
                text = "Unable to finish this request. Check your cart or order status before retrying."
                try:
                    await run_in_threadpool(persist, text, {})
                except Exception as failure:  # noqa: BLE001 - redact persistence errors
                    logger.warning("Could not save turn (%s)", type(failure).__name__)
                emit("error", {"message": text})
            finally:
                events.put_nowait(None)

        emit("conversation", {"conversation_id": cid})
        task = asyncio.create_task(generate())
        try:
            while (event := await events.get()) is not None:
                yield event
        finally:
            if not task.done():
                task.cancel()
            await asyncio.gather(task, return_exceptions=True)

    return EventSourceResponse(stream(), headers={"Cache-Control": "no-store"})
