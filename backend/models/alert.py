# ─────────────────────────────────────────────────────────────
# models/alert.py  |  Alert data models
# ─────────────────────────────────────────────────────────────

from pydantic import BaseModel, Field
from datetime import datetime, timezone
from enum import Enum


class AlertSeverity(str, Enum):
    INFO     = "info"
    WARNING  = "warning"
    CRITICAL = "critical"


class Alert(BaseModel):
    satellite_id: str
    severity:     AlertSeverity
    parameter:    str            # temperature | battery | signal | altitude
    value:        float
    message:      str
    resolved:     bool     = False
    timestamp:    datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = {"json_encoders": {datetime: lambda v: v.isoformat()}}
