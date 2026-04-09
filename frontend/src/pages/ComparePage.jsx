// src/pages/ComparePage.jsx
// ─────────────────────────────────────────────────────────
// Multi-Satellite Comparison Dashboard.
// Side-by-side parameter comparison, radar chart,
// delta analysis, historical correlation matrix.
// ─────────────────────────────────────────────────────────

import { useState } from "react";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  ResponsiveContainer, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  LineChart, Line, Legend,
} from "recharts";
import { useMissionStore } from "../store/missionStore";
import { SATELLITES, useSatHistory } from "../hooks/useTelemetry";
import { SectionHeader, StatusBar } from "../components/UI";

// ── Helpers ───────────────────────────────────────────────
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function healthScore(t) {
  if (!t) return 0;
  const ts = t.temperature < 60 ? 100 : t.temperature < 80 ? 60 : 20;
  const bs = t.battery > 50 ? 100 : t.battery > 20 ? 60 : 15;
  const ss = t.signal > 70 ? 100 : t.signal > 40 ? 60 : 20;
  return Math.round(ts * 0.35 + bs * 0.35 + ss * 0.30);
}

// ── Custom radar tooltip ──────────────────────────────────
function RadarTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "var(--bg-panel)", border: "1px solid var(--border)",
      borderRadius: 6, padding: "6px 10px", fontSize: 11, fontFamily: "var(--font-mono)" }}>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ color: p.color }}>
          {p.name}: {Number(p.value).toFixed(1)}
        </div>
      ))}
    </div>
  );
}

