"""Seed demo users (via the preview Clerk instance) + demo community data.

Run: cd /app/backend && python seed.py   (idempotent)
Demo passwords live in memory/test_credentials.md — never printed here.
"""

import asyncio
import os
from datetime import datetime, timedelta, timezone

import requests
from dotenv import load_dotenv

load_dotenv()
from lib.db import client, db, ensure_indexes  # noqa: E402

BACKEND_API = "https://api.clerk.com/v1"

DEMO_USERS = [
    {"email": "admin@community.org", "password": "Quorum-Admin-2026", "first": "Ada", "last": "Okafor", "role": "admin"},
    {"email": "member@community.org", "password": "Quorum-Member-2026", "first": "Miguel", "last": "Santos", "role": "member"},
]


def _bapi(method: str, path: str, body: dict | None = None):
    r = requests.request(
        method, BACKEND_API + path, json=body, timeout=20,
        headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "emergent-app"},
    )
    r.raise_for_status()
    return r.json()


def ensure_clerk_user(email: str, password: str, first: str, last: str) -> str:
    found = _bapi("GET", f"/users?email_address={email}")
    if found:
        return found[0]["id"]
    user = _bapi("POST", "/users", {
        "email_address": [email], "password": password,
        "skip_password_checks": True, "first_name": first, "last_name": last,
    })
    return user["id"]


