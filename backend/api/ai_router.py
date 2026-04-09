# ─────────────────────────────────────────────────────────────
# api/ai_router.py  |  AI / ML endpoints
# - GET  /ai/health/{satellite_id}   → health score + risk
# - POST /ai/predict                 → batch prediction
# - GET  /ai/report                  → mission summary
# ─────────────────────────────────────────────────────────────

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from ai.anomaly_detector import AnomalyDetector
from ai.health_scorer    import HealthScorer

router   = APIRouter()
detector = AnomalyDetector()
scorer   = HealthScorer()


class PredictRequest(BaseModel):
    satellite_id: str
    temperature:  float
    battery:      float
    signal:       float
    altitude:     float


@router.get("/health/{satellite_id}")
async def get_ai_health(satellite_id: str, request: Request):
    """
    Run ML health scoring + anomaly detection for a satellite
    using its latest telemetry reading.
    """
    sim = request.app.state.simulator
    state = sim.states.get(satellite_id)
    if not state:
        raise HTTPException(404, f"Satellite {satellite_id} not found")

    reading = state.to_reading()
    features = {
        "temperature": reading.temperature,
        "battery":     reading.battery,
        "signal":      reading.signal,
        "altitude":    reading.altitude,
    }

    health  = scorer.score(features)
    anomaly = detector.predict(features)

    return {
        "satellite_id":   satellite_id,
        "health_score":   health["score"],
        "health_grade":   health["grade"],
        "anomaly_risk":   anomaly["risk"],
        "anomaly_label":  anomaly["label"],
        "anomaly_flags":  anomaly["flags"],
        "recommended_action": _recommend(health["score"], anomaly["flags"]),
    }


@router.post("/predict")
async def batch_predict(payload: PredictRequest):
    """Predict health + anomaly for arbitrary telemetry values."""
    features = {
        "temperature": payload.temperature,
        "battery":     payload.battery,
        "signal":      payload.signal,
        "altitude":    payload.altitude,
    }
    health  = scorer.score(features)
    anomaly = detector.predict(features)
    return {
        "satellite_id":  payload.satellite_id,
        "health_score":  health["score"],
        "health_grade":  health["grade"],
        "anomaly_risk":  anomaly["risk"],
        "anomaly_label": anomaly["label"],
        "anomaly_flags": anomaly["flags"],
    }


@router.get("/report")
async def mission_report(request: Request):
    """Generate a fleet-wide mission status summary."""
    sim      = request.app.state.simulator
    readings = sim.get_latest()
    report   = []

    for r in readings:
        features = {
            "temperature": r.temperature,
            "battery":     r.battery,
            "signal":      r.signal,
            "altitude":    r.altitude,
        }
        health  = scorer.score(features)
        anomaly = detector.predict(features)
        report.append({
            "satellite_id":   r.satellite_id,
            "satellite_name": r.satellite_name,
            "health_score":   health["score"],
            "health_grade":   health["grade"],
            "anomaly_risk":   anomaly["risk"],
            "status":         "CRITICAL" if health["score"] < 40 else
                              "WARNING"  if health["score"] < 70 else "NOMINAL",
            "recommended_action": _recommend(health["score"], anomaly["flags"]),
        })

    overall = sum(r["health_score"] for r in report) / len(report) if report else 0
    return {
        "fleet_health": round(overall, 1),
        "satellites":   report,
        "timestamp":    __import__("datetime").datetime.utcnow().isoformat(),
    }


def _recommend(score: float, flags: list[str]) -> str:
    if "OVERHEAT" in flags:
        return "REDUCE_POWER: Activate thermal radiators, reduce payload duty cycle"
    if "SIGNAL_LOSS" in flags:
        return "REORIENT_ANTENNA: Execute attitude manoeuvre toward ground station"
    if "LOW_BATTERY" in flags:
        return "SAFE_MODE: Disable non-essential subsystems, maximise solar charging"
    if score < 40:
        return "EMERGENCY: Initiate contingency protocol, contact ground control"
    if score < 70:
        return "MONITOR: Increase telemetry polling rate, standby for intervention"
    return "NOMINAL: No action required"
