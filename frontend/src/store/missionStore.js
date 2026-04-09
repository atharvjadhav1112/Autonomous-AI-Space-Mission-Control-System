// src/store/missionStore.js
// ─────────────────────────────────────────────────────────
// Global Zustand store — single source of truth for
// live telemetry, alert log, AI analysis, and WS state.
// ─────────────────────────────────────────────────────────
import { create } from "zustand";

const MAX_HISTORY = 80;   // data points per satellite

export const useMissionStore = create((set, get) => ({
  // ── Connection ──────────────────────────────────────────
  wsStatus: "disconnected",   // "connecting" | "connected" | "disconnected" | "error"
  setWsStatus: (s) => set({ wsStatus: s }),

  // ── Telemetry ────────────────────────────────────────────
  // { "SAT-1": TelemetryReading, ... }
  telemetry: {},

  // { "SAT-1": [TelemetryReading, ...], ... }  (rolling buffer)
  history: {},

  updateTelemetry(readings) {
    const { history } = get();
    const nextTel  = {};
    const nextHist = { ...history };

    readings.forEach((r) => {
      nextTel[r.satellite_id] = r;
      const prev = nextHist[r.satellite_id] || [];
      nextHist[r.satellite_id] = [...prev, r].slice(-MAX_HISTORY);
    });

    set({ telemetry: nextTel, history: nextHist });
  },

  // ── Alerts ───────────────────────────────────────────────
  // [{ satellite_id, severity, message, timestamp, ... }]
  alerts: [],

  addAlerts(newAlerts) {
    set((state) => {
      const merged = [...state.alerts];
      newAlerts.forEach((a) => {
        // Deduplicate by satellite + message within last 5s
        const duplicate = merged.some(
          (e) =>
            e.satellite_id === a.satellite_id &&
            e.message === a.message &&
            Date.now() - new Date(e.timestamp).getTime() < 5000
        );
        if (!duplicate) merged.push(a);
      });
      return { alerts: merged.slice(-200) };
    });
  },

  clearAlerts: () => set({ alerts: [] }),

  // ── Selected satellite ────────────────────────────────────
  selectedSat: null,
  setSelectedSat: (id) => set({ selectedSat: id }),

  // ── AI analysis cache ─────────────────────────────────────
  // { "SAT-1": { health_score, anomaly_risk, ... } }
  aiAnalysis: {},
  setAiAnalysis: (satId, data) =>
    set((s) => ({ aiAnalysis: { ...s.aiAnalysis, [satId]: data } })),

  // ── Mission report ────────────────────────────────────────
  missionReport: null,
  setMissionReport: (r) => set({ missionReport: r }),

  // ── UI ────────────────────────────────────────────────────
  sidebarOpen: true,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}));