// ── Radar comparison chart ────────────────────────────────
function RadarComparison({ telemetry }) {
  const axes = [
    { param: "temperature", label: "Temp",    fn: (v) => clamp(100 - v, 0, 100) },
    { param: "battery",     label: "Battery", fn: (v) => v },
    { param: "signal",      label: "Signal",  fn: (v) => v },
    { param: "altitude",    label: "Altitude", fn: (v) => clamp(((v - 350) / 350) * 100, 0, 100) },
    { param: "velocity",    label: "Velocity", fn: (v) => clamp(((v - 7.0) / 1.5) * 100, 0, 100) },
  ];

  const data = axes.map(({ param, label, fn }) => {
    const row = { subject: label };
    SATELLITES.forEach((sat) => {
      const tel = telemetry[sat.id];
      row[sat.id] = tel ? Math.round(fn(tel[param])) : 0;
    });
    return row;
  });

  return (
    <div className="card" style={{ padding: 16 }}>
      <div style={{ fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.18em",
        textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 10 }}>
        Parameter Radar
      </div>
      <ResponsiveContainer width="100%" height={260}>
        <RadarChart data={data} margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
          <PolarGrid stroke="var(--border)" />
          <PolarAngleAxis dataKey="subject"
            tick={{ fontSize: 10, fill: "var(--text-muted)", fontFamily: "var(--font-mono)" }} />
          <Tooltip content={<RadarTooltip />} />
          {SATELLITES.map((sat) => (
            <Radar key={sat.id} name={sat.name} dataKey={sat.id}
              stroke={sat.color} fill={sat.color} fillOpacity={0.12} strokeWidth={1.5} />
          ))}
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Bar comparison for a single parameter ─────────────────
function ParamBarChart({ telemetry, param, label, unit, warnLine, critLine }) {
  const data = SATELLITES.map((sat) => ({
    name: sat.id,
    value: telemetry[sat.id]?.[param] ?? 0,
    fill: sat.color,
  }));

  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)",
        textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>{label}</div>
      <ResponsiveContainer width="100%" height={90}>
        <BarChart data={data} barSize={28} margin={{ top: 4, right: 4, bottom: 4, left: 0 }}>
          <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" strokeOpacity={0.4} vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 9, fill: "var(--text-muted)", fontFamily: "var(--font-mono)" }}
            axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 9, fill: "var(--text-muted)", fontFamily: "var(--font-mono)" }}
            axisLine={false} tickLine={false} width={28} />
          <Tooltip
            formatter={(v) => [`${Number(v).toFixed(1)}${unit}`, label]}
            contentStyle={{ background: "var(--bg-panel)", border: "1px solid var(--border)",
              borderRadius: 6, fontSize: 11, fontFamily: "var(--font-mono)" }}
          />
          <Bar dataKey="value" radius={[3, 3, 0, 0]}>
            {data.map((entry, i) => (
              <rect key={i} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Delta table ───────────────────────────────────────────
function DeltaTable({ telemetry }) {
  const params = [
    { key: "temperature", label: "Temperature", unit: "°C", better: "lower" },
    { key: "battery",     label: "Battery",     unit: "%",  better: "higher" },
    { key: "signal",      label: "Signal",      unit: "%",  better: "higher" },
    { key: "altitude",    label: "Altitude",    unit: " km", better: "neutral" },
    { key: "velocity",    label: "Velocity",    unit: " km/s", better: "neutral" },
  ];

  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.18em",
        textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 10 }}>
        Delta Analysis
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11, fontFamily: "var(--font-mono)" }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", color: "var(--text-muted)", fontSize: 9,
              padding: "4px 6px", borderBottom: "1px solid var(--border)" }}>Parameter</th>
            {SATELLITES.map((s) => (
              <th key={s.id} style={{ textAlign: "center", color: s.color, fontSize: 9,
                padding: "4px 6px", borderBottom: "1px solid var(--border)" }}>{s.id}</th>
            ))}
            <th style={{ textAlign: "center", color: "var(--text-muted)", fontSize: 9,
              padding: "4px 6px", borderBottom: "1px solid var(--border)" }}>Δ Max–Min</th>
          </tr>
        </thead>
        <tbody>
          {params.map((p) => {
            const vals = SATELLITES.map((s) => telemetry[s.id]?.[p.key] ?? 0);
            const max  = Math.max(...vals);
            const min  = Math.min(...vals);
            const delta = max - min;
            return (
              <tr key={p.key}>
                <td style={{ color: "var(--text-secondary)", padding: "6px 6px",
                  borderBottom: "1px solid var(--border)" }}>{p.label}</td>
                {vals.map((v, i) => {
                  const isBest  = p.better === "higher" ? v === max : p.better === "lower" ? v === min : false;
                  const isWorst = p.better === "higher" ? v === min : p.better === "lower" ? v === max : false;
                  return (
                    <td key={i} style={{ textAlign: "center", padding: "6px 6px",
                      borderBottom: "1px solid var(--border)",
                      color: isBest ? "var(--success)" : isWorst ? "var(--danger)" : "var(--text-primary)" }}>
                      {v.toFixed(1)}{p.unit}
                    </td>
                  );
                })}
                <td style={{ textAlign: "center", padding: "6px 6px",
                  borderBottom: "1px solid var(--border)",
                  color: delta > 20 ? "var(--warning)" : "var(--text-muted)" }}>
                  {delta.toFixed(1)}{p.unit}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Overlay history chart ─────────────────────────────────
function OverlayChart({ param, label, color1, color2 }) {
  const h1 = useSatHistory("SAT-1");
  const h2 = useSatHistory("SAT-2");
  const h3 = useSatHistory("SAT-3");
  const maxLen = Math.max(h1.length, h2.length, h3.length);
  const data = Array.from({ length: maxLen }, (_, i) => ({
    i,
    SAT1: h1[i]?.[param] ?? null,
    SAT2: h2[i]?.[param] ?? null,
    SAT3: h3[i]?.[param] ?? null,
  }));

  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)",
        textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>{label} — All Satellites</div>
      <ResponsiveContainer width="100%" height={100}>
        <LineChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 0 }}>
          <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" strokeOpacity={0.4} />
          <YAxis tick={{ fontSize: 8, fill: "var(--text-muted)", fontFamily: "var(--font-mono)" }}
            axisLine={false} tickLine={false} width={28} />
          <Tooltip
            contentStyle={{ background: "var(--bg-panel)", border: "1px solid var(--border)",
              borderRadius: 6, fontSize: 10, fontFamily: "var(--font-mono)" }}
            formatter={(v) => [Number(v).toFixed(1), ""]}
          />
          {SATELLITES.map((s, idx) => (
            <Line key={s.id} type="monotone" dataKey={`SAT${idx + 1}`}
              stroke={s.color} dot={false} strokeWidth={1.5} connectNulls />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Health score comparison ───────────────────────────────
function HealthComparison({ telemetry }) {
  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.18em",
        textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 12 }}>
        Fleet Health Comparison
      </div>
      {SATELLITES.map((sat) => {
        const tel = telemetry[sat.id];
        const h   = healthScore(tel);
        const hc  = h > 70 ? "var(--success)" : h > 40 ? "var(--warning)" : "var(--danger)";
        const sub = [
          { l: "Temp",   v: tel?.temperature.toFixed(1) + "°",  c: tel?.temperature > 70 ? "var(--danger)" : "var(--text-primary)" },
          { l: "Batt",   v: tel?.battery.toFixed(0) + "%",       c: tel?.battery < 30 ? "var(--warning)" : "var(--text-primary)" },
          { l: "Signal", v: tel?.signal.toFixed(0) + "%",        c: tel?.signal < 50 ? "var(--danger)" : "var(--text-primary)" },
        ];
        return (
          <div key={sat.id} style={{ marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: sat.color }} />
                <span style={{ fontSize: 12, color: sat.color, fontFamily: "var(--font-display)",
                  letterSpacing: "0.06em" }}>{sat.name}</span>
              </div>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 16, fontWeight: 700, color: hc }}>{h}</span>
            </div>
            <StatusBar value={h} color={hc} />
            <div style={{ display: "flex", gap: 12, marginTop: 5 }}>
              {sub.map((s) => (
                <div key={s.l} style={{ fontSize: 9, fontFamily: "var(--font-mono)" }}>
                  <span style={{ color: "var(--text-muted)" }}>{s.l} </span>
                  <span style={{ color: s.c }}>{s.v}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────
export default function ComparePage() {
  const telemetry = useMissionStore((s) => s.telemetry);
  const [overlayParam, setOverlayParam] = useState("temperature");

  const overlayOpts = [
    { key: "temperature", label: "Temperature" },
    { key: "battery",     label: "Battery" },
    { key: "signal",      label: "Signal" },
    { key: "altitude",    label: "Altitude" },
  ];

  return (
    <div className="animate-slide-up">
      <SectionHeader
        title="Multi-Satellite Comparison"
        subtitle="Side-by-side analysis across all satellites"
      />

      {/* Top row: Radar + Health */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
        <RadarComparison telemetry={telemetry} />
        <HealthComparison telemetry={telemetry} />
      </div>

      {/* Bar charts row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 12 }}>
        <ParamBarChart telemetry={telemetry} param="temperature" label="Temperature" unit="°C" />
        <ParamBarChart telemetry={telemetry} param="battery"     label="Battery"     unit="%" />
        <ParamBarChart telemetry={telemetry} param="signal"      label="Signal"      unit="%" />
        <ParamBarChart telemetry={telemetry} param="altitude"    label="Altitude"    unit=" km" />
      </div>

      {/* Delta table */}
      <div style={{ marginBottom: 12 }}>
        <DeltaTable telemetry={telemetry} />
      </div>

      {/* Overlay chart with param selector */}
      <div className="card" style={{ padding: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={{ fontFamily: "var(--font-display)", fontSize: 10, letterSpacing: "0.18em",
            textTransform: "uppercase", color: "var(--text-muted)" }}>Historical Overlay</div>
          <div style={{ display: "flex", gap: 6 }}>
            {overlayOpts.map((o) => (
              <button key={o.key}
                className={`btn ${overlayParam === o.key ? "btn--accent" : ""}`}
                onClick={() => setOverlayParam(o.key)} style={{ fontSize: 10 }}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <OverlayChart
          param={overlayParam}
          label={overlayOpts.find((o) => o.key === overlayParam)?.label}
        />
        {/* Satellite legend */}
        <div style={{ display: "flex", gap: 16, justifyContent: "center", marginTop: 8 }}>
          {SATELLITES.map((s) => (
            <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 5,
              fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
              <div style={{ width: 14, height: 2, background: s.color, borderRadius: 1 }} />
              {s.name}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
