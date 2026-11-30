"""Decisions: the register tracking community decisions to completion."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from lib.authz import current_member, require_role
from lib.db import db
from models.community import (
    Decision,
    DecisionCreate,
    DecisionUpdate,
    aware,
)

router = APIRouter(prefix="/decisions", tags=["decisions"])

DECISION_STATUSES = {"proposed", "under_review", "approved", "rejected", "completed"}
IMPACTS = {"high", "medium", "low"}


def _from_doc(doc: dict) -> Decision:
    data = dict(doc)
    if data.get("created_at"):
        data["created_at"] = aware(data["created_at"])
    if data.get("decided_at"):
        data["decided_at"] = aware(data["decided_at"])
    return Decision(**data)


async def _with_meeting_titles(decisions: list[Decision]) -> list[Decision]:
    ids = [d.meeting_id for d in decisions if d.meeting_id]
    titles: dict[str, str] = {}
    if ids:
        async for m in db.meetings.find({"id": {"$in": ids}}, {"id": 1, "title": 1}):
            titles[m["id"]] = m.get("title", "")
    return [d.model_copy(update={"meeting_title": titles.get(d.meeting_id or "", "")}) for d in decisions]


@router.get("", response_model=list[Decision])
async def list_decisions(status: str | None = None, meeting_id: str | None = None,
                         member: dict = Depends(current_member)):
    q: dict = {}
    if status:
        if status not in DECISION_STATUSES:
            raise HTTPException(status_code=422, detail="Unknown decision status")
        q["status"] = status
    if meeting_id:
        q["meeting_id"] = meeting_id
    docs = await db.decisions.find(q).sort("created_at", -1).to_list(1000)
    return await _with_meeting_titles([_from_doc(d) for d in docs])


@router.post("", response_model=Decision)
async def create_decision(body: DecisionCreate, admin: dict = Depends(require_role("admin"))):
    if body.impact not in IMPACTS:
        raise HTTPException(status_code=422, detail="impact must be high, medium or low")
    if body.meeting_id:
        meeting = await db.meetings.find_one({"id": body.meeting_id})
        if not meeting:
            raise HTTPException(status_code=404, detail="Meeting not found")
    decision = Decision(
        meeting_id=body.meeting_id,
        title=body.title.strip(),
        description=body.description.strip(),
        impact=body.impact,
        created_by=admin["user_id"],
        created_by_name=admin.get("name") or admin.get("email", ""),
    )
    await db.decisions.insert_one(decision.model_dump())
    return decision


@router.patch("/{decision_id}", response_model=Decision)
async def update_decision(decision_id: str, body: DecisionUpdate, admin: dict = Depends(require_role("admin"))):
    doc = await db.decisions.find_one({"id": decision_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Decision not found")
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    if "status" in changes and changes["status"] not in DECISION_STATUSES:
        raise HTTPException(status_code=422, detail="Unknown decision status")
    if "impact" in changes and changes["impact"] not in IMPACTS:
        raise HTTPException(status_code=422, detail="impact must be high, medium or low")
    for key in ("votes_for", "votes_against", "votes_abstain"):
        if key in changes and changes[key] < 0:
            raise HTTPException(status_code=422, detail="Vote counts cannot be negative")
    if changes.get("status") in {"approved", "rejected", "completed"} and doc.get("status") not in {"approved", "rejected", "completed"}:
        changes["decided_at"] = datetime.now(timezone.utc)
    if "meeting_id" in changes and changes["meeting_id"]:
        meeting = await db.meetings.find_one({"id": changes["meeting_id"]})
        if not meeting:
            raise HTTPException(status_code=404, detail="Meeting not found")
    if not changes:
        raise HTTPException(status_code=422, detail="Nothing to update")
    await db.decisions.update_one({"id": decision_id}, {"$set": changes})
    updated = await db.decisions.find_one({"id": decision_id})
    return (await _with_meeting_titles([_from_doc(updated)]))[0]


@router.delete("/{decision_id}")
async def delete_decision(decision_id: str, admin: dict = Depends(require_role("admin"))):
    res = await db.decisions.delete_one({"id": decision_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Decision not found")
    await db.actions.update_many({"decision_id": decision_id}, {"$set": {"decision_id": None}})
    return {"deleted": decision_id}
