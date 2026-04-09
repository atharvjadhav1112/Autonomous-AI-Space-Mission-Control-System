// src/pages/MissionLogPage.jsx
// ─────────────────────────────────────────────────────────
// Persistent mission event log — records every alert,
// anomaly injection, WS reconnect, and AI analysis event
// into a scrollable timeline with filtering.
// ─────────────────────────────────────────────────────────

import { useState, useEffect, useRef } from "react";
import { useMissionStore } from "../store/missionStore";
import { SATELLITES } from "../hooks/useTelemetry";
import { SectionHeader } from "../components/UI";
import { format } from "date-fns";

// ── Event types ───────────────────────────────────────────
const EVENT_STYLES = {
  critical:   { color: "var(--danger)",  bg: "rgba(239,68,68,0.08)",  icon: "✕", label: "CRITICAL" },
  warning:    { color: "var(--warning)", bg: "rgba(245,158,11,0.08)", icon: "⚠", label: "WARNING"  },
  info:       { color: "var(--info)",    bg: "rgba(59,130,246,0.08)", icon: "ℹ", label: "INFO"     },
  nominal:    { color: "var(--success)", bg: "rgba(16,185,129,0.08)", icon: "✓", label: "NOMINAL"  },
  system:     { color: "var(--accent)",  bg: "rgba(0,212,255,0.06)",  icon: "⬡", label: "SYSTEM"   },
};

// ── Timeline event row ────────────────────────────────────
function EventRow({ event, index }) {
  const style = EVENT_STYLES[event.type] || EVENT_STYLES.info;
  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "80px 70px 80px 1fr",
      gap: 10,
      padding: "7px 14px",
      borderBottom: "1px solid var(--border)",
      background: index % 2 === 0 ? "transparent" : "rgba(255,255,255,0.01)",
      animation: "slide-in-right 0.15s var(--ease) both",
      animationDelay: `${Math.min(index * 0.015, 0.3)}s`,
      alignItems: "center",
    }}>
      {/* Time */}
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--text-muted)" }}>
        {event.timestamp ? format(new Date(event.timestamp), "HH:mm:ss") : "—"}
      </div>

      {/* Type badge */}
      <div>
        <span style={{
          fontSize: 9, fontFamily: "var(--font-mono)", fontWeight: 700,
          background: style.bg, color: style.color,
          padding: "2px 6px", borderRadius: 3,
          display: "inline-flex", alignItems: "center", gap: 3,
        }}>
          {style.icon} {style.label}
        </span>
      </div>

      {/* Satellite */}
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 10 }}>
        {event.satellite_id ? (
          <span style={{ color: SATELLITES.find((s) => s.id === event.satellite_id)?.color || "var(--text-muted)" }}>
            {event.satellite_id}
          </span>
        ) : (
          <span style={{ color: "var(--text-muted)" }}>SYSTEM</span>
        )}
      </div>

      {/* Message */}
      <div style={{ fontSize: 11, color: "var(--text-primary)" }}>
        {event.message}
        {event.value !== undefined && (
          <span style={{ marginLeft: 6, fontSize: 10, color: style.color, fontFamily: "var(--font-mono)" }}>
            [{event.parameter}: {Number(event.value).toFixed(1)}]
          </span>
        )}
      </div>
    </div>
  );
}

// ── Filter bar ────────────────────────────────────────────
function FilterBar({ filter, setFilter, satFilter, setSatFilter, search, setSearch }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
      {/* Severity filter */}
      {["all", "critical", "warning", "info", "system"].map((f) => (
        <button key={f}
          className={`btn ${filter === f ? "btn--accent" : ""}`}
          onClick={() => setFilter(f)}
          style={{ fontSize: 10, textTransform: "capitalize" }}>
          {f}
        </button>
      ))}

      <div style={{ width: 1, height: 18, background: "var(--border)" }} />

      {/* Satellite filter */}
      <select
        value={satFilter}
        onChange={(e) => setSatFilter(e.target.value)}
        style={{
          background: "var(--bg-raised)", border: "1px solid var(--border)",
          borderRadius: 5, padding: "5px 8px",
          color: "var(--text-primary)", fontFamily: "var(--font-mono)",
          fontSize: 10, outline: "none", cursor: "pointer",
        }}>
        <option value="all">All Satellites</option>
        {SATELLITES.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>

      {/* Search */}
      <input
        type="text"
        placeholder="Search messages…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{
          flex: 1, minWidth: 160,
          background: "var(--bg-raised)", border: "1px solid var(--border)",
          borderRadius: 5, padding: "5px 10px",
          color: "var(--text-primary)", fontFamily: "var(--font-mono)",
          fontSize: 11, outline: "none",
        }}
        onFocus={e  => e.target.style.borderColor = "var(--accent)"}
        onBlur={e   => e.target.style.borderColor = "var(--border)"}
      />
    </div>
  );
}

