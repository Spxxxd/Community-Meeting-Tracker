"""RBAC for the community app — admin vs member.

The role *list* is code (ships on every publish); each person's role is data on
their `users` doc keyed by the Clerk user id. Server-enforced on every request:
role is re-read from the database, never trusted from the token.
"""

import os
from datetime import datetime, timezone

import requests
from fastapi import Depends, HTTPException
from pymongo import ReturnDocument

from clerk_auth import require_user
from lib.db import db

# Highest first; keep `admin`.
ROLES = ["admin", "member"]
DEFAULT_ROLE = "member"
RETIRED_ROLES: dict[str, str] = {}  # removed role -> role its people move to
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}

# Which Clerk instance signed the person in: the first publish copies preview
# users into Live's database, so `env` keeps the two apart.
ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"
IN_ENV = {"env": {"$in": [ENV, None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


def _clerk_headers() -> dict:
    return {
        "Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}",
        "User-Agent": "emergent-app",
    }


def _clerk_profile(user_id: str) -> dict:
    """One Clerk lookup on first sign-in (never per request)."""
    r = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10, headers=_clerk_headers())
    r.raise_for_status()
    return r.json()


def _profile_fields(profile: dict) -> tuple[str, str]:
    email = ""
    for e in profile.get("email_addresses", []):
        if e.get("id") == profile.get("primary_email_address_id"):
            email = e.get("email_address", "")
            break
    email = email or (profile.get("email_addresses") or [{}])[0].get("email_address", "")
    name = " ".join(p for p in [profile.get("first_name"), profile.get("last_name")] if p) \
        or profile.get("username") or email.split("@")[0]
    return name, email


def _email_is_admin(profile: dict) -> bool:
    admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
    return any(
        e.get("email_address", "").lower() in admins
        and (e.get("verification") or {}).get("status") == "verified"
        for e in profile.get("email_addresses", [])
    )


async def current_member(user: dict = Depends(require_user)) -> dict:
    """The signed-in person's app record, role included — re-read every request."""
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if member is None or not member.get("role"):
        # First sign-in: resolve role + display fields once from the Clerk profile.
        profile = _clerk_profile(uid)
        name, email = _profile_fields(profile)
        role = "admin" if _email_is_admin(profile) else DEFAULT_ROLE
        member = await db.users.find_one_and_update(
            {"user_id": uid},
            {
                "$set": {"role": role, "env": ENV},
                "$setOnInsert": {
                    "user_id": uid, "name": name, "email": email,
                    "created_at": datetime.now(timezone.utc),
                },
            },
            upsert=True, projection={"_id": 0}, return_document=ReturnDocument.AFTER,
        )
    if member.get("env") != ENV:
        await db.users.update_one({"user_id": uid}, {"$set": {"env": ENV}})
    return {**member, "env": ENV, "role": effective_role(member["role"])}


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member["role"] not in roles:
            raise HTTPException(status_code=403, detail="Not allowed")
        return member
    return check
