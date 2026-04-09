// src/pages/SettingsPage.jsx
// ─────────────────────────────────────────────────────────
// Settings & Configuration page.
// • WebSocket / API connection config
// • Alert threshold editor
// • Satellite display preferences
// • Data export (download history as JSON/CSV)
// • System diagnostics
// ─────────────────────────────────────────────────────────

import { useState, useCallback } from "react";
import { useMissionStore } from "../store/missionStore";
import { useAllTelemetry, SATELLITES } from "../hooks/useTelemetry";
import { SectionHeader, LoadingSpinner } from "../components/UI";
import { pingServer } from "../services/apiService";
import { wsService } from "../services/wsService";

// ── Default thresholds (can be overridden in UI) ──────────
const DEFAULT_THRESHOLDS = {
  temperature: { warn: 60, crit: 75 },
  battery:     { warn: 35, crit: 20 },
  signal:      { warn: 55, crit: 40 },
};

// ── Section card wrapper ──────────────────────────────────
function Section({ title, icon, children }) {
  return (
    <div className="card" style={{ padding: 16, marginBottom: 12 }}>
      <div style={{
        fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.2em",
        textTransform: "uppercase", color: "var(--accent)",
        marginBottom: 14, display: "flex", alignItems: "center", gap: 8,
      }}>
        <span>{icon}</span> {title}
      </div>
      {children}
    </div>
  );
}

