// src/hooks/useTelemetry.js — FIXED
// Root cause of infinite loop:
//   Object.values(), .filter(), .slice() inside selectors create new
//   array references on every call, so Zustand thinks state changed
//   every render → infinite re-render loop.
//
// Fix: use useShallow from zustand/react/shallow for array/object
//   selectors so Zustand does a shallow-equality check instead of
//   reference equality.

import { useShallow } from "zustand/react/shallow";
import { useMissionStore } from "../store/missionStore";

// ── Satellite config (static) ─────────────────────────────
export const SATELLITES = [
  { id: "SAT-1", name: "Helios Alpha", color: "#00d4ff", orbitRadius: 2.2, orbitSpeed: 0.40, inclination: 0.3 },
  { id: "SAT-2", name: "Orion Beta",   color: "#ff6b35", orbitRadius: 2.7, orbitSpeed: 0.25, inclination: 0.8 },
  { id: "SAT-3", name: "Luna Gamma",   color: "#a855f7", orbitRadius: 3.2, orbitSpeed: 0.15, inclination: 1.2 },
];

export function useSatConfig(satId) {
  return SATELLITES.find((s) => s.id === satId) || SATELLITES[0];
}

// ── Latest telemetry for ONE satellite ────────────────────
// Returns a primitive-ish object — Zustand default equality is fine
// as long as we select the specific satellite's object directly.
export function useSatTelemetry(satId) {
  return useMissionStore((s) => s.telemetry[satId] ?? null);
}

// ── Rolling history for ONE satellite ─────────────────────
// useShallow so array identity doesn't trigger re-render when
// contents haven't changed.
export function useSatHistory(satId) {
  return useMissionStore(
    useShallow((s) => s.history[satId] ?? [])
  );
}

// ── All latest readings as array ──────────────────────────
// MUST use useShallow — Object.values() always returns a new array.
export function useAllTelemetry() {
  return useMissionStore(
    useShallow((s) => Object.values(s.telemetry))
  );
}

// ── Computed health score (0–100) — pure derivation ───────
export function useHealthScore(satId) {
  return useMissionStore((s) => {
    const tel = s.telemetry[satId];
    if (!tel) return 0;
    const tScore = tel.temperature < 60 ? 100 : tel.temperature < 80 ? 60 : 20;
    const bScore = tel.battery  > 50  ? 100 : tel.battery  > 20  ? 60 : 15;
    const sScore = tel.signal   > 70  ? 100 : tel.signal   > 40  ? 60 : 20;
    return Math.round(tScore * 0.35 + bScore * 0.35 + sScore * 0.30);
  });
}

// ── Active alerts for ONE satellite ───────────────────────
// useShallow prevents new-array-on-every-render problem.
export function useSatAlerts(satId) {
  return useMissionStore(
    useShallow((s) => s.alerts.filter((a) => a.satellite_id === satId).slice(-20))
  );
}

// ── All alerts (returns the array directly — stable ref) ──
export function useAllAlerts() {
  return useMissionStore((s) => s.alerts);
}

// ── WS connection status ──────────────────────────────────
export function useWsStatus() {
  return useMissionStore((s) => s.wsStatus);
}

// ── Fleet-wide health average ─────────────────────────────
// Select raw telemetry object (stable ref), derive inline.
export function useFleetHealth() {
  return useMissionStore((s) => {
    const readings = Object.values(s.telemetry);
    if (!readings.length) return 0;
    const scores = readings.map((t) => {
      const tScore = t.temperature < 60 ? 100 : t.temperature < 80 ? 60 : 20;
      const bScore = t.battery  > 50  ? 100 : t.battery  > 20  ? 60 : 15;
      const sScore = t.signal   > 70  ? 100 : t.signal   > 40  ? 60 : 20;
      return Math.round(tScore * 0.35 + bScore * 0.35 + sScore * 0.30);
    });
    return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  });
}
