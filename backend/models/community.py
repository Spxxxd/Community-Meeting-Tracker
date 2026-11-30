"""Pydantic v2 models for the community decision tracker.

Every model here has a hand-written TS mirror in frontend/src/lib/types.ts —
keep the two in sync in the same edit.
"""

import uuid
from datetime import datetime, timezone
from typing import Optional

from pydantic import BaseModel, Field


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


def aware(dt: datetime) -> datetime:
    """Motor hands naive datetimes back from BSON — normalise to aware UTC."""
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


# --- users -----------------------------------------------------------------
class UserOut(BaseModel):
    user_id: str
    name: str = ""
    email: str = ""
    role: str
    env: Optional[str] = None
    created_at: Optional[datetime] = None


class RoleIn(BaseModel):
    role: str


class UsersResponse(BaseModel):
    roles: list[str] = []
    users: list[UserOut] = []


# --- meetings --------------------------------------------------------------
class AgendaItem(BaseModel):
    id: str = Field(default_factory=_uuid)
    title: str
    description: str = ""
    duration_minutes: Optional[int] = None
    order: int = 0


class AgendaItemCreate(BaseModel):
    title: str
    description: str = ""
    duration_minutes: Optional[int] = None


class Meeting(BaseModel):
    id: str = Field(default_factory=_uuid)
    title: str
    description: str = ""
    location: str = ""
    scheduled_at: datetime
    duration_minutes: int = 60
    status: str = "scheduled"  # scheduled | completed | archived
    agenda: list[AgendaItem] = []
    rsvp_going: int = 0
    rsvp_maybe: int = 0
    rsvp_total: int = 0
    created_by: str = ""
    created_by_name: str = ""
    created_at: datetime = Field(default_factory=_now)


class MeetingCreate(BaseModel):
    title: str
    description: str = ""
    location: str = ""
    scheduled_at: datetime
    duration_minutes: int = 60
    agenda: list[AgendaItemCreate] = []


class MeetingUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    location: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    duration_minutes: Optional[int] = None
    status: Optional[str] = None
    agenda: Optional[list[AgendaItem]] = None


class MeetingDetail(BaseModel):
    meeting: Meeting
    attendance: list["Attendance"] = []


class RsvpIn(BaseModel):
    status: str  # going | maybe | declined
    user_id: Optional[str] = None  # admin only: record on behalf of someone


class Attendance(BaseModel):
    id: str = Field(default_factory=_uuid)
    meeting_id: str
    user_id: str
    name: str = ""
    email: str = ""
    status: str = "going"  # going | maybe | declined
    responded_at: datetime = Field(default_factory=_now)


# --- decisions -------------------------------------------------------------
class Decision(BaseModel):
    id: str = Field(default_factory=_uuid)
    meeting_id: Optional[str] = None
    meeting_title: str = ""
    title: str
    description: str = ""
    status: str = "proposed"  # proposed | under_review | approved | rejected | completed
    votes_for: int = 0
    votes_against: int = 0
    votes_abstain: int = 0
    impact: str = "medium"  # high | medium | low
    decided_at: Optional[datetime] = None
    created_by: str = ""
    created_by_name: str = ""
    created_at: datetime = Field(default_factory=_now)


class DecisionCreate(BaseModel):
    meeting_id: Optional[str] = None
    title: str
    description: str = ""
    impact: str = "medium"


class DecisionUpdate(BaseModel):
    meeting_id: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    votes_for: Optional[int] = None
    votes_against: Optional[int] = None
    votes_abstain: Optional[int] = None
    impact: Optional[str] = None


# --- actions ---------------------------------------------------------------
class ActionItem(BaseModel):
    id: str = Field(default_factory=_uuid)
    meeting_id: Optional[str] = None
    meeting_title: str = ""
    decision_id: Optional[str] = None
    decision_title: str = ""
    title: str
    description: str = ""
    assignee_id: str
    assignee_name: str = ""
    assignee_email: str = ""
    due_date: str  # YYYY-MM-DD
    priority: str = "medium"  # low | medium | high
    status: str = "open"  # open | in_progress | completed
    overdue: bool = False
    created_by: str = ""
    created_by_name: str = ""
    created_at: datetime = Field(default_factory=_now)


class ActionCreate(BaseModel):
    meeting_id: Optional[str] = None
    decision_id: Optional[str] = None
    title: str
    description: str = ""
    assignee_id: str
    due_date: str
    priority: str = "medium"


class ActionUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    assignee_id: Optional[str] = None
    due_date: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None


# --- reminders / dashboard ---------------------------------------------------
class ReminderLog(BaseModel):
    id: str = Field(default_factory=_uuid)
    kind: str  # meeting | action
    ref_id: str
    ref_title: str = ""
    recipients: list[str] = []
    count: int = 0
    sent_by: str = ""
    sent_at: datetime = Field(default_factory=_now)


class DashboardStats(BaseModel):
    upcoming_meetings: int = 0
    open_actions: int = 0
    overdue_actions: int = 0
    decisions_pending: int = 0
    decisions_approved: int = 0
    my_open_actions: int = 0
    next_meeting: Optional[Meeting] = None
    upcoming: list[Meeting] = []
    attention_actions: list[ActionItem] = []
    recent_decisions: list[Decision] = []


# --- doc → model helpers (shared by routers; Mongo datetimes come back naive) ---
from lib.dates import today_iso  # noqa: E402


def meeting_from_doc(doc: dict) -> Meeting:
    data = dict(doc)
    data["scheduled_at"] = aware(data["scheduled_at"])
    if data.get("created_at"):
        data["created_at"] = aware(data["created_at"])
    return Meeting(**data)


def attendance_from_doc(doc: dict) -> Attendance:
    data = dict(doc)
    data["responded_at"] = aware(data["responded_at"])
    return Attendance(**data)


def decision_from_doc(doc: dict) -> Decision:
    data = dict(doc)
    if data.get("created_at"):
        data["created_at"] = aware(data["created_at"])
    if data.get("decided_at"):
        data["decided_at"] = aware(data["decided_at"])
    return Decision(**data)


def action_is_overdue(item: ActionItem) -> bool:
    return item.status != "completed" and bool(item.due_date) and item.due_date < today_iso()


def action_from_doc(doc: dict) -> ActionItem:
    data = dict(doc)
    if data.get("created_at"):
        data["created_at"] = aware(data["created_at"])
    item = ActionItem(**data)
    return item.model_copy(update={"overdue": action_is_overdue(item)})
