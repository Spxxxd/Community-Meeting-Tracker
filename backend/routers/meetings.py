"""Meetings: scheduling, agenda builder, attendance, archive, reminders."""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from lib.authz import current_member, require_role
from lib.db import db
from lib.emailer import meeting_reminder_email, meeting_reminder_subject, send_email
from models.community import (
    AgendaItem,
    AgendaItemCreate,
    Attendance,
    Meeting,
    MeetingCreate,
    MeetingDetail,
    MeetingUpdate,
    ReminderLog,
    RsvpIn,
    attendance_from_doc,
    aware,
    meeting_from_doc,
)

router = APIRouter(prefix="/meetings", tags=["meetings"])

MEETING_STATUSES = {"scheduled", "completed", "archived"}
RSVP_STATUSES = {"going", "maybe", "declined"}


async def _attach_rsvp_counts(meetings: list[Meeting]) -> list[Meeting]:
    ids = [m.id for m in meetings]
    if not ids:
        return meetings
    counts: dict[str, dict[str, int]] = {}
    async for doc in db.attendance.find({"meeting_id": {"$in": ids}}):
        c = counts.setdefault(doc["meeting_id"], {"going": 0, "maybe": 0, "total": 0})
        c["total"] += 1
        if doc.get("status") == "going":
            c["going"] += 1
        elif doc.get("status") == "maybe":
            c["maybe"] += 1
    return [
        m.model_copy(update={
            "rsvp_going": counts.get(m.id, {}).get("going", 0),
            "rsvp_maybe": counts.get(m.id, {}).get("maybe", 0),
            "rsvp_total": counts.get(m.id, {}).get("total", 0),
        })
        for m in meetings
    ]


@router.get("", response_model=list[Meeting])
async def list_meetings(scope: str = "upcoming", member: dict = Depends(current_member)):
    now = datetime.now(timezone.utc)
    if scope == "upcoming":
        q: dict = {"status": "scheduled", "scheduled_at": {"$gte": now}}
        sort = 1
    elif scope == "past":
        q = {"status": {"$in": ["scheduled", "completed"]}, "scheduled_at": {"$lt": now}}
        sort = -1
    elif scope == "archived":
        q = {"status": "archived"}
        sort = -1
    elif scope == "all":
        q = {}
        sort = -1
    else:
        raise HTTPException(status_code=422, detail="scope must be upcoming, past or archived")
    docs = await db.meetings.find(q).sort("scheduled_at", sort).to_list(1000)
    return await _attach_rsvp_counts([meeting_from_doc(d) for d in docs])


@router.post("", response_model=Meeting)
async def create_meeting(body: MeetingCreate, admin: dict = Depends(require_role("admin"))):
    meeting = Meeting(
        title=body.title.strip(),
        description=body.description.strip(),
        location=body.location.strip(),
        scheduled_at=aware(body.scheduled_at),
        duration_minutes=body.duration_minutes,
        agenda=[
            AgendaItem(title=a.title.strip(), description=a.description.strip(),
                       duration_minutes=a.duration_minutes, order=i)
            for i, a in enumerate(body.agenda)
        ],
        created_by=admin["user_id"],
        created_by_name=admin.get("name") or admin.get("email", ""),
    )
    await db.meetings.insert_one(meeting.model_dump())
    return meeting


