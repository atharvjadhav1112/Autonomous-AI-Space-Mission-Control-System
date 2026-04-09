// src/pages/AlertsPage.jsx
// ─────────────────────────────────────────────────────────

import { useAllAlerts, SATELLITES } from "../hooks/useTelemetry";
import { useMissionStore } from "../store/missionStore";
import { SectionHeader } from "../components/UI";
import { format } from "date-fns";

const SEV_ORDER = { critical: 0, warning: 1, info: 2 };
const SEV_STYLES = {
  critical: { bg: "rgba(239,68,68,0.08)",  border: "rgba(239,68,68,0.3)",  color: "var(--danger)",  label: "CRITICAL" },
  warning:  { bg: "rgba(245,158,11,0.08)", border: "rgba(245,158,11,0.3)", color: "var(--warning)", label: "WARNING"  },
  info:     { bg: "rgba(59,130,246,0.08)", border: "rgba(59,130,246,0.3)", color: "var(--info)",    label: "INFO"     },
};

export default function AlertsPage() {
  const alerts = useAllAlerts();
  const clear  = useMissionStore((s) => s.clearAlerts);

  const sorted = [...alerts].sort((a, b) =>
    (SEV_ORDER[a.severity] ?? 9) - (SEV_ORDER[b.severity] ?? 9) ||
    new Date(b.timestamp) - new Date(a.timestamp)
  );

  const counts = { critical: 0, warning: 0, info: 0 };
  alerts.forEach((a) => { if (counts[a.severity] !== undefined) counts[a.severity]++; });

  return (
    <div className="animate-slide-up">
      <SectionHeader
        title="Alert Log"
        subtitle={`${alerts.length} total alerts`}
        action={<button className="btn btn--danger" onClick={clear}>Clear All</button>}
      />

      {/* Summary */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 16 }}>
        {Object.entries(counts).map(([sev, cnt]) => {
          const s = SEV_STYLES[sev];
          return (
            <div key={sev} style={{ background: s.bg, border: `1px solid ${s.border}`,
              borderRadius: 8, padding: "12px 16px" }}>
              <div style={{ fontSize: 9, color: s.color, fontFamily: "var(--font-mono)",
                letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 4 }}>{s.label}</div>
              <div style={{ fontFamily: "var(--font-mono)", fontSize: 26, fontWeight: 700, color: s.color, lineHeight: 1 }}>
                {cnt}
              </div>
            </div>
          );
        })}
      </div>

      {/* Alert table */}
      <div className="card" style={{ overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "90px 80px 1fr 90px",
          padding: "8px 14px", borderBottom: "1px solid var(--border)",
          fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)",
          textTransform: "uppercase", letterSpacing: "0.1em" }}>
          <div>Severity</div>
          <div>Satellite</div>
          <div>Message</div>
          <div>Time</div>
        </div>

        {sorted.length === 0 && (
          <div style={{ padding: "24px", textAlign: "center", fontSize: 12, color: "var(--text-muted)" }}>
            ✓ No active alerts — all systems nominal
          </div>
        )}

        <div style={{ maxHeight: "calc(100vh - 340px)", overflowY: "auto" }}>
          {sorted.slice(0, 100).map((a, i) => {
            const s = SEV_STYLES[a.severity] || SEV_STYLES.info;
            const sat = SATELLITES.find((x) => x.id === a.satellite_id);
            return (
              <div key={i} style={{
                display: "grid", gridTemplateColumns: "90px 80px 1fr 90px",
                padding: "8px 14px",
                borderBottom: "1px solid var(--border)",
                background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.01)",
                animation: "slide-in-right 0.2s var(--ease) both",
                animationDelay: `${i * 0.02}s`,
              }}>
                <div>
                  <span style={{ background: s.bg, color: s.color, fontSize: 9,
                    fontFamily: "var(--font-mono)", fontWeight: 700,
                    padding: "2px 6px", borderRadius: 3, textTransform: "uppercase" }}>
                    {s.label}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: sat?.color || "var(--text-secondary)",
                  fontFamily: "var(--font-mono)", alignSelf: "center" }}>{a.satellite_id}</div>
                <div style={{ fontSize: 11, color: "var(--text-primary)", alignSelf: "center" }}>{a.message}</div>
                <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)", alignSelf: "center" }}>
                  {a.timestamp ? format(new Date(a.timestamp), "HH:mm:ss") : "—"}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
