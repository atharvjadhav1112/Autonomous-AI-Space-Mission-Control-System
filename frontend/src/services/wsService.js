// src/services/wsService.js
// ─────────────────────────────────────────────────────────
// WebSocket client — connects to FastAPI /ws/telemetry,
// parses incoming telemetry, derives alerts, and pushes
// everything into the Zustand store.
// ─────────────────────────────────────────────────────────

import { useMissionStore } from "../store/missionStore";

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8000/ws/telemetry";
const PING_INTERVAL_MS = 25_000;

// ── Alert derivation (mirrors backend logic) ───────────────
function deriveAlerts(readings) {
  const alerts = [];
  const now = new Date().toISOString();
  readings.forEach((r) => {
    if (r.temperature > 75)
      alerts.push({ satellite_id: r.satellite_id, severity: "critical", parameter: "temperature",
        value: r.temperature, message: `${r.satellite_id}: CRITICAL overheating ${r.temperature.toFixed(1)}°C`, timestamp: now });
    else if (r.temperature > 60)
      alerts.push({ satellite_id: r.satellite_id, severity: "warning", parameter: "temperature",
        value: r.temperature, message: `${r.satellite_id}: High temperature ${r.temperature.toFixed(1)}°C`, timestamp: now });

    if (r.signal < 40)
      alerts.push({ satellite_id: r.satellite_id, severity: "critical", parameter: "signal",
        value: r.signal, message: `${r.satellite_id}: Signal loss ${r.signal.toFixed(1)}%`, timestamp: now });
    else if (r.signal < 55)
      alerts.push({ satellite_id: r.satellite_id, severity: "warning", parameter: "signal",
        value: r.signal, message: `${r.satellite_id}: Weak signal ${r.signal.toFixed(1)}%`, timestamp: now });

    if (r.battery < 20)
      alerts.push({ satellite_id: r.satellite_id, severity: "critical", parameter: "battery",
        value: r.battery, message: `${r.satellite_id}: Critical battery ${r.battery.toFixed(1)}%`, timestamp: now });
    else if (r.battery < 35)
      alerts.push({ satellite_id: r.satellite_id, severity: "warning", parameter: "battery",
        value: r.battery, message: `${r.satellite_id}: Low battery ${r.battery.toFixed(1)}%`, timestamp: now });
  });
  return alerts;
}

class MissionWebSocket {
  constructor() {
    this.ws         = null;
    this.pingTimer  = null;
    this.reconnectDelay = 2000;
    this.reconnectMax   = 30000;
    this._destroyed = false;
  }

  connect() {
    const store = useMissionStore.getState();
    store.setWsStatus("connecting");
    console.log(`[WS] Connecting to ${WS_URL}`);

    try {
      this.ws = new WebSocket(WS_URL);
    } catch (err) {
      console.error("[WS] Failed to create WebSocket:", err);
      store.setWsStatus("error");
      this._scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      console.log("[WS] Connected");
      useMissionStore.getState().setWsStatus("connected");
      this.reconnectDelay = 2000;   // reset backoff
      this._startPing();
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "telemetry") {
          const readings = msg.data;
          useMissionStore.getState().updateTelemetry(readings);
          const newAlerts = deriveAlerts(readings);
          if (newAlerts.length) {
            useMissionStore.getState().addAlerts(newAlerts);
          }
        }
      } catch (err) {
        console.warn("[WS] Parse error:", err);
      }
    };

    this.ws.onerror = (err) => {
      console.error("[WS] Error:", err);
      useMissionStore.getState().setWsStatus("error");
    };

    this.ws.onclose = (e) => {
      console.warn(`[WS] Closed (${e.code})`);
      useMissionStore.getState().setWsStatus("disconnected");
      this._stopPing();
      if (!this._destroyed) this._scheduleReconnect();
    };
  }

  disconnect() {
    this._destroyed = true;
    this._stopPing();
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
    }
  }

  _startPing() {
    this._stopPing();
    this.pingTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send("ping");
      }
    }, PING_INTERVAL_MS);
  }

  _stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  _scheduleReconnect() {
    console.log(`[WS] Reconnecting in ${this.reconnectDelay}ms`);
    setTimeout(() => {
      if (!this._destroyed) this.connect();
    }, this.reconnectDelay);
    // Exponential backoff, capped at 30s
    this.reconnectDelay = Math.min(this.reconnectDelay * 1.5, this.reconnectMax);
  }
}

// Singleton
export const wsService = new MissionWebSocket();