@router.get("/{meeting_id}", response_model=MeetingDetail)
async def get_meeting(meeting_id: str, member: dict = Depends(current_member)):
    doc = await db.meetings.find_one({"id": meeting_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Meeting not found")
    attendance = [
        attendance_from_doc(a) async for a in db.attendance.find({"meeting_id": meeting_id})
    ]
    return MeetingDetail(meeting=meeting_from_doc(doc), attendance=attendance)


@router.patch("/{meeting_id}", response_model=Meeting)
async def update_meeting(meeting_id: str, body: MeetingUpdate, admin: dict = Depends(require_role("admin"))):
    doc = await db.meetings.find_one({"id": meeting_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Meeting not found")
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    if "status" in changes and changes["status"] not in MEETING_STATUSES:
        raise HTTPException(status_code=422, detail="status must be scheduled, completed or archived")
    if "scheduled_at" in changes:
        changes["scheduled_at"] = aware(changes["scheduled_at"])
    if not changes:
        raise HTTPException(status_code=422, detail="Nothing to update")
    await db.meetings.update_one({"id": meeting_id}, {"$set": changes})
    updated = await db.meetings.find_one({"id": meeting_id})
    return meeting_from_doc(updated)


@router.delete("/{meeting_id}")
async def delete_meeting(meeting_id: str, admin: dict = Depends(require_role("admin"))):
    res = await db.meetings.delete_one({"id": meeting_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Meeting not found")
    await db.attendance.delete_many({"meeting_id": meeting_id})
    await db.decisions.update_many({"meeting_id": meeting_id}, {"$set": {"meeting_id": None}})
    await db.actions.update_many({"meeting_id": meeting_id}, {"$set": {"meeting_id": None}})
    return {"deleted": meeting_id}


@router.post("/{meeting_id}/agenda", response_model=Meeting)
async def add_agenda_item(meeting_id: str, body: AgendaItemCreate, admin: dict = Depends(require_role("admin"))):
    doc = await db.meetings.find_one({"id": meeting_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Meeting not found")
    item = AgendaItem(
        title=body.title.strip(),
        description=body.description.strip(),
        duration_minutes=body.duration_minutes,
        order=len(doc.get("agenda") or []),
    )
    await db.meetings.update_one({"id": meeting_id}, {"$push": {"agenda": item.model_dump()}})
    return meeting_from_doc(await db.meetings.find_one({"id": meeting_id}))


@router.delete("/{meeting_id}/agenda/{item_id}", response_model=Meeting)
async def remove_agenda_item(meeting_id: str, item_id: str, admin: dict = Depends(require_role("admin"))):
    doc = await db.meetings.find_one({"id": meeting_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Meeting not found")
    await db.meetings.update_one({"id": meeting_id}, {"$pull": {"agenda": {"id": item_id}}})
    return meeting_from_doc(await db.meetings.find_one({"id": meeting_id}))


@router.put("/{meeting_id}/attendance", response_model=Attendance)
async def set_attendance(meeting_id: str, body: RsvpIn, member: dict = Depends(current_member)):
    if body.status not in RSVP_STATUSES:
        raise HTTPException(status_code=422, detail="status must be going, maybe or declined")
    meeting = await db.meetings.find_one({"id": meeting_id})
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    target_id, name, email = member["user_id"], member.get("name", ""), member.get("email", "")
    if body.user_id and body.user_id != member["user_id"]:
        if member["role"] != "admin":
            raise HTTPException(status_code=403, detail="Only admins can record attendance for others")
        target = await db.users.find_one({"user_id": body.user_id})
        if not target:
            raise HTTPException(status_code=404, detail="User not found")
        target_id, name, email = target["user_id"], target.get("name", ""), target.get("email", "")
    now = datetime.now(timezone.utc)
    existing = await db.attendance.find_one({"meeting_id": meeting_id, "user_id": target_id})
    if existing:
        await db.attendance.update_one(
            {"id": existing["id"]},
            {"$set": {"status": body.status, "name": name, "email": email, "responded_at": now}},
        )
    else:
        att = Attendance(id=str(uuid.uuid4()), meeting_id=meeting_id, user_id=target_id,
                         name=name, email=email, status=body.status, responded_at=now)
        await db.attendance.insert_one(att.model_dump())
    doc = await db.attendance.find_one({"meeting_id": meeting_id, "user_id": target_id})
    return attendance_from_doc(doc)


@router.post("/{meeting_id}/remind", response_model=ReminderLog)
async def remind_meeting(meeting_id: str, admin: dict = Depends(require_role("admin"))):
    doc = await db.meetings.find_one({"id": meeting_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Meeting not found")
    meeting = meeting_from_doc(doc)
    attendees = [
        a async for a in db.attendance.find({"meeting_id": meeting_id, "status": {"$in": ["going", "maybe"]}})
    ]
    if not attendees:
        raise HTTPException(status_code=400, detail="No RSVPs to remind yet — nobody is marked as attending")
    sent_to: list[str] = []
    for a in attendees:
        if not a.get("email"):
            continue
        await send_email(
            to=a["email"],
            subject=meeting_reminder_subject(meeting),
            html=meeting_reminder_email(a.get("name") or "neighbour", meeting),
        )
        sent_to.append(a["email"])
    if not sent_to:
        raise HTTPException(status_code=400, detail="Attendees have no email addresses on file")
    log = ReminderLog(kind="meeting", ref_id=meeting_id, ref_title=meeting.title,
                      recipients=sent_to, count=len(sent_to),
                      sent_by=admin.get("email") or admin.get("name", ""))
    await db.reminders.insert_one(log.model_dump())
    return log