// ── Stats summary row ─────────────────────────────────────
function LogStats({ events }) {
  const counts = { critical: 0, warning: 0, info: 0, system: 0, nominal: 0 };
  events.forEach((e) => { if (counts[e.type] !== undefined) counts[e.type]++; });
  return (
    <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
      {Object.entries(counts).map(([type, count]) => {
        const s = EVENT_STYLES[type];
        return (
          <div key={type} style={{
            background: s.bg, border: `1px solid ${s.color}33`,
            borderRadius: 6, padding: "6px 12px", textAlign: "center",
          }}>
            <div style={{ fontFamily: "var(--font-mono)", fontSize: 16, fontWeight: 700, color: s.color }}>
              {count}
            </div>
            <div style={{ fontSize: 8, color: s.color, fontFamily: "var(--font-mono)", letterSpacing: "0.1em" }}>
              {type.toUpperCase()}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────
export default function MissionLogPage() {
  const alerts       = useMissionStore((s) => s.alerts);
  const wsStatus     = useMissionStore((s) => s.wsStatus);
  const [filter,     setFilter]     = useState("all");
  const [satFilter,  setSatFilter]  = useState("all");
  const [search,     setSearch]     = useState("");
  const [autoScroll, setAutoScroll] = useState(true);
  const [systemLog,  setSystemLog]  = useState([]);
  const bottomRef = useRef(null);

  // Build system events from WS status changes
  useEffect(() => {
    const now = new Date().toISOString();
    setSystemLog((prev) => [
      ...prev,
      {
        type: "system",
        message: `WebSocket status changed to: ${wsStatus.toUpperCase()}`,
        timestamp: now,
        satellite_id: null,
      },
    ]);
  }, [wsStatus]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (autoScroll && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [alerts, systemLog, autoScroll]);

  // Merge alert log + system events, sorted by timestamp
  const allEvents = [
    ...alerts.map((a) => ({ ...a, type: a.severity })),
    ...systemLog,
  ].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  // Apply filters
  const filtered = allEvents.filter((e) => {
    if (filter !== "all"    && e.type !== filter)            return false;
    if (satFilter !== "all" && e.satellite_id !== satFilter) return false;
    if (search && !e.message?.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const clearAll = () => {
    useMissionStore.getState().clearAlerts();
    setSystemLog([]);
  };

  return (
    <div className="animate-slide-up">
      <SectionHeader
        title="Mission Event Log"
        subtitle={`${filtered.length} events shown · ${allEvents.length} total`}
        action={
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <label style={{
              display: "flex", alignItems: "center", gap: 6,
              fontSize: 11, color: "var(--text-muted)", cursor: "pointer",
            }}>
              <input
                type="checkbox" checked={autoScroll}
                onChange={(e) => setAutoScroll(e.target.checked)}
              />
              Auto-scroll
            </label>
            <button className="btn btn--danger" onClick={clearAll}>✕ Clear Log</button>
          </div>
        }
      />

      <LogStats events={allEvents} />

      <FilterBar
        filter={filter}     setFilter={setFilter}
        satFilter={satFilter} setSatFilter={setSatFilter}
        search={search}     setSearch={setSearch}
      />

      <div className="card" style={{ overflow: "hidden" }}>
        {/* Table header */}
        <div style={{
          display: "grid", gridTemplateColumns: "80px 70px 80px 1fr",
          gap: 10, padding: "8px 14px",
          background: "var(--bg-raised)", borderBottom: "1px solid var(--border)",
          fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)",
          textTransform: "uppercase", letterSpacing: "0.1em",
        }}>
          <div>Time</div>
          <div>Type</div>
          <div>Satellite</div>
          <div>Event</div>
        </div>

        {/* Event rows */}
        <div style={{ maxHeight: "calc(100vh - 380px)", overflowY: "auto" }}>
          {filtered.length === 0 ? (
            <div style={{ textAlign: "center", padding: "32px", fontSize: 12, color: "var(--text-muted)" }}>
              No events match the current filter
            </div>
          ) : (
            filtered.map((event, i) => (
              <EventRow key={i} event={event} index={i} />
            ))
          )}
          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  );
}
