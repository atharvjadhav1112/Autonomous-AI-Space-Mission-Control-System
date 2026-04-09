# ─────────────────────────────────────────────────────────────
# ai/anomaly_detector.py
# Hybrid anomaly detection:
#   1. Rule-based fast-path (threshold checks)
#   2. RandomForestClassifier trained on synthetic data
# ─────────────────────────────────────────────────────────────

import numpy as np
from sklearn.ensemble         import RandomForestClassifier, IsolationForest
from sklearn.preprocessing    import StandardScaler
from sklearn.pipeline         import Pipeline
import joblib
import os


# ── Synthetic training data generator ────────────────────────
def _generate_training_data(n: int = 2000):
    """
    Generate labelled telemetry samples.
    Label 0 = nominal, 1 = anomaly.
    """
    rng = np.random.default_rng(42)
    X, y = [], []

    # Nominal samples
    for _ in range(int(n * 0.75)):
        X.append([
            rng.uniform(15, 60),   # temperature
            rng.uniform(40, 100),  # battery
            rng.uniform(60, 100),  # signal
            rng.uniform(380, 650), # altitude
        ])
        y.append(0)

    # Anomalous samples
    for _ in range(int(n * 0.25)):
        kind = rng.integers(0, 3)
        if kind == 0:   # overheating
            X.append([rng.uniform(72, 110), rng.uniform(20, 100), rng.uniform(30, 100), rng.uniform(380, 650)])
        elif kind == 1: # signal loss
            X.append([rng.uniform(15, 60), rng.uniform(20, 100), rng.uniform(0, 45), rng.uniform(380, 650)])
        else:           # battery critical
            X.append([rng.uniform(15, 65), rng.uniform(0, 18), rng.uniform(30, 100), rng.uniform(380, 650)])
        y.append(1)

    return np.array(X), np.array(y)


MODEL_PATH = os.path.join(os.path.dirname(__file__), "anomaly_model.pkl")


class AnomalyDetector:
    """
    Wraps a trained RandomForestClassifier for anomaly detection.
    Falls back to rule-based detection if ML model is unavailable.
    """

    def __init__(self):
        self.pipeline: Pipeline | None = None
        self._load_or_train()

    def _load_or_train(self):
        if os.path.exists(MODEL_PATH):
            try:
                self.pipeline = joblib.load(MODEL_PATH)
                print("[AI] Anomaly model loaded from disk")
                return
            except Exception:
                pass
        self._train()

    def _train(self):
        X, y = _generate_training_data(2000)
        self.pipeline = Pipeline([
            ("scaler", StandardScaler()),
            ("clf",    RandomForestClassifier(
                n_estimators=100,
                max_depth=8,
                class_weight="balanced",
                random_state=42,
                n_jobs=-1,
            )),
        ])
        self.pipeline.fit(X, y)
        try:
            joblib.dump(self.pipeline, MODEL_PATH)
            print("[AI] Anomaly model trained and saved")
        except Exception:
            print("[AI] Anomaly model trained (not saved)")

    def predict(self, features: dict) -> dict:
        """
        Returns:
          risk  : float 0–1
          label : "NOMINAL" | "ANOMALY"
          flags : list of triggered rule names
        """
        flags = self._rule_flags(features)
        risk  = len(flags) / 3.0   # rule-based baseline

        # ML prediction (overrides risk if available)
        if self.pipeline is not None:
            try:
                X = np.array([[
                    features["temperature"],
                    features["battery"],
                    features["signal"],
                    features["altitude"],
                ]])
                proba = self.pipeline.predict_proba(X)[0]
                risk  = max(risk, float(proba[1]))  # take max of rule + ML
            except Exception:
                pass

        return {
            "risk":  round(risk, 3),
            "label": "ANOMALY" if risk > 0.5 or flags else "NOMINAL",
            "flags": flags,
        }

    @staticmethod
    def _rule_flags(f: dict) -> list[str]:
        flags = []
        if f["temperature"] > 72:
            flags.append("OVERHEAT")
        if f["signal"] < 45:
            flags.append("SIGNAL_LOSS")
        if f["battery"] < 18:
            flags.append("LOW_BATTERY")
        return flags
