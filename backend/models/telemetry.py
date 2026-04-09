# ─────────────────────────────────────────────────────────────
# models/telemetry.py  |  Telemetry data models
# ─────────────────────────────────────────────────────────────

from pydantic import BaseModel, Field
from datetime import datetime, timezone
from typing import Optional


class TelemetryReading(BaseModel):
    satellite_id:   str
    satellite_name: str
    temperature:    float   # °C
    battery:        float   # %
    signal:         float   # %
    altitude:       float   # km
    velocity:       float   # km/s
    timestamp:      datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = {"json_encoders": {datetime: lambda v: v.isoformat()}}


class TelemetryIngest(BaseModel):
    """Shape for POST /telemetry (external source ingestion)."""
    satellite_id: str
    temperature:  float
    battery:      float
    signal:       float
    altitude:     float
    velocity:     Optional[float] = 7.7
