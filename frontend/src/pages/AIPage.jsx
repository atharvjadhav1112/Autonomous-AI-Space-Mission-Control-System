// src/pages/AIPage.jsx
// ─────────────────────────────────────────────────────────
// AI Analysis page — fetches ML health scores, anomaly risk,
// decision engine output and mission report from FastAPI.
// ─────────────────────────────────────────────────────────

import { useState, useCallback, useEffect } from "react";
import { fetchAiHealth, fetchMissionReport } from "../services/apiService";
import { useAllTelemetry, SATELLITES } from "../hooks/useTelemetry";
import { SectionHeader, LoadingSpinner, AlertBadge, StatusBar } from "../components/UI";

// ── Decision engine (rule-based) ──────────────────────────
function decisionEngine(tel) {
  const actions = [];
  if (tel.temperature > 75) actions.push({ action: "REDUCE POWER", detail: "Activate thermal radiators, cut payload duty cycle", color: "var(--danger)" });
  if (tel.temperature > 60) actions.push({ action: "THERMAL WATCH", detail: "Monitor temperature, prepare radiator deployment", color: "var(--warning)" });
  if (tel.signal < 40)      actions.push({ action: "REORIENT ANTENNA", detail: "Execute attitude manoeuvre toward ground station", color: "var(--danger)" });
  if (tel.battery < 20)     actions.push({ action: "ENTER SAFE MODE", detail: "Disable non-essential subsystems, max solar charge", color: "var(--danger)" });
  if (tel.battery < 35)     actions.push({ action: "CONSERVE POWER", detail: "Defer non-critical tasks, increase charge rate", color: "var(--warning)" });
  if (actions.length === 0) actions.push({ action: "NOMINAL", detail: "No intervention required", color: "var(--success)" });
  return actions;
}

