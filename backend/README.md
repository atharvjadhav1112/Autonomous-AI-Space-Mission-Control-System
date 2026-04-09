# ─────────────────────────────────────────────────────────────
# Space Mission Control — Backend README
# ─────────────────────────────────────────────────────────────

## Quick Start

### 1. Install dependencies
```bash
cd backend
pip install -r requirements.txt
```

### 2. Start MongoDB (Docker)
```bash
docker run -d -p 27017:27017 --name mongo mongo:7
```

### 3. Pre-train AI models (optional — auto-trains on first run)
```bash
python -m ai.train
```

### 4. Start the server
```bash
uvicorn main:app --reload --port 8000
```

### 5. (Optional) Run mock telemetry generator in a second terminal
```bash
python data/telemetry_generator.py --url http://localhost:8000 --rate 1
```

---

## API Endpoints

| Method | Path                          | Description                        |
|--------|-------------------------------|------------------------------------|
| GET    | /health                       | Server health check                |
| GET    | /telemetry/latest             | Latest reading per satellite       |
| GET    | /telemetry/{satellite_id}     | Historical data (last N minutes)   |
| POST   | /telemetry                    | Ingest external telemetry          |
| GET    | /alerts                       | List alerts (filterable)           |
| GET    | /alerts/summary               | Per-satellite alert counts         |
| PATCH  | /alerts/{satellite_id}/resolve| Resolve all alerts for a satellite |
| GET    | /ai/health/{satellite_id}     | ML health score + anomaly risk     |
| POST   | /ai/predict                   | Predict from arbitrary values      |
| GET    | /ai/report                    | Fleet-wide mission report          |
| WS     | /ws/telemetry                 | WebSocket live telemetry stream    |

---

## WebSocket Usage (JavaScript)

```js
const ws = new WebSocket("ws://localhost:8000/ws/telemetry");

ws.onmessage = (event) => {
  const { type, data } = JSON.parse(event.data);
  if (type === "telemetry") {
    // data = array of TelemetryReading objects
    updateDashboard(data);
  }
};

// Keep-alive
setInterval(() => ws.send("ping"), 30_000);
```

---

## Project Structure

```
backend/
├── main.py                  # FastAPI app + lifespan
├── requirements.txt
├── api/
│   ├── telemetry_router.py  # REST: GET/POST /telemetry
│   ├── alerts_router.py     # REST: GET /alerts
│   ├── ai_router.py         # REST: GET/POST /ai/*
│   └── ws_router.py         # WS:   /ws/telemetry
├── models/
│   ├── telemetry.py         # Pydantic TelemetryReading
│   └── alert.py             # Pydantic Alert
├── services/
│   ├── db.py                # MongoDB connection
│   └── simulator.py         # Satellite digital-twin
└── ai/
    ├── anomaly_detector.py  # RandomForest + rule-based
    ├── health_scorer.py     # RandomForestRegressor
    └── train.py             # Offline training script
```
