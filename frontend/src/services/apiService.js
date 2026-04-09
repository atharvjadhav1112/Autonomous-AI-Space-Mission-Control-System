// src/services/apiService.js
// ─────────────────────────────────────────────────────────
// Thin Axios wrapper around the FastAPI REST endpoints.
// All functions return { data } or throw.
// ─────────────────────────────────────────────────────────

import axios from "axios";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

const api = axios.create({
  baseURL: BASE,
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
});

// ── Telemetry ────────────────────────────────────────────
export const fetchLatestTelemetry = () =>
  api.get("/telemetry/latest").then((r) => r.data);

export const fetchTelemetryHistory = (satId, { limit = 60, minutes = 60 } = {}) =>
  api.get(`/telemetry/${satId}`, { params: { limit, minutes } }).then((r) => r.data);

export const ingestTelemetry = (payload) =>
  api.post("/telemetry", payload).then((r) => r.data);

// ── Alerts ───────────────────────────────────────────────
export const fetchAlerts = ({ satellite_id, resolved, limit = 50 } = {}) =>
  api.get("/alerts", { params: { satellite_id, resolved, limit } }).then((r) => r.data);

export const fetchAlertSummary = () =>
  api.get("/alerts/summary").then((r) => r.data);

export const resolveAlerts = (satId) =>
  api.patch(`/alerts/${satId}/resolve`).then((r) => r.data);

// ── AI ───────────────────────────────────────────────────
export const fetchAiHealth = (satId) =>
  api.get(`/ai/health/${satId}`).then((r) => r.data);

export const fetchMissionReport = () =>
  api.get("/ai/report").then((r) => r.data);

export const runAiPredict = (payload) =>
  api.post("/ai/predict", payload).then((r) => r.data);

// ── Health check ─────────────────────────────────────────
export const pingServer = () =>
  api.get("/health").then((r) => r.data);

export default api;
