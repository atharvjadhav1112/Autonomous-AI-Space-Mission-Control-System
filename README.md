# 🛰️ Autonomous AI Space Mission Control System

Full-stack intelligent satellite mission control platform.

---

## Architecture

```
space-mission-control/
├── frontend/          ← React + Vite + Three.js + Recharts
├── backend/           ← Python FastAPI + WebSocket + MongoDB
│   └── ai/            ← RandomForest anomaly detection + health scoring
└── data/              ← Mock telemetry generator
```

---

## Quick Start (Full Stack)

### 1. Start MongoDB
```bash
docker run -d -p 27017:27017 --name mongo mongo:7
```

### 2. Start Backend
```bash
cd backend
pip install -r requirements.txt
python -m ai.train          # pre-train ML models (optional)
uvicorn main:app --reload --port 8000
```

### 3. Start Frontend
```bash
cd frontend
npm install
npm run dev                 # → http://localhost:5173
```

---

## Feature Summary

### Part 1 — Self-contained React Artifact
- Standalone dashboard (no backend needed)
- Built-in simulation, Three.js globe, AI report via Claude API

### Part 2 — Python Backend (FastAPI)
- REST API: `/telemetry`, `/alerts`, `/ai/*`
- WebSocket: `/ws/telemetry` — live push every 1 second
- Satellite digital-twin simulator (physics-inspired)
- MongoDB persistence with indexes
- ML anomaly detection (RandomForest + rule-based hybrid)
- ML health scoring (RandomForestRegressor, 0–100)

### Part 3 — React Frontend (Vite)
- Zustand global store fed by WebSocket
- 5 pages: Dashboard, 3D Orbit, Telemetry, Alerts, AI Analysis
- Auto-reconnecting WebSocket client with exponential backoff
- Recharts live line charts with warning/critical reference lines
- Component library: Gauge, SparkLine, SatCard, AlertBadge

### Part 4 — Three.js Orbit Visualisation
- Rotating Earth (land + clouds + dual atmosphere glow)
- 3 satellite meshes (body + solar panels + signal cone)
- 80-object debris field
- Drag/scroll camera, satellite click → info panel
- Camera lock to track selected satellite
- Anomaly glow pulse on critical alerts

---

## API Reference

| Method | Path                          | Description                  |
|--------|-------------------------------|------------------------------|
| GET    | /health                       | Server health check          |
| GET    | /telemetry/latest             | Latest reading per satellite |
| GET    | /telemetry/{id}               | Historical data              |
| POST   | /telemetry                    | Ingest external telemetry    |
| GET    | /alerts                       | List alerts                  |
| GET    | /alerts/summary               | Per-satellite counts         |
| PATCH  | /alerts/{id}/resolve          | Resolve alerts               |
| GET    | /ai/health/{id}               | ML health + anomaly risk     |
| POST   | /ai/predict                   | Batch prediction             |
| GET    | /ai/report                    | Fleet mission report         |
| WS     | /ws/telemetry                 | Live telemetry stream        |
