import asyncio
import json
import logging
import re
from contextlib import contextmanager
from uuid import UUID, uuid4

from fastapi import APIRouter, Request
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, ConfigDict, Field, StrictBool, model_validator
from sse_starlette.sse import EventSourceResponse
from starlette.concurrency import run_in_threadpool

from app.agent.memory import begin_turn, finish_turn, history, thread_history
from app.api.auth import User, profile_for
from app.core.db import DB, transaction

router = APIRouter(tags=["Genie"])
logger = logging.getLogger(__name__)


class Message(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    conversation_id: UUID | None = None
    thread_id: UUID | None = None
    message: str = Field(min_length=1, max_length=1500)

    @model_validator(mode="after")
    def one_thread(self):
        if (
            "thread_id" in self.model_fields_set
            and "conversation_id" in self.model_fields_set
        ):
            raise ValueError("Supply one thread identifier")
        return self


class ChatConfirmation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    thread_id: UUID
    confirmation_id: UUID
    confirm_high_value: StrictBool = False
    cancel: StrictBool = False


@router.get("/chat/{conversation_id}")
def messages(conversation_id: UUID, uid: User, db: DB, rich: bool = False):
    if rich:
        return thread_history(db, uid, conversation_id)
    return history(db, uid, conversation_id)


@router.post("/chat", response_class=EventSourceResponse)
def chat(body: Message, request: Request, uid: User, db: DB):
    modern = "thread_id" in body.model_fields_set
    return run_turn(
        request, uid, db, body.thread_id or body.conversation_id, body.message, modern
    )


@router.post("/chat/confirm", response_class=EventSourceResponse)
def confirm(body: ChatConfirmation, request: Request, uid: User, db: DB):
    return run_turn(
        request, uid, db, body.thread_id, "no" if body.cancel else "yes", True, body
    )


def run_turn(request, uid, db, thread_id, message, modern, approval=None):
    # This sync route runs in the worker pool. Only chat needs the AI stack.
    from app.agent.client import commerce
    from app.agent.graph import turn

    profile = profile_for(db, uid)
    cid, lease, memo = begin_turn(
        db, uid, thread_id, message, approval=approval, create=modern and not approval
    )
    prior = memo.pop("action", {})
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
        preview = {}
        display = {"tools": []}

        def emit(kind, payload):
            if kind == "model_usage":
                usage.update(payload)
                if modern:
                    return
            if modern:
                if kind == "preview" and "confirmation_id" not in payload:
                    preview.update(payload)
                    return
                if kind == "cart_updated":
                    kind, payload = "cart", {"cart": payload}
                elif kind == "tool_started":
                    kind = "tool_start"
                    display["tools"].append(dict(payload))
                elif kind == "tool_completed":
                    kind = "tool_end"
                    display["tools"][-1].update(payload)
                elif kind in ("order", "suggestions"):
                    if kind == "order":
                        payload = {
                            k: v for k, v in payload.items() if k != "confirmation_id"
                        }
                    display[kind] = payload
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
                    result = await turn(tools, emit, message, memo)
                memory = result["memory"]
                if modern:
                    memory["display"] = display
                pending = memory.get("pending")
                if modern and pending:
                    # The browser gets a one-stage handle, never the checkout credential.
                    action = {
                        "confirmation_id": str(uuid4()),
                        "second": bool(pending.get("second_approval")),
                    }
                    if "cancel" in pending:
                        action["cancel_order_id"] = pending["cancel"]
                    else:
                        data = preview or prior.get("preview")
                        if data:
                            action["preview"] = {
                                **data,
                                "profile_version": data.get(
                                    "profile_version", profile["version"]
                                ),
                                "eta": data["eta_minutes"],
                                "high_value": data["requires_second_approval"],
                            }
                    memory["action"] = action
                await run_in_threadpool(
                    persist, result["reply"], jsonable_encoder(memory)
                )
                if modern and pending:
                    if "preview" in action:
                        emit(
                            "preview",
                            {
                                **action["preview"],
                                "confirmation_id": action["confirmation_id"],
                                "second": action["second"],
                            },
                        )
                    elif "cancel_order_id" in action:
                        emit("cancel_request", action)
                parts = (
                    re.findall(r"\s+|\S+\s*", result["reply"])
                    if modern
                    else result["reply"].splitlines(keepends=True)
                )
                for part in parts:
                    emit("token" if modern else "message_delta", {"text": part})
                    if modern:
                        await asyncio.sleep(0)
                emit(
                    "done",
                    {
                        "conversation_id": cid,
                        "thread_id": cid,
                        "tool_calls": tools.calls,
                        "usage": usage,
                    },
                )
            except asyncio.CancelledError:
                # A disconnected client must not strand the thread in its busy lease.
                try:
                    await run_in_threadpool(
                        persist,
                        "Reply interrupted. Check your cart and orders before retrying.",
                        {},
                    )
                except Exception as failure:  # noqa: BLE001
                    logger.info(
                        "Interrupted turn already closed or unavailable (%s)",
                        type(failure).__name__,
                    )
                raise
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

        emit(
            "thread" if modern else "conversation",
            {"thread_id" if modern else "conversation_id": cid},
        )
        task = asyncio.create_task(generate())
        try:
            while (event := await events.get()) is not None:
                yield event
        finally:
            if not task.done():
                task.cancel()
            await asyncio.gather(task, return_exceptions=True)

    return EventSourceResponse(stream(), headers={"Cache-Control": "no-store"})
