#!/usr/bin/env python3
# ─────────────────────────────────────────────────────────────
# ai/train.py  |  Offline model training script
# Run once before starting the server to pre-train and cache
# both the anomaly detector and health scorer.
#
# Usage:
#   cd backend
#   python -m ai.train
# ─────────────────────────────────────────────────────────────

import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from ai.anomaly_detector import AnomalyDetector, _generate_training_data, MODEL_PATH as ANOM_PATH
from ai.health_scorer    import HealthScorer,    _generate_regression_data, MODEL_PATH as HLTH_PATH
import numpy as np

def evaluate_anomaly(detector: AnomalyDetector):
    X, y = _generate_training_data(400)
    correct = 0
    for xi, yi in zip(X, y):
        result = detector.predict({
            "temperature": xi[0],
            "battery":     xi[1],
            "signal":      xi[2],
            "altitude":    xi[3],
        })
        pred = 1 if result["label"] == "ANOMALY" else 0
        if pred == int(yi):
            correct += 1
    acc = correct / len(y) * 100
    print(f"[Eval] Anomaly detector accuracy: {acc:.1f}%")

def evaluate_health(scorer: HealthScorer):
    X, y = _generate_regression_data(400)
    errors = []
    for xi, yi in zip(X, y):
        result = scorer.score({
            "temperature": xi[0],
            "battery":     xi[1],
            "signal":      xi[2],
            "altitude":    xi[3],
        })
        errors.append(abs(result["score"] - yi))
    mae = float(np.mean(errors))
    print(f"[Eval] Health scorer MAE: {mae:.2f} points")

if __name__ == "__main__":
    print("=" * 50)
    print("Space Mission Control — Model Training")
    print("=" * 50)

    print("\n[1/2] Training anomaly detector...")
    detector = AnomalyDetector()
    evaluate_anomaly(detector)

    print("\n[2/2] Training health scorer...")
    scorer = HealthScorer()
    evaluate_health(scorer)

    print(f"\nModels saved:")
    print(f"  {ANOM_PATH}")
    print(f"  {HLTH_PATH}")
    print("\nTraining complete. Start the server with:")
    print("  uvicorn main:app --reload --port 8000")