// ── Labelled input row ────────────────────────────────────
function InputRow({ label, value, onChange, type = "text", min, max, step, unit }) {
  return (
    <div style={{
      display: "grid", gridTemplateColumns: "160px 1fr auto",
      alignItems: "center", gap: 10, marginBottom: 8,
    }}>
      <label style={{ fontSize: 11, color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>
        {label}
      </label>
      <input
        type={type} value={value} onChange={(e) => onChange(e.target.value)}
        min={min} max={max} step={step}
        style={{
          background: "var(--bg-raised)", border: "1px solid var(--border)",
          borderRadius: 5, padding: "5px 10px", color: "var(--text-primary)",
          fontFamily: "var(--font-mono)", fontSize: 12, outline: "none",
          transition: "border-color 0.2s",
        }}
        onFocus={e => e.target.style.borderColor = "var(--accent)"}
        onBlur={e  => e.target.style.borderColor = "var(--border)"}
      />
      {unit && <span style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>{unit}</span>}
    </div>
  );
}

// ── Threshold editor ──────────────────────────────────────
function ThresholdEditor({ thresholds, onChange }) {
  const params = [
    { key: "temperature", label: "Temperature", unit: "°C" },
    { key: "battery",     label: "Battery",     unit: "%" },
    { key: "signal",      label: "Signal",       unit: "%" },
  ];
  return (
    <div>
      <div style={{
        display: "grid", gridTemplateColumns: "130px 1fr 1fr",
        gap: 8, marginBottom: 6,
        fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)",
        textTransform: "uppercase", letterSpacing: "0.1em",
      }}>
        <div>Parameter</div>
        <div>⚠ Warning</div>
        <div>✕ Critical</div>
      </div>
      {params.map((p) => (
        <div key={p.key} style={{
          display: "grid", gridTemplateColumns: "130px 1fr 1fr",
          gap: 8, alignItems: "center", marginBottom: 8,
          padding: "8px 0", borderBottom: "1px solid var(--border)",
        }}>
          <div style={{ fontSize: 11, color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>
            {p.label} ({p.unit})
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input type="number"
              value={thresholds[p.key].warn}
              onChange={e => onChange(p.key, "warn", Number(e.target.value))}
              style={{
                width: 70, background: "rgba(245,158,11,0.08)",
                border: "1px solid rgba(245,158,11,0.4)",
                borderRadius: 4, padding: "4px 8px",
                color: "var(--warning)", fontFamily: "var(--font-mono)", fontSize: 12,
                outline: "none",
              }}
            />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input type="number"
              value={thresholds[p.key].crit}
              onChange={e => onChange(p.key, "crit", Number(e.target.value))}
              style={{
                width: 70, background: "rgba(239,68,68,0.08)",
                border: "1px solid rgba(239,68,68,0.4)",
                borderRadius: 4, padding: "4px 8px",
                color: "var(--danger)", fontFamily: "var(--font-mono)", fontSize: 12,
                outline: "none",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Connection diagnostics ────────────────────────────────
function ConnectionDiag() {
  const wsStatus  = useMissionStore((s) => s.wsStatus);
  const [apiPing, setApiPing] = useState(null);
  const [pinging, setPinging] = useState(false);

  const ping = useCallback(async () => {
    setPinging(true);
    const t0 = Date.now();
    try {
      await pingServer();
      setApiPing({ ok: true, ms: Date.now() - t0 });
    } catch {
      setApiPing({ ok: false, ms: null });
    }
    setPinging(false);
  }, []);

  const reconnect = useCallback(() => {
    wsService.disconnect();
    setTimeout(() => wsService.connect(), 300);
  }, []);

  const wsColor = wsStatus === "connected" ? "var(--success)" : wsStatus === "connecting" ? "var(--warning)" : "var(--danger)";

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
        {/* WebSocket */}
        <div style={{ background: "var(--bg-raised)", borderRadius: 8, padding: 12, border: "1px solid var(--border)" }}>
          <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)", marginBottom: 6 }}>WEBSOCKET</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: wsColor,
              animation: wsStatus === "connected" ? "pulse-dot 2s infinite" : "none" }} />
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: wsColor }}>
              {wsStatus.toUpperCase()}
            </span>
          </div>
          <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)", marginBottom: 8 }}>
            {import.meta.env.VITE_WS_URL || "ws://localhost:8000/ws/telemetry"}
          </div>
          <button className="btn btn--accent" onClick={reconnect} style={{ fontSize: 10, width: "100%", justifyContent: "center" }}>
            ↺ Reconnect
          </button>
        </div>

        {/* REST API */}
        <div style={{ background: "var(--bg-raised)", borderRadius: 8, padding: 12, border: "1px solid var(--border)" }}>
          <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)", marginBottom: 6 }}>REST API</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%",
              background: apiPing === null ? "var(--text-muted)" : apiPing.ok ? "var(--success)" : "var(--danger)" }} />
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12,
              color: apiPing === null ? "var(--text-muted)" : apiPing.ok ? "var(--success)" : "var(--danger)" }}>
              {apiPing === null ? "NOT TESTED" : apiPing.ok ? `OK  ${apiPing.ms}ms` : "UNREACHABLE"}
            </span>
          </div>
          <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)", marginBottom: 8 }}>
            {import.meta.env.VITE_API_URL || "http://localhost:8000"}
          </div>
          <button className="btn btn--accent" onClick={ping} disabled={pinging}
            style={{ fontSize: 10, width: "100%", justifyContent: "center" }}>
            {pinging ? <LoadingSpinner size={12} /> : "⬡ Ping API"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Data export ───────────────────────────────────────────
function DataExport() {
  const history  = useMissionStore((s) => s.history);
  const alerts   = useMissionStore((s) => s.alerts);

  const exportJSON = useCallback(() => {
    const data = { history, alerts, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = `mission-export-${Date.now()}.json`; a.click();
    URL.revokeObjectURL(url);
  }, [history, alerts]);

  const exportCSV = useCallback(() => {
    const rows = ["satellite_id,timestamp,temperature,battery,signal,altitude,velocity"];
    Object.entries(history).forEach(([satId, readings]) => {
      readings.forEach((r) => {
        rows.push(`${r.satellite_id},${r.timestamp},${r.temperature},${r.battery},${r.signal},${r.altitude},${r.velocity}`);
      });
    });
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = `telemetry-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  }, [history]);

  const totalReadings = Object.values(history).reduce((s, arr) => s + arr.length, 0);

  return (
    <div>
      <div style={{ fontSize: 11, color: "var(--text-secondary)", marginBottom: 12 }}>
        {totalReadings} readings in memory · {alerts.length} alerts
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn btn--accent" onClick={exportJSON}>
          ↓ Export JSON
        </button>
        <button className="btn btn--accent" onClick={exportCSV}>
          ↓ Export CSV
        </button>
      </div>
    </div>
  );
}

// ── System info panel ─────────────────────────────────────
function SystemInfo() {
  const telemetry = useAllTelemetry();
  const info = [
    { label: "Satellites tracked",  value: SATELLITES.length },
    { label: "Live readings",        value: telemetry.length },
    { label: "History buffer",       value: "80 points / satellite" },
    { label: "WS reconnect",         value: "Exponential backoff (2s → 30s)" },
    { label: "Alert dedup window",   value: "5 seconds" },
    { label: "ML model",             value: "RandomForest (scikit-learn)" },
    { label: "3D engine",            value: "Three.js r168" },
    { label: "Chart library",        value: "Recharts 2.12" },
    { label: "State management",     value: "Zustand 5" },
    { label: "Build tool",           value: "Vite 5.4" },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
      {info.map((item) => (
        <div key={item.label} style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "5px 8px", borderRadius: 4,
          background: "var(--bg-raised)", border: "1px solid var(--border)",
        }}>
          <span style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
            {item.label}
          </span>
          <span style={{ fontSize: 10, color: "var(--text-primary)", fontFamily: "var(--font-mono)", fontWeight: 700 }}>
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────
export default function SettingsPage() {
  const [thresholds, setThresholds] = useState(DEFAULT_THRESHOLDS);
  const [saved,      setSaved]      = useState(false);
  const clearAlerts = useMissionStore((s) => s.clearAlerts);

  const updateThreshold = useCallback((param, level, value) => {
    setThresholds((prev) => ({
      ...prev,
      [param]: { ...prev[param], [level]: value },
    }));
    setSaved(false);
  }, []);

  const saveThresholds = useCallback(() => {
    // Persist to localStorage for session continuity
    try {
      localStorage.setItem("mc_thresholds", JSON.stringify(thresholds));
    } catch {}
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }, [thresholds]);

  const resetThresholds = useCallback(() => {
    setThresholds(DEFAULT_THRESHOLDS);
    setSaved(false);
  }, []);

  return (
    <div className="animate-slide-up">
      <SectionHeader
        title="Settings & Configuration"
        subtitle="System preferences, alert thresholds, diagnostics"
      />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>

        {/* Left column */}
        <div>
          <Section title="Alert Thresholds" icon="⚠">
            <ThresholdEditor thresholds={thresholds} onChange={updateThreshold} />
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button className="btn btn--accent" onClick={saveThresholds}>
                {saved ? "✓ Saved!" : "Save Thresholds"}
              </button>
              <button className="btn" onClick={resetThresholds}>Reset Defaults</button>
            </div>
            {saved && (
              <div style={{ fontSize: 10, color: "var(--success)", fontFamily: "var(--font-mono)", marginTop: 6 }}>
                ✓ Thresholds saved to local storage
              </div>
            )}
          </Section>

          <Section title="Data Management" icon="◈">
            <DataExport />
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
              <div style={{ fontSize: 11, color: "var(--text-secondary)", marginBottom: 8 }}>
                Clear in-memory alert log
              </div>
              <button className="btn btn--danger" onClick={clearAlerts}>
                ✕ Clear All Alerts
              </button>
            </div>
          </Section>
        </div>

        {/* Right column */}
        <div>
          <Section title="Connection Diagnostics" icon="⬡">
            <ConnectionDiag />
          </Section>

          <Section title="System Information" icon="◎">
            <SystemInfo />
          </Section>

          <Section title="Keyboard Shortcuts" icon="⌇">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
              {[
                ["D", "Dashboard"],
                ["O", "3D Orbit"],
                ["T", "Telemetry"],
                ["A", "Alerts"],
                ["I", "AI Analysis"],
                ["C", "Compare"],
                ["S", "Settings"],
                ["V", "Voice toggle"],
                ["Esc", "Deselect"],
              ].map(([key, action]) => (
                <div key={key} style={{
                  display: "flex", justifyContent: "space-between",
                  padding: "4px 8px", background: "var(--bg-raised)",
                  border: "1px solid var(--border)", borderRadius: 4,
                }}>
                  <kbd style={{
                    fontFamily: "var(--font-mono)", fontSize: 10,
                    background: "var(--bg-card)", border: "1px solid var(--border)",
                    borderRadius: 3, padding: "1px 5px", color: "var(--accent)",
                  }}>{key}</kbd>
                  <span style={{ fontSize: 10, color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>
                    {action}
                  </span>
                </div>
              ))}
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
