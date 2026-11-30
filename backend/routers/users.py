"""Community accounts: /me plus the admin-only Users page and role management."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException

from lib.authz import (
    DEFAULT_ROLE,
    IN_ENV,
    RANK,
    ROLES,
    current_member,
    effective_role,
    require_role,
)
from lib.db import db
from models.community import RoleIn, UserOut, UsersResponse, aware

router = APIRouter(tags=["users"])


@router.get("/me", response_model=UserOut)
async def me(member: dict = Depends(current_member)):
    created = member.get("created_at")
    return UserOut(
        user_id=member["user_id"],
        name=member.get("name", ""),
        email=member.get("email", ""),
        role=member["role"],
        env=member.get("env"),
        created_at=aware(created) if isinstance(created, datetime) else None,
    )


@router.get("/users", response_model=UsersResponse)
async def list_users(admin: dict = Depends(require_role("admin"))):
    people = await db.users.find(IN_ENV, {"_id": 0}).to_list(1000)
    users: list[UserOut] = []
    for p in people:
        created = p.get("created_at")
        p = {**p, "role": effective_role(p.get("role"))}
        if isinstance(created, datetime):
            p["created_at"] = aware(created)
        users.append(UserOut(**p))
    users.sort(key=lambda u: u.name or u.email)
    return UsersResponse(roles=[r for r in ROLES if RANK[r] <= RANK[admin["role"]]], users=users)


@router.patch("/users/{user_id}/role", response_model=dict)
async def set_role(user_id: str, body: RoleIn, admin: dict = Depends(require_role("admin"))):
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(status_code=403, detail="Not allowed")
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, {"_id": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="User not found")
    if (effective_role(target.get("role")) == "admin" and body.role != "admin"
            and await db.users.count_documents({"role": "admin", **IN_ENV}) <= 1):
        raise HTTPException(status_code=409, detail="Keep at least one admin")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": body.role}})
    return {"user_id": user_id, "role": body.role}
