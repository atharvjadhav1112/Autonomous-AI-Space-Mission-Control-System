// src/components/UI/index.jsx
// ─────────────────────────────────────────────────────────
// Reusable primitive UI components for the dashboard.
// ─────────────────────────────────────────────────────────

// ── Clamp helper ─────────────────────────────────────────
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ─────────────────────────────────────────────────────────
// SparkLine — tiny SVG trend line
// ─────────────────────────────────────────────────────────
export function SparkLine({ data = [], color = "#00d4ff", min = 0, max = 100, height = 40 }) {
  if (data.length < 2) return <div style={{ height }} />;
  const W = 200;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * W;
    const y = height - clamp((v - min) / (max - min), 0, 1) * height;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" style={{ display: "block" }}>
      <defs>
        <linearGradient id={`sg-${color.replace("#","")}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline
        points={`0,${height} ${pts} ${W},${height}`}
        fill={`url(#sg-${color.replace("#","")})`}
        stroke="none"
      />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ─────────────────────────────────────────────────────────
// Gauge — half-circle SVG gauge
// ─────────────────────────────────────────────────────────
export function Gauge({ value = 0, max = 100, color, label, unit = "" }) {
  const pct = clamp(value / max, 0, 1);
  const r = 32, cx = 50, cy = 46;
  const startA = -Math.PI;
  const endA   = startA + pct * Math.PI;
  const x1 = cx + r * Math.cos(startA), y1 = cy + r * Math.sin(startA);
  const x2 = cx + r * Math.cos(endA),   y2 = cy + r * Math.sin(endA);
  const arc = pct > 0.5 ? 1 : 0;

  return (
    <div style={{ textAlign: "center", userSelect: "none" }}>
      <svg viewBox="0 0 100 58" style={{ width: 72, display: "block", margin: "0 auto" }}>
        {/* Track */}
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none" stroke="var(--border)" strokeWidth="5" strokeLinecap="round" />
        {/* Fill */}
        {pct > 0 && (
          <path d={`M ${x1} ${y1} A ${r} ${r} 0 ${arc} 1 ${x2} ${y2}`}
            fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" />
        )}
        {/* Value */}
        <text x={cx} y={cy - 2} textAnchor="middle" fontSize="11" fontWeight="700"
          fill={color} fontFamily="var(--font-mono)">
          {typeof value === "number" ? value.toFixed(1) : value}{unit}
        </text>
        <text x={cx} y={cx + 6} textAnchor="middle" fontSize="7" fill="var(--text-muted)" fontFamily="var(--font-mono)">
          {label}
        </text>
      </svg>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// StatusBar
// ─────────────────────────────────────────────────────────
export function StatusBar({ value = 0, max = 100, color = "var(--accent)" }) {
  const pct = clamp((value / max) * 100, 0, 100);
  return (
    <div className="status-bar-track">
      <div className="status-bar-fill" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// MetricTile — labelled value card
// ─────────────────────────────────────────────────────────
export function MetricTile({ label, value, unit = "", color = "var(--text-primary)" }) {
  return (
    <div style={{
      background: "var(--bg-raised)",
      borderRadius: 6,
      padding: "7px 10px",
      border: "1px solid var(--border)",
    }}>
      <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)",
        textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 3 }}>{label}</div>
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 700, color }}>
        {typeof value === "number" ? value.toFixed(value < 10 ? 2 : 1) : value}
        {unit && <span style={{ fontSize: 10, color: "var(--text-muted)", marginLeft: 2 }}>{unit}</span>}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// AlertBadge
// ─────────────────────────────────────────────────────────
export function AlertBadge({ severity, message }) {
  const colors = {
    critical: { bg: "rgba(239,68,68,0.12)",   text: "var(--danger)",  icon: "✕" },
    warning:  { bg: "rgba(245,158,11,0.12)",  text: "var(--warning)", icon: "⚠" },
    info:     { bg: "rgba(59,130,246,0.12)",  text: "var(--info)",    icon: "ℹ" },
  };
  const c = colors[severity] || colors.info;
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 6,
      background: c.bg, color: c.text,
      borderRadius: 4, padding: "4px 8px",
      fontSize: 10, fontFamily: "var(--font-mono)",
    }}>
      <span>{c.icon}</span>
      <span>{message}</span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────
// LoadingSpinner
// ─────────────────────────────────────────────────────────
export function LoadingSpinner({ size = 20, color = "var(--accent)" }) {
  return (
    <div style={{
      width: size, height: size,
      border: `2px solid var(--border)`,
      borderTop: `2px solid ${color}`,
      borderRadius: "50%",
      animation: "spin 0.8s linear infinite",
      display: "inline-block",
    }} />
  );
}

// ─────────────────────────────────────────────────────────
// SectionHeader
// ─────────────────────────────────────────────────────────
export function SectionHeader({ title, subtitle, action }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 14 }}>
      <div>
        <h2 style={{
          fontFamily: "var(--font-display)",
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: "0.2em",
          textTransform: "uppercase",
          color: "var(--text-muted)",
        }}>{title}</h2>
        {subtitle && <p style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
