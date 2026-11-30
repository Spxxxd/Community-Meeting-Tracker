"""Shared Mongo handle — import `client`/`db` from here (server.py, routers, seed.py)."""

import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

load_dotenv(Path(__file__).parent.parent / ".env")

logger = logging.getLogger(__name__)

# Allow boot without Mongo so you can deploy first and fill MONGO_URL later.
_mongo_url = os.environ.get("MONGO_URL", "").strip()
_db_name = os.environ.get("DB_NAME", "community_tracker").strip() or "community_tracker"

if _mongo_url:
    client = AsyncIOMotorClient(_mongo_url)
    db = client[_db_name]
else:
    # Dummy so imports succeed. API routes that touch db will fail until you set MONGO_URL.
    client = None  # type: ignore
    db = None  # type: ignore
    logger.warning("MONGO_URL is not set — app will start but database features are disabled until you add it.")

# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "status_checks": [IndexModel([("timestamp", DESCENDING)], name="timestamp_desc")],
    "users": [
        IndexModel([("user_id", ASCENDING)], name="user_id", unique=True),
        IndexModel([("role", ASCENDING)], name="role"),
    ],
    "meetings": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("status", ASCENDING), ("scheduled_at", ASCENDING)], name="status_time"),
    ],
    "attendance": [
        IndexModel([("meeting_id", ASCENDING), ("user_id", ASCENDING)], name="meeting_user", unique=True),
    ],
    "decisions": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("status", ASCENDING)], name="status"),
        IndexModel([("meeting_id", ASCENDING)], name="meeting_id"),
    ],
    "actions": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("assignee_id", ASCENDING), ("due_date", ASCENDING)], name="assignee_due"),
        IndexModel([("status", ASCENDING)], name="status"),
        IndexModel([("meeting_id", ASCENDING)], name="meeting_id"),
        IndexModel([("decision_id", ASCENDING)], name="decision_id"),
    ],
    "reminders": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("sent_at", DESCENDING)], name="sent_at_desc"),
    ],
    "cron_runs": [
        IndexModel([("run_id", ASCENDING)], name="run_id", unique=True),
    ],
}


async def ensure_indexes() -> None:
    if db is None:
        logger.warning("Skipping index creation — MONGO_URL not set")
        return
    for collection, models in INDEXES.items():
        for model in models:  # one at a time so a bad spec skips only itself
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # never block boot on an index; the log line names what to fix
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)
