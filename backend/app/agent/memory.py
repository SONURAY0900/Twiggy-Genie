"""Persist the minimal graph state between turns. Never store tokens or model reasoning."""

import json
from uuid import UUID

from fastapi import HTTPException

from app.core.db import query


def owned(db, uid, cid, lock=False):
    sql = "SELECT id FROM twiggy.conversations WHERE id=:cid AND user_id=:uid"
    if not query(db, sql + (" FOR UPDATE" if lock else ""), cid=cid, uid=uid).first():
        raise HTTPException(404, "Conversation not found")


def latest(db, cid):
    return query(
        db,
        """SELECT id,content,created_at > clock_timestamp()-interval '3 minutes' AS active
        FROM twiggy.messages WHERE conversation_id=:cid AND role='system'
        ORDER BY id DESC LIMIT 1""",
        cid=cid,
    ).first()


def append(db, cid, role, content):
    return query(
        db,
        """INSERT INTO twiggy.messages(conversation_id,role,content)
        VALUES(:cid,:role,:content) RETURNING id""",
        cid=cid,
        role=role,
        content=content,
    ).one()["id"]


def begin_turn(db, uid, cid: UUID | None, message, *, approval=None, create=False):
    if cid is None:
        cid = query(
            db,
            "INSERT INTO twiggy.conversations(user_id) VALUES(:uid) RETURNING id",
            uid=uid,
        ).one()["id"]
    elif create:
        query(
            db,
            "INSERT INTO twiggy.conversations(id,user_id) VALUES(:cid,:uid) ON CONFLICT DO NOTHING",
            cid=cid,
            uid=uid,
        )
    owned(db, uid, cid, lock=True)
    last = latest(db, cid)
    memory = json.loads(last["content"]) if last else {}
    if memory.get("busy"):
        if last["active"]:
            raise HTTPException(409, "A reply is already in progress")
        memory = {}
    if approval:
        action = memory.get("action", {})
        if (
            not memory.get("pending")
            or action.get("confirmation_id") != str(approval.confirmation_id)
            or (
                not approval.cancel
                and action.get("second") != approval.confirm_high_value
            )
        ):
            raise HTTPException(
                409, "This approval has changed. Review the latest message."
            )
    append(db, cid, "user", message)
    lease = append(db, cid, "system", json.dumps({"busy": True}))
    return cid, lease, memory


def finish_turn(db, uid, cid, lease, reply, memory):
    owned(db, uid, cid, lock=True)
    if latest(db, cid)["id"] != lease:
        raise HTTPException(409, "Conversation advanced")
    append(db, cid, "assistant", reply)
    append(db, cid, "system", json.dumps(memory))


def history(db, uid, cid):
    owned(db, uid, cid)
    rows = query(
        db,
        """SELECT role,content,created_at FROM twiggy.messages
        WHERE conversation_id=:cid AND role IN ('user','assistant') ORDER BY id DESC LIMIT 100""",
        cid=cid,
    ).all()
    return rows[::-1]
