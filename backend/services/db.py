# ─────────────────────────────────────────────────────────────
# services/db.py  |  MongoDB connection & helpers
# ─────────────────────────────────────────────────────────────

from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import DESCENDING
import os

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DB_NAME   = "mission_control"

client: AsyncIOMotorClient | None = None
db = None


async def init_db():
    """Connect to MongoDB and create indexes."""
    global client, db
    client = AsyncIOMotorClient(MONGO_URI)
    db     = client[DB_NAME]

    # Indexes for fast queries
    await db.telemetry.create_index([("satellite_id", 1), ("timestamp", DESCENDING)])
    await db.alerts.create_index([("satellite_id", 1), ("timestamp", DESCENDING)])
    await db.alerts.create_index("resolved")
    print(f"[DB] Connected to MongoDB at {MONGO_URI}/{DB_NAME}")


def get_db():
    return db
