#!/usr/bin/env python3
# ─────────────────────────────────────────────────────────────
# data/telemetry_generator.py
# Standalone script that fires simulated telemetry at the API
# for testing / demo purposes.
#
# Usage:
#   python data/telemetry_generator.py --url http://localhost:8000 --rate 1
# ─────────────────────────────────────────────────────────────

import argparse
import asyncio
import random
import math
import json
import time
import httpx

SATELLITES = ["SAT-1", "SAT-2", "SAT-3"]

class MockSatellite:
    def __init__(self, sid: str):
        self.sid    = sid
        self.temp   = random.uniform(25, 40)
        self.batt   = random.uniform(75, 95)
        self.sig    = random.uniform(85, 100)
        self.alt    = random.uniform(450, 550)
        self._t     = 0.0

    def tick(self):
        self._t += 1
        eclipse = math.sin(self._t * 0.02) < -0.3
        self.temp = max(-10, min(110, self.temp + random.uniform(-0.4, 0.6)))
        self.batt = max(0,   min(100, self.batt - 0.03 + (0.04 if not eclipse else 0)))
        self.sig  = max(0,   min(100, self.sig  + random.uniform(-1, 1)))
        self.alt  = max(350, min(700, self.alt  + random.uniform(-0.1, 0.1)))
        return {
            "satellite_id": self.sid,
            "temperature":  round(self.temp, 2),
            "battery":      round(self.batt, 2),
            "signal":       round(self.sig,  2),
            "altitude":     round(self.alt,  2),
        }

async def run(base_url: str, rate: float):
    sats    = [MockSatellite(s) for s in SATELLITES]
    endpoint = f"{base_url}/telemetry"
    print(f"Sending telemetry to {endpoint} every {rate}s")
    async with httpx.AsyncClient(timeout=5) as client:
        while True:
            for sat in sats:
                payload = sat.tick()
                try:
                    r = await client.post(endpoint, json=payload)
                    print(f"  [{payload['satellite_id']}] temp={payload['temperature']}°C "
                          f"batt={payload['battery']}% sig={payload['signal']}% → {r.status_code}")
                except Exception as e:
                    print(f"  [{payload['satellite_id']}] ERROR: {e}")
            await asyncio.sleep(rate)

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url",  default="http://localhost:8000")
    parser.add_argument("--rate", type=float, default=1.0, help="Seconds between ticks")
    args = parser.parse_args()
    asyncio.run(run(args.url, args.rate))