// ── Anomaly risk matrix ───────────────────────────────────
function RiskMatrix({ allTel }) {
  const fields = [
    { key: "temperature", label: "Temperature", warn: 60, crit: 75, max: 100 },
    { key: "battery",     label: "Battery",     warn: 35, crit: 20, max: 100 },
    { key: "signal",      label: "Signal",      warn: 55, crit: 40, max: 100 },
    { key: "altitude",    label: "Altitude",    warn: 380, crit: 350, max: 700 },
  ];

  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.18em",
        textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 12 }}>Anomaly Risk Matrix</div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-mono)", fontSize: 11 }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left", color: "var(--text-muted)", fontSize: 9,
                padding: "4px 8px", borderBottom: "1px solid var(--border)" }}>Parameter</th>
              {SATELLITES.map((s) => (
                <th key={s.id} style={{ textAlign: "center", color: s.color, fontSize: 9,
                  padding: "4px 8px", borderBottom: "1px solid var(--border)" }}>{s.id}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fields.map((f) => (
              <tr key={f.key}>
                <td style={{ color: "var(--text-secondary)", padding: "6px 8px",
                  borderBottom: "1px solid var(--border)", textTransform: "capitalize" }}>{f.label}</td>
                {SATELLITES.map((s) => {
                  const tel = allTel.find((t) => t.satellite_id === s.id);
                  if (!tel) return <td key={s.id} style={{ textAlign: "center", padding: "6px 8px" }}>—</td>;
                  const v = tel[f.key];
                  let risk = "LOW", color = "var(--success)";
                  if (f.key === "battery" || f.key === "signal") {
                    if (v < f.crit) { risk = "HIGH"; color = "var(--danger)"; }
                    else if (v < f.warn) { risk = "MED"; color = "var(--warning)"; }
                  } else {
                    if (v > f.crit) { risk = "HIGH"; color = "var(--danger)"; }
                    else if (v > f.warn) { risk = "MED"; color = "var(--warning)"; }
                  }
                  return (
                    <td key={s.id} style={{ textAlign: "center", padding: "6px 8px",
                      borderBottom: "1px solid var(--border)" }}>
                      <span style={{ background: `${color}22`, color,
                        padding: "2px 8px", borderRadius: 3, fontSize: 10, fontWeight: 700 }}>
                        {risk}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Decision engine panel ─────────────────────────────────
function DecisionPanel({ allTel }) {
  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.18em",
        textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 12 }}>
        Autonomous Decision Engine
      </div>
      {SATELLITES.map((sat) => {
        const tel     = allTel.find((t) => t.satellite_id === sat.id);
        const actions = tel ? decisionEngine(tel) : [];
        return (
          <div key={sat.id} style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, color: sat.color, fontFamily: "var(--font-display)",
              letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>{sat.name}</div>
            {actions.map((a, i) => (
              <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start",
                background: `${a.color}0f`, border: `1px solid ${a.color}33`,
                borderRadius: 5, padding: "6px 10px", marginBottom: 4 }}>
                <span style={{ fontSize: 10, fontFamily: "var(--font-mono)", fontWeight: 700,
                  color: a.color, flexShrink: 0 }}>▶ {a.action}</span>
                <span style={{ fontSize: 10, color: "var(--text-secondary)" }}>{a.detail}</span>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

// ── ML Health panel (live from backend) ──────────────────
function MLHealthPanel() {
  const [data,    setData]    = useState({});
  const [loading, setLoading] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const results = {};
    await Promise.all(
      SATELLITES.map(async (s) => {
        try {
          results[s.id] = await fetchAiHealth(s.id);
        } catch {
          results[s.id] = null;
        }
      })
    );
    setData(results);
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.18em",
          textTransform: "uppercase", color: "var(--text-muted)" }}>ML Health Scores</div>
        <button className="btn btn--accent" onClick={fetchAll} disabled={loading}>
          {loading ? <LoadingSpinner size={12} /> : "↻ Refresh"}
        </button>
      </div>

      {SATELLITES.map((sat) => {
        const d = data[sat.id];
        if (!d) return (
          <div key={sat.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)",
            fontSize: 11, color: "var(--text-muted)" }}>{sat.name}: —</div>
        );
        const hColor = d.health_score > 70 ? "var(--success)" : d.health_score > 40 ? "var(--warning)" : "var(--danger)";
        return (
          <div key={sat.id} style={{ borderBottom: "1px solid var(--border)", padding: "10px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <div style={{ fontSize: 12, color: sat.color, fontFamily: "var(--font-display)",
                letterSpacing: "0.08em" }}>{sat.name}</div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 18, fontWeight: 700,
                  color: hColor }}>{d.health_score}</span>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 14, color: hColor }}>{d.health_grade}</span>
              </div>
            </div>
            <StatusBar value={d.health_score} color={hColor} />
            <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap" }}>
              <span style={{ fontSize: 9, fontFamily: "var(--font-mono)",
                background: d.anomaly_risk > 0.5 ? "rgba(239,68,68,0.15)" : "rgba(16,185,129,0.12)",
                color: d.anomaly_risk > 0.5 ? "var(--danger)" : "var(--success)",
                padding: "2px 7px", borderRadius: 3 }}>
                RISK: {(d.anomaly_risk * 100).toFixed(0)}%
              </span>
              <span style={{ fontSize: 9, fontFamily: "var(--font-mono)",
                background: "rgba(0,212,255,0.08)", color: "var(--accent)",
                padding: "2px 7px", borderRadius: 3 }}>
                {d.anomaly_label}
              </span>
            </div>
            {d.recommended_action && (
              <div style={{ fontSize: 10, color: "var(--text-secondary)", marginTop: 5,
                fontFamily: "var(--font-mono)", lineHeight: 1.4 }}>
                → {d.recommended_action}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Mission report panel ──────────────────────────────────
function MissionReportPanel() {
  const [report,  setReport]  = useState(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

  const fetch_ = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetchMissionReport();
      setReport(r);
    } catch {
      setError("Backend unavailable — start the FastAPI server.");
    }
    setLoading(false);
  }, []);

  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.18em",
          textTransform: "uppercase", color: "var(--text-muted)" }}>Fleet Mission Report</div>
        <button className="btn btn--accent" onClick={fetch_} disabled={loading}>
          {loading ? <LoadingSpinner size={12} /> : "Generate Report"}
        </button>
      </div>

      {error && <div style={{ fontSize: 11, color: "var(--danger)", padding: "8px 0" }}>{error}</div>}

      {report && (
        <div>
          <div style={{ marginBottom: 10, display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 9, color: "var(--text-muted)" }}>
              FLEET HEALTH
            </span>
            <span style={{
              fontFamily: "var(--font-mono)", fontSize: 20, fontWeight: 700,
              color: report.fleet_health > 70 ? "var(--success)" : "var(--warning)",
            }}>{report.fleet_health}</span>
          </div>

          {report.satellites?.map((s) => {
            const sat = SATELLITES.find((x) => x.id === s.satellite_id);
            const statusColor = s.status === "NOMINAL" ? "var(--success)" : s.status === "WARNING" ? "var(--warning)" : "var(--danger)";
            return (
              <div key={s.satellite_id} style={{
                borderBottom: "1px solid var(--border)", padding: "8px 0",
                display: "grid", gridTemplateColumns: "130px 50px 60px 1fr", gap: 8, alignItems: "start",
              }}>
                <div style={{ fontSize: 11, color: sat?.color, fontFamily: "var(--font-display)",
                  letterSpacing: "0.06em" }}>{s.satellite_name}</div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: 14, fontWeight: 700,
                  color: statusColor }}>{s.health_score}</div>
                <div>
                  <span style={{ fontSize: 9, background: `${statusColor}22`, color: statusColor,
                    padding: "2px 5px", borderRadius: 3, fontFamily: "var(--font-mono)", fontWeight: 700 }}>
                    {s.status}
                  </span>
                </div>
                <div style={{ fontSize: 10, color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>
                  {s.recommended_action}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!report && !loading && !error && (
        <div style={{ textAlign: "center", fontSize: 11, color: "var(--text-muted)", padding: "16px 0" }}>
          Click "Generate Report" to fetch AI analysis from the backend
        </div>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────
export default function AIPage() {
  const allTel = useAllTelemetry();

  return (
    <div className="animate-slide-up">
      <SectionHeader
        title="AI Analysis"
        subtitle="Machine learning health scoring, anomaly detection and autonomous decisions"
      />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
        <MLHealthPanel />
        <DecisionPanel allTel={allTel} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <RiskMatrix allTel={allTel} />
        <MissionReportPanel />
      </div>
    </div>
  );
}
