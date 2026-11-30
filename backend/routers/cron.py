"""Automated reminder emails, fired by the platform scheduler (.emergent/crons.yml)."""

import asyncio
import hmac
import logging
import os
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, Request

from lib.db import db
from lib.dates import today_iso
from lib.emailer import (
    action_reminder_email,
    action_reminder_subject,
    meeting_reminder_email,
    meeting_reminder_subject,
    send_email,
)
from models.community import action_from_doc, meeting_from_doc

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/cron", tags=["cron"])

_background: set[asyncio.Task] = set()


def _authorized(request: Request) -> bool:
    expected = os.environ.get("WEBHOOK_CRON_SECRET", "")
    auth = request.headers.get("authorization", "")
    token = auth[7:] if auth.lower().startswith("bearer ") else ""
    return bool(expected) and hmac.compare_digest(token, expected)


async def _send_meeting_reminders(now: datetime, horizon: datetime) -> int:
    docs = await db.meetings.find({
        "status": "scheduled",
        "scheduled_at": {"$gte": now, "$lte": horizon},
        "cron_reminder_sent": {"$ne": True},
    }).to_list(50)
    sent = 0
    for doc in docs:
        meeting = meeting_from_doc(doc)
        attendees: list[tuple[str, str]] = []
        async for a in db.attendance.find({"meeting_id": meeting.id, "status": {"$in": ["going", "maybe"]}}):
            if a.get("email"):
                attendees.append((a["email"], a.get("name") or "neighbour"))
        for email, name in attendees:
            try:
                await send_email(
                    to=email,
                    subject=meeting_reminder_subject(meeting),
                    html=meeting_reminder_email(name, meeting),
                )
                sent += 1
            except Exception:
                logger.warning("cron: meeting reminder to %s failed", email)
        await db.meetings.update_one({"id": meeting.id}, {"$set": {"cron_reminder_sent": True}})
    return sent


async def _send_overdue_reminders(today: str) -> int:
    docs = await db.actions.find({
        "status": {"$ne": "completed"},
        "due_date": {"$lt": today},
        "cron_last_reminder": {"$ne": today},
    }).to_list(100)
    sent = 0
    for doc in docs:
        action = action_from_doc(doc)
        if action.assignee_email:
            try:
                await send_email(
                    to=action.assignee_email,
                    subject=action_reminder_subject(action),
                    html=action_reminder_email(action.assignee_name or "there", action),
                )
                sent += 1
            except Exception:
                logger.warning("cron: action reminder to %s failed", action.assignee_email)
        await db.actions.update_one({"id": action.id}, {"$set": {"cron_last_reminder": today}})
    return sent


async def _run_reminders() -> None:
    now = datetime.now(timezone.utc)
    meetings_sent = await _send_meeting_reminders(now, now + timedelta(hours=48))
    actions_sent = await _send_overdue_reminders(today_iso())
    logger.info("cron reminders: %s meeting emails, %s action emails", meetings_sent, actions_sent)


@router.post("/reminders")
async def cron_reminders(request: Request):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    if not _authorized(request):
        raise HTTPException(status_code=401, detail="Unauthorized")
    try:
        envelope = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON body")
    if not isinstance(envelope, dict):
        raise HTTPException(status_code=400, detail="Invalid envelope")
    run_id = request.headers.get("x-webhook-id") or envelope.get("run_id") or ""
    if run_id:
        try:
            await db.cron_runs.insert_one({"run_id": run_id, "received_at": datetime.now(timezone.utc)})
        except Exception:
            return {"status": "duplicate"}  # unique run_id index — already accepted
    task = asyncio.create_task(_run_reminders())
    _background.add(task)
    task.add_done_callback(_background.discard)
    return {"status": "accepted"}
