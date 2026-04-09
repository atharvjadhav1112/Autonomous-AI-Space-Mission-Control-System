# ─────────────────────────────────────────────────────────────
# api/alerts_router.py  |  REST endpoints for alerts
# ─────────────────────────────────────────────────────────────

from fastapi import APIRouter, HTTPException, Query
from models.alert import Alert
from services.db  import get_db

router = APIRouter()


@router.get("", response_model=list[dict])
async def get_alerts(
    satellite_id: str | None = None,
    resolved: bool | None    = None,
    limit: int = Query(50, ge=1, le=200),
):
    """Return recent alerts, optionally filtered."""
    db = get_db()
    if db is None:
        raise HTTPException(503, "Database unavailable")

    query: dict = {}
    if satellite_id:
        query["satellite_id"] = satellite_id
    if resolved is not None:
        query["resolved"] = resolved

    cursor = db.alerts.find(query, {"_id": 0}).sort("timestamp", -1).limit(limit)
    docs   = await cursor.to_list(length=limit)
    return docs


@router.patch("/{satellite_id}/resolve")
async def resolve_alerts(satellite_id: str):
    """Mark all unresolved alerts for a satellite as resolved."""
    db = get_db()
    if db is None:
        raise HTTPException(503, "Database unavailable")

    result = await db.alerts.update_many(
        {"satellite_id": satellite_id, "resolved": False},
        {"$set": {"resolved": True}},
    )
    return {"resolved_count": result.modified_count}


@router.get("/summary")
async def alert_summary():
    """Return per-satellite alert counts."""
    db = get_db()
    if db is None:
        raise HTTPException(503, "Database unavailable")

    pipeline = [
        {"$match": {"resolved": False}},
        {"$group": {
            "_id": "$satellite_id",
            "critical": {"$sum": {"$cond": [{"$eq": ["$severity", "critical"]}, 1, 0]}},
            "warning":  {"$sum": {"$cond": [{"$eq": ["$severity", "warning"]},  1, 0]}},
            "total":    {"$sum": 1},
        }},
    ]
    cursor = db.alerts.aggregate(pipeline)
    result = await cursor.to_list(length=100)
    return result
