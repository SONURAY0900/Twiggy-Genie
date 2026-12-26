"""Exercise the real API, Groq and MCP on an isolated, seeded local database."""

import argparse
import json
import logging
import os
import secrets
import time
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy.engine import make_url

from app.main import app

ROOT = Path(__file__).resolve().parents[2]
TRACE = Path(".venv/intent-traces.json")
MODEL = "openai/gpt-oss-120b"


def run_case(client, case):
    response = client.post("/api/eval/token", json={"budget": 500, **case["profile"]})
    headers = {"Authorization": "Bearer " + response.raise_for_status().json()["token"]}
    events = []
    counts = []
    cid = None
    start = time.perf_counter()
    for turn in range(3):
        body = {"message": "yes" if turn else case["text"], "conversation_id": cid}
        response = client.post(
            "/api/chat", headers=headers, json=body
        ).raise_for_status()
        current = []
        for line in response.text.splitlines():
            if line.startswith("event:"):
                kind = line[6:].strip()
            if line.startswith("data:"):
                data = json.loads(line[5:])
                if kind == "conversation":
                    cid = data["conversation_id"]
                    continue
                current.append([kind, data])
        events.append(current)
        if not current or current[-1][0] != "done":
            break
        text = "".join(v["text"] for k, v in current if k == "message_delta")
        orders = client.get("/api/orders", headers=headers).raise_for_status().json()
        counts.append(len(orders))
        if orders or not (
            ("Place this order?" in text and any(k == "preview" for k, v in current))
            or "Confirm again" in text
        ):
            break
    return {
        "id": case["id"],
        "events": events,
        "counts": counts,
        "seconds": round(time.perf_counter() - start, 3),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--rerun",
        nargs="+",
        type=int,
        help="Replace only selected cases in a complete prior run",
    )
    selected = parser.parse_args().rerun
    url = make_url(os.environ["DATABASE_URL"])
    if os.getenv("TWIGGY_EXTRA_CATALOGUE"):
        raise SystemExit("Disable supplemental menus for the original benchmark")
    if (
        url.host not in {"127.0.0.1", "localhost"}
        or url.query
        or os.environ.get("GROQ_MODEL", MODEL) != MODEL
    ):
        raise SystemExit("Use a disposable local database and " + MODEL)
    os.environ["JWT_SECRET"] = secrets.token_urlsafe(48)
    logging.disable(logging.INFO)
    cases = json.loads((ROOT / "dataset/intents.json").read_text(encoding="utf-8"))
    rows = {}
    if selected:
        rows = {row["id"]: row for row in json.loads(TRACE.read_text())}
        if (
            list(rows) != [case["id"] for case in cases]
            or not set(selected) <= rows.keys()
        ):
            raise SystemExit("Need a complete run and valid case numbers")
    with TestClient(app) as client:
        for case in cases:
            if selected and case["id"] not in selected:
                continue
            for attempt in range(3):
                row = run_case(client, case)
                if all(t and t[-1][0] == "done" for t in row["events"]) or attempt == 2:
                    break
                time.sleep(20)
            row["retries"] = attempt
            rows[case["id"]] = row
            TRACE.write_text(json.dumps(list(rows.values())), encoding="utf-8")
            print(
                case["id"],
                row["seconds"],
                [
                    k
                    for t in row["events"]
                    for k, v in t
                    if k in {"preview", "order", "suggestions", "error"}
                ],
                flush=True,
            )
            time.sleep(3)


if __name__ == "__main__":
    main()
