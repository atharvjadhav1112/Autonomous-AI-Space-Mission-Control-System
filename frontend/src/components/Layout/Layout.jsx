// src/components/Layout/Layout.jsx — Final version
// All imports at top, helpers before export default

import { useState, useEffect } from "react";
import { Outlet, NavLink } from "react-router-dom";
import {
  useWsStatus,
  useFleetHealth,
  useAllAlerts,
  useSatTelemetry,
  SATELLITES,
} from "../../hooks/useTelemetry";
import { useMissionStore } from "../../store/missionStore";
import styles from "./Layout.module.css";

const NAV = [
  { to: "/dashboard", label: "Dashboard",   icon: "⬡" },
  { to: "/orbit",     label: "3D Orbit",    icon: "◎" },
  { to: "/telemetry", label: "Telemetry",   icon: "⌇" },
  { to: "/compare",   label: "Compare",     icon: "⊞" },
  { to: "/alerts",    label: "Alert Log",   icon: "⚠" },
  { to: "/ai",        label: "AI Analysis", icon: "◈" },
  { to: "/log",       label: "Mission Log", icon: "▤" },
  { to: "/settings",  label: "Settings",    icon: "⚙" },
];

const WS_COLORS = {
  connected:    "var(--success)",
  connecting:   "var(--warning)",
  disconnected: "var(--danger)",
  error:        "var(--danger)",
};

// ── Live UTC clock ────────────────────────────────────────
function UTCClock() {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className={styles.clock}>
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 13, color: "var(--text-primary)" }}>
        {time.toUTCString().slice(17, 25)}
      </div>
      <div style={{ fontSize: 9, color: "var(--text-muted)" }}>
        {time.toUTCString().slice(5, 16)} UTC
      </div>
    </div>
  );
}

// ── Mini satellite status in sidebar ─────────────────────
function SatNavItem({ sat }) {
  const tel    = useSatTelemetry(sat.id);
  const online = !!tel;
  return (
    <div className={styles.satItem}>
      <div
        className={styles.satDot}
        style={{ background: online ? sat.color : "var(--text-muted)" }}
      />
      <div>
        <div style={{ fontSize: 11, color: online ? "var(--text-primary)" : "var(--text-muted)" }}>
          {sat.name}
        </div>
        {tel && (
          <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
            {tel.temperature.toFixed(1)}°C · {tel.battery.toFixed(0)}% · {tel.signal.toFixed(0)}%
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main layout ───────────────────────────────────────────
export default function Layout() {
  const wsStatus    = useWsStatus();
  const fleetHealth = useFleetHealth();
  const alerts      = useAllAlerts();
  const sidebarOpen = useMissionStore((s) => s.sidebarOpen);
  const toggle      = useMissionStore((s) => s.toggleSidebar);

  const critCount = alerts.filter((a) => a.severity === "critical").length;
  const hColor    = fleetHealth > 70
    ? "var(--success)"
    : fleetHealth > 40
    ? "var(--warning)"
    : "var(--danger)";

  return (
    <div className={`${styles.shell} ${sidebarOpen ? styles.sidebarOpen : styles.sidebarClosed}`}>

      {/* ── Top bar ──────────────────────────────────────── */}
      <header className={styles.topbar}>
        <div className={styles.topbarLeft}>
          <button className={styles.hamburger} onClick={toggle} title="Toggle sidebar (B)">☰</button>
          <span className={styles.logo}>
            <span className={styles.logoIcon}>✦</span>
            <span className={styles.logoText}>MISSION CONTROL</span>
          </span>
          <span className={styles.logoSub}>AUTONOMOUS SATELLITE SYSTEM v2.4</span>
        </div>

        <div className={styles.topbarRight}>
          {/* WS status */}
          <div className={styles.wsIndicator}>
            <div
              className={styles.wsDot}
              style={{
                background: WS_COLORS[wsStatus],
                animation: wsStatus === "connected" ? "pulse-dot 2s infinite" : "none",
              }}
            />
            <span style={{ color: WS_COLORS[wsStatus], fontFamily: "var(--font-mono)", fontSize: 10 }}>
              {wsStatus.toUpperCase()}
            </span>
          </div>

          {/* Fleet health */}
          <div className={styles.topStat}>
            <span className={styles.topStatVal} style={{ color: hColor }}>
              {fleetHealth || "—"}
            </span>
            <span className={styles.topStatLabel}>FLEET HEALTH</span>
          </div>

          {/* Critical alert count */}
          <div className={styles.topStat}>
            <span
              className={styles.topStatVal}
              style={{
                color:     critCount > 0 ? "var(--danger)" : "var(--success)",
                animation: critCount > 0 ? "blink 1s infinite" : "none",
              }}
            >
              {critCount}
            </span>
            <span className={styles.topStatLabel}>CRITICAL</span>
          </div>

          <UTCClock />
        </div>
      </header>

      {/* ── Sidebar ───────────────────────────────────────── */}
      <nav className={styles.sidebar}>
        <div className={styles.sidebarInner}>
          <div className={styles.navSection}>
            <div className={styles.navLabel}>Navigation</div>
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                title={item.label}
                className={({ isActive }) =>
                  `${styles.navItem} ${isActive ? styles.navItemActive : ""}`
                }
              >
                <span className={styles.navIcon}>{item.icon}</span>
                <span className={styles.navText}>{item.label}</span>
              </NavLink>
            ))}
          </div>

          <div className={styles.navSection}>
            <div className={styles.navLabel}>Satellites</div>
            {SATELLITES.map((sat) => (
              <SatNavItem key={sat.id} sat={sat} />
            ))}
          </div>
        </div>

        <div className={styles.sidebarFooter}>
          <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-mono)", lineHeight: 1.8 }}>
            <div>SYSTEM v2.4.0</div>
            <div style={{ color: "var(--text-muted)", fontSize: 8 }}>
              Press B for sidebar · V for voice
            </div>
          </div>
        </div>
      </nav>

      {/* ── Main content ──────────────────────────────────── */}
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
