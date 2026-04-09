// src/pages/DashboardPage.jsx
// ─────────────────────────────────────────────────────────
// Main mission control dashboard.
// ─────────────────────────────────────────────────────────

import { useAllAlerts, useFleetHealth, SATELLITES } from "../hooks/useTelemetry";
import { useShallow } from "zustand/react/shallow";
import { useMissionStore } from "../store/missionStore";
import SatCard from "../components/SatCard/SatCard";
import { SectionHeader, AlertBadge, StatusBar, SparkLine } from "../components/UI";
import { formatDistanceToNow } from "date-fns";

// ── Fleet overview bar ────────────────────────────────────
function FleetOverview() {
  const fleetHealth = useFleetHealth();
  const allTel = useMissionStore(useShallow((s) => Object.values(s.telemetry)));
  const alerts = useAllAlerts();
  const critCount = alerts.filter((a) => a.severity === "critical").length;
  const warnCount = alerts.filter((a) => a.severity === "warning").length;

  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "repeat(4, 1fr)",
      gap: 10,
      marginBottom: 16,
    }}>
      {[
        { label: "Fleet Health",    value: `${fleetHealth || "—"}%`, color: fleetHealth > 70 ? "var(--success)" : "var(--warning)" },
        { label: "Satellites",      value: `${allTel.length} / ${SATELLITES.length}`, color: "var(--accent)" },
        { label: "Critical Alerts", value: critCount, color: critCount > 0 ? "var(--danger)" : "var(--success)" },
        { label: "Warnings",        value: warnCount, color: warnCount > 0 ? "var(--warning)" : "var(--success)" },
      ].map((s) => (
        <div key={s.label} style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: 8,
          padding: "12px 16px",
        }}>
          <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)",
            textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>{s.label}</div>
          <div style={{ fontFamily: "var(--font-mono)", fontSize: 22, fontWeight: 700, color: s.color,
            lineHeight: 1 }}>{s.value}</div>
        </div>
      ))}
    </div>
  );
}

// ── Alert log panel ───────────────────────────────────────
function AlertLogPanel() {
  const alerts = useAllAlerts();
  const clearAlerts = useMissionStore((s) => s.clearAlerts);

  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.18em",
          textTransform: "uppercase", color: "var(--text-muted)" }}>Alert Log</div>
        <button className="btn" onClick={clearAlerts} style={{ fontSize: 10 }}>Clear</button>
      </div>

      <div style={{ maxHeight: 240, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
        {alerts.length === 0 && (
          <div style={{ textAlign: "center", fontSize: 11, color: "var(--text-muted)", padding: "16px 0" }}>
            ✓ All systems nominal
          </div>
        )}
        {[...alerts].reverse().slice(0, 30).map((a, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <AlertBadge severity={a.severity} message={a.message} />
            <span style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)", flexShrink: 0 }}>
              {a.timestamp ? formatDistanceToNow(new Date(a.timestamp), { addSuffix: true }) : ""}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Fleet health bars ─────────────────────────────────────
function FleetHealthBars() {
  const telemetry = useMissionStore((s) => s.telemetry);
  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.18em",
        textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 12 }}>Fleet Health</div>
      {SATELLITES.map((sat) => {
        const tel = telemetry[sat.id];
        if (!tel) return null;
        const tScore = tel.temperature < 60 ? 100 : tel.temperature < 80 ? 60 : 20;
        const bScore = tel.battery > 50 ? 100 : tel.battery > 20 ? 60 : 15;
        const sScore = tel.signal > 70 ? 100 : tel.signal > 40 ? 60 : 20;
        const h = Math.round(tScore * 0.35 + bScore * 0.35 + sScore * 0.30);
        const hColor = h > 70 ? "var(--success)" : h > 40 ? "var(--warning)" : "var(--danger)";
        return (
          <div key={sat.id} style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <div style={{ width: 7, height: 7, borderRadius: "50%", background: sat.color }} />
                <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>{sat.name}</span>
              </div>
              <span style={{ fontSize: 11, fontFamily: "var(--font-mono)", color: hColor }}>{h}</span>
            </div>
            <StatusBar value={h} color={hColor} />
          </div>
        );
      })}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────
export default function DashboardPage() {
  return (
    <div className="animate-slide-up">
      <SectionHeader
        title="Mission Dashboard"
        subtitle="Live satellite telemetry — updates every second via WebSocket"
      />

      <FleetOverview />

      {/* Satellite cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 14 }}>
        {SATELLITES.map((sat) => (
          <SatCard key={sat.id} sat={sat} />
        ))}
      </div>

      {/* Bottom row */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <AlertLogPanel />
        <FleetHealthBars />
      </div>
    </div>
  );
}
