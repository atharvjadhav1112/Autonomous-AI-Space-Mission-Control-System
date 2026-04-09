# ─────────────────────────────────────────────────────────────
# services/simulator.py  |  Satellite Digital-Twin Simulator
# Simulates temperature, battery, signal, altitude with
# physics-inspired logic and random anomaly injection.
# ─────────────────────────────────────────────────────────────

import asyncio
import random
import math
import time
from datetime import datetime, timezone
from typing import Callable

from models.telemetry import TelemetryReading
from models.alert     import Alert, AlertSeverity
from services.db      import get_db

# ── Satellite definitions ────────────────────────────────────
SATELLITES = [
    {"id": "SAT-1", "name": "Helios Alpha",  "orbit_radius": 2.2, "orbit_speed": 0.4,  "inclination": 0.3},
    {"id": "SAT-2", "name": "Orion Beta",    "orbit_radius": 2.7, "orbit_speed": 0.25, "inclination": 0.8},
    {"id": "SAT-3", "name": "Luna Gamma",    "orbit_radius": 3.2, "orbit_speed": 0.15, "inclination": 1.2},
]


def _clamp(v, lo, hi):
    return max(lo, min(hi, v))


class SatelliteState:
    """Mutable state for one satellite."""

    def __init__(self, meta: dict):
        self.id         = meta["id"]
        self.name       = meta["name"]
        self.meta       = meta
        self.temperature = random.uniform(22, 40)
        self.battery     = random.uniform(80, 95)
        self.signal      = random.uniform(85, 100)
        self.altitude    = random.uniform(450, 550)
        self.velocity    = random.uniform(7.6, 7.8)
        self.anomaly     = False
        self._t          = 0.0           # internal time counter

    def tick(self, dt: float = 1.0):
        """Advance simulation by dt seconds."""
        self._t += dt

        # Eclipse / sunlight cycle (affects temperature)
        eclipse = math.sin(self._t * 0.02) < -0.3

        # Temperature: rises in sunlight, cools in eclipse
        temp_target = 70.0 if self.anomaly else (35.0 if not eclipse else 18.0)
        self.temperature += (temp_target - self.temperature) * 0.03 + random.uniform(-0.5, 0.5)

        # Battery: solar charging in sunlight, draining always
        charge_rate   = 0.04 if not eclipse else 0.0
        self.battery  = _clamp(self.battery - 0.03 + charge_rate + random.uniform(-0.01, 0.01), 0, 100)

        # Signal: fluctuates, drops during anomaly
        sig_target    = 40.0 if self.anomaly else 90.0
        self.signal  += (sig_target - self.signal) * 0.05 + random.uniform(-1, 1)
        self.signal   = _clamp(self.signal, 0, 100)

        # Altitude: slow Keplerian decay + random microthrust
        self.altitude = _clamp(self.altitude - 0.001 + random.uniform(-0.1, 0.1), 350, 700)

        # Velocity: coupled to altitude (Vis-viva approx)
        self.velocity = 7.9 * math.sqrt(6371 / (6371 + self.altitude - 350))

        self.temperature = _clamp(self.temperature, -10, 110)

    def to_reading(self) -> TelemetryReading:
        now = datetime.now(timezone.utc)
        return TelemetryReading(
            satellite_id=self.id,
            satellite_name=self.name,
            temperature=round(self.temperature, 2),
            battery=round(self.battery, 2),
            signal=round(self.signal, 2),
            altitude=round(self.altitude, 2),
            velocity=round(self.velocity, 4),
            timestamp=now,
        )


class SatelliteSimulator:
    """Runs all satellite states, persists telemetry, broadcasts via callbacks."""

    def __init__(self, tick_interval: float = 1.0):
        self.states: dict[str, SatelliteState] = {
            s["id"]: SatelliteState(s) for s in SATELLITES
        }
        self.tick_interval = tick_interval
        self._running      = False
        self._callbacks: list[Callable] = []
        self._anomaly_counter = 0

    def add_broadcast_callback(self, cb: Callable):
        self._callbacks.append(cb)

    def remove_broadcast_callback(self, cb: Callable):
        if cb in self._callbacks: self._callbacks.remove(cb)

    def stop(self):
        self._running = False

    async def run(self):
        self._running = True
        print("[Simulator] Starting satellite simulation loop")
        while self._running:
            self._anomaly_counter += 1

            # Inject random anomaly every ~30s
            if self._anomaly_counter % 30 == 0:
                victim = random.choice(list(self.states.values()))
                victim.anomaly = True
                print(f"[Simulator] Anomaly injected on {victim.id}")
            # Clear anomaly after 10s
            if self._anomaly_counter % 40 == 0:
                for s in self.states.values():
                    s.anomaly = False

            readings = []
            for state in self.states.values():
                state.tick(self.tick_interval)
                reading = state.to_reading()
                readings.append(reading)
                await self._persist_telemetry(reading)
                await self._check_alerts(reading)

            # Broadcast to all WebSocket listeners
            # Safe serialisation — convert datetime to isoformat manually
            payload = []
            for r in readings:
                d = r.model_dump()
                for k, v in d.items():
                    if hasattr(v, "isoformat"):
                        d[k] = v.isoformat()
                payload.append(d)
            for cb in list(self._callbacks):
                try:
                    await cb(payload)
                except Exception as e:
                    print(f"[Simulator] Broadcast error: {e}")

            await asyncio.sleep(self.tick_interval)

    async def _persist_telemetry(self, reading: TelemetryReading):
        db = get_db()
        if db is None:
            return
        try:
            await db.telemetry.insert_one(reading.model_dump(mode="json"))
        except Exception as e:
            print(f"[DB] Telemetry write error: {e}")

    async def _check_alerts(self, reading: TelemetryReading):
        db = get_db()
        if db is None:
            return
        alerts = []
        if reading.temperature > 75:
            alerts.append(Alert(
                satellite_id=reading.satellite_id,
                severity=AlertSeverity.CRITICAL,
                parameter="temperature",
                value=reading.temperature,
                message=f"{reading.satellite_id}: CRITICAL overheating {reading.temperature}°C",
            ))
        elif reading.temperature > 60:
            alerts.append(Alert(
                satellite_id=reading.satellite_id,
                severity=AlertSeverity.WARNING,
                parameter="temperature",
                value=reading.temperature,
                message=f"{reading.satellite_id}: High temperature {reading.temperature}°C",
            ))
        if reading.signal < 40:
            alerts.append(Alert(
                satellite_id=reading.satellite_id,
                severity=AlertSeverity.CRITICAL,
                parameter="signal",
                value=reading.signal,
                message=f"{reading.satellite_id}: Signal loss {reading.signal}%",
            ))
        if reading.battery < 20:
            alerts.append(Alert(
                satellite_id=reading.satellite_id,
                severity=AlertSeverity.WARNING,
                parameter="battery",
                value=reading.battery,
                message=f"{reading.satellite_id}: Low battery {reading.battery}%",
            ))
        for alert in alerts:
            try:
                await db.alerts.insert_one(alert.model_dump(mode="json"))
            except Exception as e:
                print(f"[DB] Alert write error: {e}")

    def get_latest(self) -> list[TelemetryReading]:
        return [s.to_reading() for s in self.states.values()]
