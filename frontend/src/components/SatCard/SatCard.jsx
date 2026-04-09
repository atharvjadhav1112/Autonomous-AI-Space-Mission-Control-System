// src/components/SatCard/SatCard.jsx
// ─────────────────────────────────────────────────────────
// Live satellite status card — reads from Zustand store
// via hooks, re-renders only when its satellite changes.
// ─────────────────────────────────────────────────────────

import { useSatTelemetry, useSatHistory, useHealthScore, useSatAlerts } from "../../hooks/useTelemetry";
import { Gauge, SparkLine, StatusBar, MetricTile, AlertBadge } from "../UI";
import styles from "./SatCard.module.css";

function tempColor(t) {
  if (t > 75) return "var(--danger)";
  if (t > 60) return "var(--warning)";
  return "var(--accent-3)";
}
function battColor(b) {
  if (b < 20) return "var(--danger)";
  if (b < 40) return "var(--warning)";
  return "var(--success)";
}
function sigColor(s) {
  if (s < 40) return "var(--danger)";
  if (s < 60) return "var(--warning)";
  return "var(--accent)";
}

export default function SatCard({ sat }) {
  const tel     = useSatTelemetry(sat.id);
  const history = useSatHistory(sat.id);
  const health  = useHealthScore(sat.id);
  const alerts  = useSatAlerts(sat.id);

  const hasCrit = alerts.some((a) => a.severity === "critical");
  const hasWarn = alerts.some((a) => a.severity === "warning");

  const hColor  = health > 70 ? "var(--success)" : health > 40 ? "var(--warning)" : "var(--danger)";

  if (!tel) {
    return (
      <div className={`card ${styles.card}`}>
        <div className={styles.accentBar} style={{ background: sat.color }} />
        <div className={styles.offlineMsg}>
          <div className={styles.satName}>{sat.name}</div>
          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>Awaiting telemetry…</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`card ${styles.card} ${hasCrit ? "card--alert-danger" : hasWarn ? "card--alert-warning" : ""}`}
      style={{ animationDelay: "0.05s" }}>

      {/* Top accent bar */}
      <div className={styles.accentBar} style={{ background: sat.color }} />

      {/* Header */}
      <div className={styles.header}>
        <div>
          <div className={styles.satName} style={{ color: sat.color }}>{sat.name}</div>
          <div className={styles.satId}>{sat.id}</div>
        </div>
        <div className={styles.healthBadge}>
          <span className={styles.healthValue} style={{ color: hColor }}>{health}</span>
          <span className={styles.healthLabel}>HEALTH</span>
        </div>
      </div>

      {/* Gauges */}
      <div className={styles.gauges}>
        <Gauge value={tel.temperature} max={100} color={tempColor(tel.temperature)} label="TEMP"   unit="°" />
        <Gauge value={tel.battery}     max={100} color={battColor(tel.battery)}     label="BATT"   unit="%" />
        <Gauge value={tel.signal}      max={100} color={sigColor(tel.signal)}       label="SIGNAL" unit="%" />
      </div>

      {/* Metrics */}
      <div className={styles.metrics}>
        <MetricTile label="Altitude"  value={tel.altitude}  unit="km"   color="var(--text-primary)" />
        <MetricTile label="Velocity"  value={tel.velocity}  unit="km/s" color="var(--text-primary)" />
      </div>

      {/* Health bar */}
      <div className={styles.healthBar}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
          <span style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>HEALTH SCORE</span>
          <span style={{ fontSize: 9, color: hColor, fontFamily: "var(--font-mono)" }}>{health}/100</span>
        </div>
        <StatusBar value={health} color={hColor} />
      </div>

      {/* Sparkline (temperature trend) */}
      <div className={styles.spark}>
        <div style={{ fontSize: 9, color: "var(--text-muted)", marginBottom: 3, fontFamily: "var(--font-mono)" }}>
          TEMP TREND
        </div>
        <SparkLine data={history.map((t) => t.temperature)} color={sat.color} min={0} max={100} height={36} />
      </div>

      {/* Active alerts */}
      {alerts.slice(-2).map((a, i) => (
        <div key={i} style={{ marginTop: 4 }}>
          <AlertBadge severity={a.severity} message={a.message} />
        </div>
      ))}
    </div>
  );
}
