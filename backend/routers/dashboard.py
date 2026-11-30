"""Dashboard stats + in-app reminder data + the reminder log."""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query

from lib.authz import current_member
from lib.db import db
from lib.dates import today_iso
from models.community import (
    DashboardStats,
    ReminderLog,
    action_from_doc,
    aware,
    decision_from_doc,
    meeting_from_doc,
)

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=DashboardStats)
async def dashboard(member: dict = Depends(current_member)):
    now = datetime.now(timezone.utc)
    today = today_iso()

    upcoming_meetings = await db.meetings.count_documents({"status": "scheduled", "scheduled_at": {"$gte": now}})
    open_actions = await db.actions.count_documents({"status": {"$ne": "completed"}})
    overdue_actions = await db.actions.count_documents({"status": {"$ne": "completed"}, "due_date": {"$lt": today}})
    decisions_pending = await db.decisions.count_documents({"status": {"$in": ["proposed", "under_review"]}})
    decisions_approved = await db.decisions.count_documents({"status": "approved"})
    my_open_actions = await db.actions.count_documents(
        {"assignee_id": member["user_id"], "status": {"$ne": "completed"}}
    )

    next_docs = await db.meetings.find({"status": "scheduled", "scheduled_at": {"$gte": now}}) \
        .sort("scheduled_at", 1).to_list(3)
    soon = (now + timedelta(days=7)).strftime("%Y-%m-%d")
    overdue_docs = await db.actions.find({"status": {"$ne": "completed"}, "due_date": {"$lt": today}}) \
        .sort("due_date", 1).to_list(50)
    due_soon_docs = await db.actions.find(
        {"status": {"$ne": "completed"}, "due_date": {"$gte": today, "$lte": soon}}
    ).sort("due_date", 1).to_list(50)
    attention = {a.id: a for a in [action_from_doc(d) for d in overdue_docs + due_soon_docs]}
    attention_sorted = sorted(attention.values(), key=lambda a: a.due_date)[:8]
    recent_decisions = [
        decision_from_doc(d) for d in await db.decisions.find().sort("created_at", -1).to_list(6)
    ]

    return DashboardStats(
        upcoming_meetings=upcoming_meetings,
        open_actions=open_actions,
        overdue_actions=overdue_actions,
        decisions_pending=decisions_pending,
        decisions_approved=decisions_approved,
        my_open_actions=my_open_actions,
        next_meeting=meeting_from_doc(next_docs[0]) if next_docs else None,
        upcoming=[meeting_from_doc(d) for d in next_docs],
        attention_actions=attention_sorted,
        recent_decisions=recent_decisions,
    )


@router.get("/reminders", response_model=list[ReminderLog])
async def list_reminders(ref_id: str | None = Query(None), kind: str | None = Query(None),
                         member: dict = Depends(current_member)):
    q: dict = {}
    if ref_id:
        q["ref_id"] = ref_id
    if kind:
        if kind not in {"meeting", "action"}:
            raise HTTPException(status_code=422, detail="kind must be meeting or action")
        q["kind"] = kind
    docs = await db.reminders.find(q).sort("sent_at", -1).to_list(100)
    out = []
    for d in docs:
        data = dict(d)
        data["sent_at"] = aware(data["sent_at"])
        out.append(ReminderLog(**data))
    return out
