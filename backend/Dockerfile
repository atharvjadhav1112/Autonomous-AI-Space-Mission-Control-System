# backend/Dockerfile
# ─────────────────────────────────────────────────────────
# Multi-stage Python FastAPI build
# Stage 1: install deps  →  Stage 2: lean runtime image
# ─────────────────────────────────────────────────────────

FROM python:3.12-slim AS builder

WORKDIR /app

# System deps for scikit-learn / numpy
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc g++ curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
 && pip install --no-cache-dir -r requirements.txt

# ── Runtime ───────────────────────────────────────────────
FROM python:3.12-slim AS runtime

WORKDIR /app

# Copy installed packages from builder
COPY --from=builder /usr/local/lib/python3.12 /usr/local/lib/python3.12
COPY --from=builder /usr/local/bin /usr/local/bin

# Copy application code
COPY . .

# Pre-train ML models at build time so first request is instant
RUN python -m ai.train || echo "[Docker] Training skipped — will train on first run"

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --retries=3 \
  CMD curl -f http://localhost:8000/health || exit 1

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]
