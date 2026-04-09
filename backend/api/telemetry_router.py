# ─────────────────────────────────────────────────────────────
# api/telemetry_router.py  |  REST endpoints for telemetry
# ─────────────────────────────────────────────────────────────

from fastapi import APIRouter, Request, HTTPException, Query
from datetime import datetime, timezone, timedelta
from models.telemetry import TelemetryIngest, TelemetryReading
from services.db import get_db

router = APIRouter()


@router.get("/latest", response_model=list[TelemetryReading])
async def get_latest_telemetry(request: Request):
    """Return the most recent reading for every satellite."""
    sim = request.app.state.simulator
    return sim.get_latest()


@router.get("/{satellite_id}", response_model=list[dict])
async def get_telemetry_history(
    satellite_id: str,
    limit: int = Query(60, ge=1, le=500),
    minutes: int = Query(60, ge=1, le=1440),
):
    """Return historical telemetry for a satellite."""
    db = get_db()
    if db is None:
        raise HTTPException(503, "Database unavailable")

    since = datetime.now(timezone.utc) - timedelta(minutes=minutes)
    cursor = db.telemetry.find(
        {"satellite_id": satellite_id, "timestamp": {"$gte": since}},
        {"_id": 0}
    ).sort("timestamp", -1).limit(limit)

    docs = await cursor.to_list(length=limit)
    return list(reversed(docs))


@router.post("", status_code=201)
async def ingest_telemetry(payload: TelemetryIngest, request: Request):
    """
    Accept telemetry from an external source (e.g. ground station).
    Persists to MongoDB and triggers alert checking.
    """
    db = get_db()
    if db is None:
        raise HTTPException(503, "Database unavailable")

    doc = payload.model_dump()
    doc["timestamp"] = datetime.now(timezone.utc).isoformat()
    await db.telemetry.insert_one(doc)
    return {"status": "accepted", "satellite_id": payload.satellite_id}
