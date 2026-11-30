"""Action items: assigned work with owners, deadlines, priorities and status."""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException

from lib.authz import current_member, require_role
from lib.db import db
from lib.dates import today_iso
from lib.emailer import action_reminder_email, action_reminder_subject, send_email
from models.community import (
    ActionCreate,
    ActionItem,
    ActionUpdate,
    ReminderLog,
    action_from_doc,
    action_is_overdue,
)

router = APIRouter(prefix="/actions", tags=["actions"])

ACTION_STATUSES = {"open", "in_progress", "completed"}
PRIORITIES = {"low", "medium", "high"}


async def _with_titles(actions: list[ActionItem]) -> list[ActionItem]:
    meeting_ids = [a.meeting_id for a in actions if a.meeting_id]
    decision_ids = [a.decision_id for a in actions if a.decision_id]
    meeting_titles: dict[str, str] = {}
    decision_titles: dict[str, str] = {}
    if meeting_ids:
        async for m in db.meetings.find({"id": {"$in": meeting_ids}}, {"id": 1, "title": 1}):
            meeting_titles[m["id"]] = m.get("title", "")
    if decision_ids:
        async for d in db.decisions.find({"id": {"$in": decision_ids}}, {"id": 1, "title": 1}):
            decision_titles[d["id"]] = d.get("title", "")
    return [
        a.model_copy(update={
            "meeting_title": meeting_titles.get(a.meeting_id or "", ""),
            "decision_title": decision_titles.get(a.decision_id or "", ""),
        })
        for a in actions
    ]


@router.get("", response_model=list[ActionItem])
async def list_actions(status: str | None = None, mine: bool = False, scope: str | None = None,
                       meeting_id: str | None = None, member: dict = Depends(current_member)):
    q: dict = {}
    if meeting_id:
        q["meeting_id"] = meeting_id
    if status:
        if status not in ACTION_STATUSES:
            raise HTTPException(status_code=422, detail="Unknown action status")
        q["status"] = status
    if mine:
        q["assignee_id"] = member["user_id"]
    today = today_iso()
    if scope == "overdue":
        q.update({"due_date": {"$lt": today}, "status": {"$ne": "completed"}})
    elif scope == "due_soon":
        soon = (datetime.now(timezone.utc) + timedelta(days=7)).strftime("%Y-%m-%d")
        q.update({"due_date": {"$gte": today, "$lte": soon}, "status": {"$ne": "completed"}})
    elif scope not in (None, "", "all"):
        raise HTTPException(status_code=422, detail="scope must be overdue, due_soon or all")
    docs = await db.actions.find(q).sort("due_date", 1).to_list(1000)
    return await _with_titles([action_from_doc(d) for d in docs])


@router.post("", response_model=ActionItem)
async def create_action(body: ActionCreate, admin: dict = Depends(require_role("admin"))):
    if body.priority not in PRIORITIES:
        raise HTTPException(status_code=422, detail="priority must be low, medium or high")
    try:
        datetime.strptime(body.due_date, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(status_code=422, detail="due_date must be YYYY-MM-DD")
    assignee = await db.users.find_one({"user_id": body.assignee_id})
    if not assignee:
        raise HTTPException(status_code=404, detail="Assignee must be a member of the community")
    if body.meeting_id and not await db.meetings.find_one({"id": body.meeting_id}):
        raise HTTPException(status_code=404, detail="Meeting not found")
    if body.decision_id and not await db.decisions.find_one({"id": body.decision_id}):
        raise HTTPException(status_code=404, detail="Decision not found")
    action = ActionItem(
        meeting_id=body.meeting_id,
        decision_id=body.decision_id,
        title=body.title.strip(),
        description=body.description.strip(),
        assignee_id=body.assignee_id,
        assignee_name=assignee.get("name") or assignee.get("email", ""),
        assignee_email=assignee.get("email", ""),
        due_date=body.due_date,
        priority=body.priority,
        created_by=admin["user_id"],
        created_by_name=admin.get("name") or admin.get("email", ""),
    )
    action = action.model_copy(update={"overdue": action_is_overdue(action)})
    await db.actions.insert_one(action.model_dump())
    return (await _with_titles([action]))[0]


@router.patch("/{action_id}", response_model=ActionItem)
async def update_action(action_id: str, body: ActionUpdate, member: dict = Depends(current_member)):
    doc = await db.actions.find_one({"id": action_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Action not found")
    is_admin = member["role"] == "admin"
    is_own = doc.get("assignee_id") == member["user_id"]
    if not is_admin and not is_own:
        # Members can see every action but may only move their own.
        raise HTTPException(status_code=403, detail="Only the assignee or an admin can update this action")
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    if not is_admin:
        # Member scope: status updates on their own actions only.
        changes = {k: v for k, v in changes.items() if k == "status"}
        if not changes:
            raise HTTPException(status_code=403, detail="Members can only update the status of their own actions")
    if "status" in changes and changes["status"] not in ACTION_STATUSES:
        raise HTTPException(status_code=422, detail="Unknown action status")
    if "priority" in changes and changes["priority"] not in PRIORITIES:
        raise HTTPException(status_code=422, detail="priority must be low, medium or high")
    if "due_date" in changes:
        try:
            datetime.strptime(changes["due_date"], "%Y-%m-%d")
        except ValueError:
            raise HTTPException(status_code=422, detail="due_date must be YYYY-MM-DD")
    if "assignee_id" in changes:
        assignee = await db.users.find_one({"user_id": changes["assignee_id"]})
        if not assignee:
            raise HTTPException(status_code=404, detail="Assignee must be a member of the community")
        changes["assignee_name"] = assignee.get("name") or assignee.get("email", "")
        changes["assignee_email"] = assignee.get("email", "")
    if not changes:
        raise HTTPException(status_code=422, detail="Nothing to update")
    await db.actions.update_one({"id": action_id}, {"$set": changes})
    updated = await db.actions.find_one({"id": action_id})
    return (await _with_titles([action_from_doc(updated)]))[0]


@router.delete("/{action_id}")
async def delete_action(action_id: str, admin: dict = Depends(require_role("admin"))):
    res = await db.actions.delete_one({"id": action_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Action not found")
    return {"deleted": action_id}


@router.post("/{action_id}/remind", response_model=ReminderLog)
async def remind_action(action_id: str, admin: dict = Depends(require_role("admin"))):
    doc = await db.actions.find_one({"id": action_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Action not found")
    action = action_from_doc(doc)
    if action.status == "completed":
        raise HTTPException(status_code=400, detail="This action is already completed")
    if not action.assignee_email:
        raise HTTPException(status_code=400, detail="Assignee has no email on file")
    await send_email(
        to=action.assignee_email,
        subject=action_reminder_subject(action),
        html=action_reminder_email(action.assignee_name or "there", action),
    )
    log = ReminderLog(kind="action", ref_id=action_id, ref_title=action.title,
                      recipients=[action.assignee_email], count=1,
                      sent_by=admin.get("email") or admin.get("name", ""))
    await db.reminders.insert_one(log.model_dump())
    return log
