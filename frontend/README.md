# 🛰️ Space Mission Control — Frontend

React + Vite frontend for the Autonomous Satellite Mission Control System.

---

## Quick Start

```bash
cd frontend
npm install
npm run dev       # → http://localhost:5173
```

Make sure the **FastAPI backend** is running on port 8000 first:
```bash
cd backend && uvicorn main:app --reload --port 8000
```

---

## Pages & Routes

| Route         | Page           | Description                                      |
|---------------|----------------|--------------------------------------------------|
| `/dashboard`  | Dashboard      | Live satellite cards, fleet overview, alert log  |
| `/orbit`      | 3D Orbit       | Three.js Earth + satellites, debris field        |
| `/telemetry`  | Telemetry      | Recharts line charts (fleet + per-satellite)     |
| `/alerts`     | Alert Log      | Full alert table with severity summary           |
| `/ai`         | AI Analysis    | ML scores, decision engine, risk matrix, report  |

---

## Architecture

```
src/
├── App.jsx                        # Router + WS init
├── index.css                      # Global dark-space theme
│
├── store/
│   └── missionStore.js            # Zustand global store
│
├── services/
│   ├── wsService.js               # WebSocket client (auto-reconnect)
│   └── apiService.js              # Axios REST layer
│
├── hooks/
│   └── useTelemetry.js            # Selector hooks + SATELLITES config
│
├── components/
│   ├── Layout/
│   │   ├── Layout.jsx             # Shell: topbar + sidebar + main
│   │   └── Layout.module.css
│   ├── SatCard/
│   │   ├── SatCard.jsx            # Live satellite status card
│   │   └── SatCard.module.css
│   └── UI/
│       └── index.jsx              # Gauge, SparkLine, StatusBar, etc.
│
└── pages/
    ├── DashboardPage.jsx          # Main dashboard
    ├── OrbitPage.jsx              # Three.js 3D orbit
    ├── OrbitPage.module.css
    ├── TelemetryPage.jsx          # Recharts live charts
    ├── AlertsPage.jsx             # Alert log table
    └── AIPage.jsx                 # AI + ML analysis
```

---

## WebSocket Integration

The `wsService.js` connects to `ws://localhost:8000/ws/telemetry` on app mount.

- Receives `{ type: "telemetry", data: [...] }` every ~1 second
- Pushes updates into Zustand store via `updateTelemetry(readings)`
- Derives client-side alerts and calls `addAlerts()`
- Auto-reconnects with exponential backoff (2s → 30s)
- Sends `ping` every 25s for keepalive

---

## 3D Orbit View Features

- **Rotating Earth** with land mass overlay, cloud layer, atmosphere glow
- **3 satellite meshes** — box body, solar panels, signal cone, pulsing glow
- **Orbit rings** — toggle on/off, highlight on focus
- **80 debris objects** — toggleable, independent orbits
- **Drag to rotate** — full spherical camera
- **Scroll to zoom** — 2.5x → 30x zoom range
- **Click satellite** — info panel with live telemetry + alerts
- **Lock camera** — follows selected satellite in real time
- **FPS counter** — displayed in controls bar

---

## Tech Stack

| Package          | Version  | Purpose                        |
|------------------|----------|--------------------------------|
| react            | 18.3     | UI framework                   |
| react-router-dom | 6.26     | Client-side routing            |
| zustand          | 5.0      | Global state management        |
| three            | 0.168    | 3D WebGL rendering             |
| recharts         | 2.12     | Telemetry line charts          |
| axios            | 1.7      | HTTP REST client               |
| date-fns         | 4.1      | Date/time formatting           |
| vite             | 5.4      | Build tool / dev server        |

---

## Environment Variables

| Variable         | Default                              | Description             |
|------------------|--------------------------------------|-------------------------|
| `VITE_API_URL`   | `http://localhost:8000`              | FastAPI REST base URL   |
| `VITE_WS_URL`    | `ws://localhost:8000/ws/telemetry`   | WebSocket endpoint      |
