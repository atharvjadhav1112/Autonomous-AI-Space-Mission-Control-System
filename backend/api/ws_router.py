# api/ws_router.py — FIXED v2
# Fix 1: Removed Request parameter (previous fix)
# Fix 2: Wrapped receive_text in proper error handling
# Fix 3: Safe JSON serialisation for datetime objects
# Fix 4: Send initial state only after connection fully established

import json
from datetime import datetime, date
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()

# ── Simulator reference ───────────────────────────────────
_simulator = None

def set_simulator(sim):
    global _simulator
    _simulator = sim

def get_simulator():
    return _simulator


# ── Safe JSON encoder (handles datetime) ─────────────────
def _safe_json(obj):
    """Serialise telemetry payload to JSON string safely."""
    def default(o):
        if isinstance(o, (datetime, date)):
            return o.isoformat()
        raise TypeError(f"Object of type {type(o)} is not JSON serialisable")
    return json.dumps(obj, default=default)


def _reading_to_dict(reading):
    """Convert a TelemetryReading to a plain dict with serialised datetime."""
    d = reading.model_dump()
    # Manually convert datetime fields
    for key, val in d.items():
        if isinstance(val, (datetime, date)):
            d[key] = val.isoformat()
    return d


# ── Connection manager ────────────────────────────────────
class ConnectionManager:
    def __init__(self):
        self.active: set[WebSocket] = set()

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active.add(ws)
        print(f"[WS] Client connected  | total={len(self.active)}")

    def disconnect(self, ws: WebSocket):
        self.active.discard(ws)
        print(f"[WS] Client disconnected | total={len(self.active)}")

    async def broadcast(self, payload: list[dict]):
        if not self.active:
            return
        try:
            msg = _safe_json({"type": "telemetry", "data": payload})
        except Exception as e:
            print(f"[WS] Serialisation error: {e}")
            return
        dead = set()
        for ws in self.active:
            try:
                await ws.send_text(msg)
            except Exception:
                dead.add(ws)
        self.active -= dead


manager = ConnectionManager()


@router.websocket("/telemetry")
async def ws_telemetry(websocket: WebSocket):
    """
    WebSocket endpoint — ws://host/ws/telemetry
    Pushes live telemetry every ~1 second:
      { "type": "telemetry", "data": [ <TelemetryReading>, ... ] }
    """
    sim = get_simulator()
    if sim is None:
        await websocket.accept()
        await websocket.close(code=1011, reason="Simulator not initialised")
        return

    # Accept the connection FIRST before any other operations
    await manager.connect(websocket)

    # Broadcast callback registered with simulator
    async def on_tick(payload):
        await manager.broadcast(payload)

    sim.add_broadcast_callback(on_tick)

    # Send current readings immediately after connect
    try:
        latest = [_reading_to_dict(r) for r in sim.get_latest()]
        await websocket.send_text(_safe_json({"type": "telemetry", "data": latest}))
    except Exception as e:
        print(f"[WS] Initial send error: {e}")

    # Keep connection alive — listen for pings
    try:
        while True:
            try:
                data = await websocket.receive_text()
                if data == "ping":
                    await websocket.send_text(_safe_json({"type": "pong"}))
            except RuntimeError as e:
                # Socket closed mid-receive — exit cleanly
                print(f"[WS] Receive error (normal on disconnect): {e}")
                break
    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(websocket)
        try:
            sim._callbacks.remove(on_tick)
        except (ValueError, AttributeError):
            pass
        print("[WS] Connection cleaned up")
