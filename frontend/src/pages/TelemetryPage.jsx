// src/pages/TelemetryPage.jsx
// ─────────────────────────────────────────────────────────
// Live Recharts line charts — one per satellite × parameter.
// ─────────────────────────────────────────────────────────

import { useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { useSatHistory, SATELLITES } from "../hooks/useTelemetry";
import { SectionHeader } from "../components/UI";
import { format } from "date-fns";

const PARAMS = [
  { key: "temperature", label: "Temperature (°C)", color: "#ef4444", min: 0,  max: 100, warn: 60, crit: 75 },
  { key: "battery",     label: "Battery (%)",      color: "#10b981", min: 0,  max: 100, warn: 35, crit: 20 },
  { key: "signal",      label: "Signal (%)",        color: "#00d4ff", min: 0,  max: 100, warn: 55, crit: 40 },
  { key: "altitude",    label: "Altitude (km)",     color: "#f59e0b", min: 300, max: 700 },
];

// ── Custom tooltip ────────────────────────────────────────
function CustomTooltip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: "var(--bg-panel)", border: "1px solid var(--border)",
      borderRadius: 6, padding: "6px 10px", fontSize: 11, fontFamily: "var(--font-mono)",
    }}>
      <div style={{ color: "var(--text-muted)", marginBottom: 3 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ color: p.color }}>
          {p.name}: {Number(p.value).toFixed(1)}{unit}
        </div>
      ))}
    </div>
  );
}

// ── Single param chart (all 3 sats on one chart) ──────────
function MultiSatChart({ param }) {
  // Combine histories aligned by index
  const h1 = useSatHistory("SAT-1");
  const h2 = useSatHistory("SAT-2");
  const h3 = useSatHistory("SAT-3");

  const maxLen = Math.max(h1.length, h2.length, h3.length);
  const data = Array.from({ length: maxLen }, (_, i) => ({
    t:     h1[i] ? format(new Date(h1[i].timestamp), "HH:mm:ss") : "",
    SAT1:  h1[i]?.[param.key] ?? null,
    SAT2:  h2[i]?.[param.key] ?? null,
    SAT3:  h3[i]?.[param.key] ?? null,
  }));

  const unit = param.key === "temperature" ? "°C"
             : param.key === "altitude"    ? " km"
             : "%";

  return (
    <div className="card" style={{ padding: 16 }}>
      <div style={{ marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.15em",
          textTransform: "uppercase", color: "var(--text-muted)" }}>{param.label}</div>
        <div style={{ display: "flex", gap: 12 }}>
          {SATELLITES.map((s) => (
            <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 9,
              color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
              <div style={{ width: 12, height: 2, background: s.color, borderRadius: 1 }} />
              {s.name}
            </div>
          ))}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={data} margin={{ top: 4, right: 4, bottom: 4, left: 0 }}>
          <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" strokeOpacity={0.5} />
          <XAxis dataKey="t" tick={{ fontSize: 9, fill: "var(--text-muted)", fontFamily: "var(--font-mono)" }}
            interval="preserveStartEnd" tickLine={false} axisLine={false} />
          <YAxis domain={[param.min, param.max]}
            tick={{ fontSize: 9, fill: "var(--text-muted)", fontFamily: "var(--font-mono)" }}
            tickLine={false} axisLine={false} width={36} />
          <Tooltip content={<CustomTooltip unit={unit} />} />
          {param.warn && (
            <ReferenceLine y={param.warn} stroke="var(--warning)" strokeDasharray="3 3" strokeOpacity={0.6} />
          )}
          {param.crit && (
            <ReferenceLine y={param.crit} stroke="var(--danger)" strokeDasharray="3 3" strokeOpacity={0.6} />
          )}
          <Line type="monotone" dataKey="SAT1" stroke={SATELLITES[0].color} dot={false}
            strokeWidth={1.5} connectNulls />
          <Line type="monotone" dataKey="SAT2" stroke={SATELLITES[1].color} dot={false}
            strokeWidth={1.5} connectNulls />
          <Line type="monotone" dataKey="SAT3" stroke={SATELLITES[2].color} dot={false}
            strokeWidth={1.5} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Per-satellite detailed view ───────────────────────────
function SatDetailCharts({ satId }) {
  const sat  = SATELLITES.find((s) => s.id === satId);
  const hist = useSatHistory(satId);
  const data = hist.map((r) => ({
    t:           format(new Date(r.timestamp), "HH:mm:ss"),
    temperature: r.temperature,
    battery:     r.battery,
    signal:      r.signal,
    altitude:    r.altitude,
  }));

  return (
    <div>
      <div style={{ fontFamily: "var(--font-display)", fontSize: 11, color: sat.color,
        letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: 12 }}>
        {sat.name} — Detail View
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {PARAMS.map((p) => (
          <div key={p.key} className="card" style={{ padding: 12 }}>
            <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)",
              textTransform: "uppercase", marginBottom: 8 }}>{p.label}</div>
            <ResponsiveContainer width="100%" height={100}>
              <LineChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 0 }}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" strokeOpacity={0.4} />
                <XAxis dataKey="t" hide />
                <YAxis domain={[p.min, p.max]} tick={{ fontSize: 8, fill: "var(--text-muted)", fontFamily: "var(--font-mono)" }}
                  tickLine={false} axisLine={false} width={32} />
                <Tooltip content={<CustomTooltip />} />
                {p.warn && <ReferenceLine y={p.warn} stroke="var(--warning)" strokeDasharray="2 3" strokeOpacity={0.5} />}
                {p.crit && <ReferenceLine y={p.crit} stroke="var(--danger)"  strokeDasharray="2 3" strokeOpacity={0.5} />}
                <Line type="monotone" dataKey={p.key} stroke={p.color} dot={false} strokeWidth={1.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────
export default function TelemetryPage() {
  const [view, setView]     = useState("fleet");   // "fleet" | sat id
  const [selSat, setSelSat] = useState("SAT-1");

  return (
    <div className="animate-slide-up">
      <SectionHeader
        title="Telemetry Charts"
        subtitle="Rolling 80-point history per satellite"
        action={
          <div style={{ display: "flex", gap: 6 }}>
            <button className={`btn ${view === "fleet" ? "btn--accent" : ""}`} onClick={() => setView("fleet")}>
              Fleet View
            </button>
            {SATELLITES.map((s) => (
              <button key={s.id}
                className={`btn ${view === s.id ? "btn--accent" : ""}`}
                onClick={() => { setView("detail"); setSelSat(s.id); }}
                style={{ borderColor: view === s.id ? s.color : undefined, color: view === s.id ? s.color : undefined }}>
                {s.id}
              </button>
            ))}
          </div>
        }
      />

      {view === "fleet" ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          {PARAMS.map((p) => <MultiSatChart key={p.key} param={p} />)}
        </div>
      ) : (
        <SatDetailCharts satId={selSat} />
      )}
    </div>
  );
}
