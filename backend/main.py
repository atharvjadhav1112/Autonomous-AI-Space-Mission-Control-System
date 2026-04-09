# main.py — FIXED
# Calls ws_router.set_simulator() after simulator is created
# so the WebSocket endpoint can access it without Request injection.

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import asyncio

from api.telemetry_router import router as telemetry_router
from api.alerts_router    import router as alerts_router
from api.ai_router        import router as ai_router
from api.ws_router        import router as ws_router, set_simulator
from services.simulator   import SatelliteSimulator
from services.db          import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown lifecycle."""
    await init_db()
    sim = SatelliteSimulator()

    # ── Give the WS router a direct reference (no Request needed) ──
    set_simulator(sim)

    # ── Also store on app.state for REST routers that use Request ──
    app.state.simulator = sim

    asyncio.create_task(sim.run())
    yield
    sim.stop()


app = FastAPI(
    title="Space Mission Control API",
    version="2.4.0",
    description="Autonomous satellite mission control backend",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(telemetry_router, prefix="/telemetry", tags=["Telemetry"])
app.include_router(alerts_router,    prefix="/alerts",    tags=["Alerts"])
app.include_router(ai_router,        prefix="/ai",        tags=["AI"])
app.include_router(ws_router,        prefix="/ws",        tags=["WebSocket"])


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "online", "version": "2.4.0"}