async def seed() -> None:
    now = datetime.now(timezone.utc)

    # 1) Demo accounts: create in Clerk (preview instance) + mirror app docs with roles.
    for u in DEMO_USERS:
        try:
            user_id = ensure_clerk_user(u["email"], u["password"], u["first"], u["last"])
        except Exception as exc:
            print(f"  ! Clerk user {u['email']} not created: {exc}")
            continue
        name = f"{u['first']} {u['last']}"
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"role": u["role"], "name": name, "email": u["email"]},
             "$setOnInsert": {"user_id": user_id, "created_at": now}},
            upsert=True,
        )
        print(f"  + user {u['email']} ({u['role']})")

    # 2) Demo community content — only when the collection is empty.
    if await db.meetings.count_documents({}) > 0:
        print("  = meetings already seeded, skipping content")
        client.close()
        return

    admin_row = await db.users.find_one({"role": "admin"}) or {}
    admin_id, admin_name = admin_row.get("user_id", ""), admin_row.get("name", "Admin")
    member_row = await db.users.find_one({"role": "member"}) or {}
    member_id, member_name = member_row.get("user_id", ""), member_row.get("name", "Member")

    def at(days: float, hour: int, minute: int = 0) -> datetime:
        base = now + timedelta(days=days)
        return base.replace(hour=hour, minute=minute, second=0, microsecond=0)

    m1 = {
        "id": "m-assembly-oct",
        "title": "Monthly Community Assembly",
        "description": "Regular monthly gathering: neighbourhood updates, open floor and decision votes.",
        "location": "Community Hall, Room 2",
        "scheduled_at": at(3, 18, 30),
        "duration_minutes": 90,
        "status": "scheduled",
        "agenda": [
            {"id": "ag-1", "title": "Welcome and minutes of the last meeting", "description": "Read-back and sign-off", "duration_minutes": 10, "order": 0},
            {"id": "ag-2", "title": "Dog park fencing upgrade proposal", "description": "Quotes and vote", "duration_minutes": 25, "order": 1},
            {"id": "ag-3", "title": "Tool-library startup grant", "description": "Member proposal, first reading", "duration_minutes": 20, "order": 2},
            {"id": "ag-4", "title": "Open floor", "description": "Questions from attendees", "duration_minutes": 15, "order": 3},
        ],
        "created_by": admin_id, "created_by_name": admin_name, "created_at": now,
    }
    m2 = {
        "id": "m-park-review",
        "title": "Riverside Park Renovation — Review",
        "description": "Review of the park renovation results and follow-up actions.",
        "location": "Riverside Pavilion",
        "scheduled_at": at(-10, 17, 0),
        "duration_minutes": 75,
        "status": "completed",
        "agenda": [
            {"id": "ag-5", "title": "Renovation walk-through report", "description": "", "duration_minutes": 20, "order": 0},
            {"id": "ag-6", "title": "Mural project funding vote", "description": "Final vote on the $2,400 grant", "duration_minutes": 25, "order": 1},
            {"id": "ag-7", "title": "Action assignments", "description": "", "duration_minutes": 15, "order": 2},
        ],
        "created_by": admin_id, "created_by_name": admin_name, "created_at": now,
    }
    m3 = {
        "id": "m-budget-q",
        "title": "Quarterly Budget Planning",
        "description": "Setting community priorities for next quarter's shared budget.",
        "location": "Community Hall, Room 1",
        "scheduled_at": at(14, 15, 0),
        "duration_minutes": 120,
        "status": "scheduled",
        "agenda": [
            {"id": "ag-8", "title": "Quarterly budget review", "description": "", "duration_minutes": 45, "order": 0},
            {"id": "ag-9", "title": "Priorities vote", "description": "", "duration_minutes": 30, "order": 1},
        ],
        "created_by": admin_id, "created_by_name": admin_name, "created_at": now,
    }
    await db.meetings.insert_many([m1, m2, m3])

    if admin_id and member_id:
        await db.attendance.insert_many([
            {"id": "att-1", "meeting_id": m1["id"], "user_id": admin_id, "name": admin_name,
             "email": "admin@community.org", "status": "going", "responded_at": now},
            {"id": "att-2", "meeting_id": m1["id"], "user_id": member_id, "name": member_name,
             "email": "member@community.org", "status": "going", "responded_at": now},
            {"id": "att-3", "meeting_id": m2["id"], "user_id": admin_id, "name": admin_name,
             "email": "admin@community.org", "status": "going", "responded_at": now},
            {"id": "att-4", "meeting_id": m2["id"], "user_id": member_id, "name": member_name,
             "email": "member@community.org", "status": "going", "responded_at": now},
        ])

    def iso(days: float) -> str:
        return (now + timedelta(days=days)).strftime("%Y-%m-%d")

    decisions = [
        {"id": "d-mural", "meeting_id": m2["id"], "title": "Approve mural project funding of $2,400",
         "description": "Commission a local artist for the community centre wall.",
         "status": "approved", "votes_for": 9, "votes_against": 2, "votes_abstain": 1,
         "impact": "medium", "decided_at": at(-10, 18, 0), "created_by": admin_id, "created_by_name": admin_name, "created_at": now},
        {"id": "d-newsletter", "meeting_id": m2["id"], "title": "Publish the community newsletter monthly",
         "description": "Move from quarterly to monthly editions.",
         "status": "completed", "votes_for": 11, "votes_against": 0, "votes_abstain": 2,
         "impact": "low", "decided_at": at(-10, 18, 20), "created_by": admin_id, "created_by_name": admin_name, "created_at": now},
        {"id": "d-dogpark", "meeting_id": m1["id"], "title": "Dog park fencing upgrade",
         "description": "Replace the worn chain-link fence with a taller, shaded enclosure.",
         "status": "under_review", "votes_for": 3, "votes_against": 1, "votes_abstain": 4,
         "impact": "high", "decided_at": None, "created_by": admin_id, "created_by_name": admin_name, "created_at": now},
        {"id": "d-toollib", "meeting_id": None, "title": "Shared tool-library startup grant",
         "description": "Member proposal: seed funding for a neighbourhood tool library.",
         "status": "proposed", "votes_for": 0, "votes_against": 0, "votes_abstain": 0,
         "impact": "medium", "decided_at": None, "created_by": admin_id, "created_by_name": admin_name, "created_at": now},
        {"id": "d-parking", "meeting_id": m2["id"], "title": "Paid parking permits for visitors",
         "description": "Introduce paid visitor permits around the community centre.",
         "status": "rejected", "votes_for": 2, "votes_against": 10, "votes_abstain": 1,
         "impact": "low", "decided_at": at(-10, 18, 40), "created_by": admin_id, "created_by_name": admin_name, "created_at": now},
    ]
    await db.decisions.insert_many(decisions)

    actions = [
        {"id": "a-mural-shortlist", "meeting_id": m2["id"], "decision_id": "d-mural",
         "title": "Draft mural artist shortlist", "description": "Collect three portfolios and costs.",
         "assignee_id": member_id, "assignee_name": member_name, "assignee_email": "member@community.org",
         "due_date": iso(-2), "priority": "high", "status": "open",
         "created_by": admin_id, "created_by_name": admin_name, "created_at": now},
        {"id": "a-fence-quotes", "meeting_id": m1["id"], "decision_id": "d-dogpark",
         "title": "Collect fencing upgrade quotes", "description": "Two contractor quotes for the vote.",
         "assignee_id": member_id, "assignee_name": member_name, "assignee_email": "member@community.org",
         "due_date": iso(3), "priority": "high", "status": "in_progress",
         "created_by": admin_id, "created_by_name": admin_name, "created_at": now},
        {"id": "a-newsletter-oct", "meeting_id": m2["id"], "decision_id": "d-newsletter",
         "title": "Send October newsletter edition", "description": "",
         "assignee_id": member_id, "assignee_name": member_name, "assignee_email": "member@community.org",
         "due_date": iso(-5), "priority": "medium", "status": "completed",
         "created_by": admin_id, "created_by_name": admin_name, "created_at": now},
        {"id": "a-elm-stalls", "meeting_id": None, "decision_id": None,
         "title": "Book Elm Street vendor stalls", "description": "Confirm the weekend market layout.",
         "assignee_id": admin_id, "assignee_name": admin_name, "assignee_email": "admin@community.org",
         "due_date": iso(12), "priority": "medium", "status": "open",
         "created_by": admin_id, "created_by_name": admin_name, "created_at": now},
        {"id": "a-budget-outline", "meeting_id": m3["id"], "decision_id": None,
         "title": "Draft budget proposal outline", "description": "First outline before the quarterly session.",
         "assignee_id": admin_id, "assignee_name": admin_name, "assignee_email": "admin@community.org",
         "due_date": iso(5), "priority": "medium", "status": "in_progress",
         "created_by": admin_id, "created_by_name": admin_name, "created_at": now},
        {"id": "a-archive-spring", "meeting_id": None, "decision_id": None,
         "title": "Archive spring meeting minutes", "description": "",
         "assignee_id": member_id, "assignee_name": member_name, "assignee_email": "member@community.org",
         "due_date": iso(-1), "priority": "low", "status": "open",
         "created_by": admin_id, "created_by_name": admin_name, "created_at": now},
    ]
    await db.actions.insert_many(actions)

    await ensure_indexes()
    print("  + 3 meetings, 5 decisions, 6 actions seeded")
    client.close()


if __name__ == "__main__":
    asyncio.run(seed())
