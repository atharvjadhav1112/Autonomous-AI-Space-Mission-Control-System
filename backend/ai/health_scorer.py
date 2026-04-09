# ─────────────────────────────────────────────────────────────
# ai/health_scorer.py
# Satellite health scoring (0–100) using a weighted formula
# calibrated against a RandomForestRegressor.
# Output: score + letter grade (A–F).
# ─────────────────────────────────────────────────────────────

import numpy as np
from sklearn.ensemble      import RandomForestRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline      import Pipeline
import joblib, os


MODEL_PATH = os.path.join(os.path.dirname(__file__), "health_model.pkl")


def _generate_regression_data(n: int = 3000):
    """Generate (features, health_score) pairs for training."""
    rng = np.random.default_rng(7)
    X, y = [], []
    for _ in range(n):
        temp  = rng.uniform(10, 100)
        batt  = rng.uniform(0, 100)
        sig   = rng.uniform(0, 100)
        alt   = rng.uniform(350, 700)

        # Weighted sub-scores
        t_score = 100 if temp < 50 else max(0, 100 - (temp - 50) * 3)
        b_score = batt * 1.0
        s_score = sig  * 1.0
        a_score = 100 if 400 <= alt <= 600 else max(0, 100 - abs(alt - 500) * 0.5)

        score = 0.30 * t_score + 0.30 * b_score + 0.25 * s_score + 0.15 * a_score
        score = float(np.clip(score, 0, 100))
        X.append([temp, batt, sig, alt])
        y.append(score)
    return np.array(X), np.array(y)


GRADES = [(90, "A"), (80, "B"), (70, "C"), (50, "D"), (0, "F")]


class HealthScorer:

    def __init__(self):
        self.pipeline: Pipeline | None = None
        self._load_or_train()

    def _load_or_train(self):
        if os.path.exists(MODEL_PATH):
            try:
                self.pipeline = joblib.load(MODEL_PATH)
                print("[AI] Health model loaded from disk")
                return
            except Exception:
                pass
        self._train()

    def _train(self):
        X, y = _generate_regression_data(3000)
        self.pipeline = Pipeline([
            ("scaler", StandardScaler()),
            ("reg",    RandomForestRegressor(
                n_estimators=80,
                max_depth=10,
                random_state=42,
                n_jobs=-1,
            )),
        ])
        self.pipeline.fit(X, y)
        try:
            joblib.dump(self.pipeline, MODEL_PATH)
            print("[AI] Health model trained and saved")
        except Exception:
            pass

    def score(self, features: dict) -> dict:
        """Return health score (0–100) and letter grade."""
        # ML prediction
        if self.pipeline is not None:
            try:
                X = np.array([[
                    features["temperature"],
                    features["battery"],
                    features["signal"],
                    features["altitude"],
                ]])
                raw = float(self.pipeline.predict(X)[0])
            except Exception:
                raw = self._formula(features)
        else:
            raw = self._formula(features)

        raw = float(np.clip(raw, 0, 100))
        grade = next(g for threshold, g in GRADES if raw >= threshold)
        return {"score": round(raw, 1), "grade": grade}

    @staticmethod
    def _formula(f: dict) -> float:
        """Fallback deterministic formula."""
        t = f["temperature"]
        t_s = 100 if t < 50 else max(0.0, 100 - (t - 50) * 3)
        b_s = f["battery"]
        s_s = f["signal"]
        a   = f["altitude"]
        a_s = 100 if 400 <= a <= 600 else max(0.0, 100 - abs(a - 500) * 0.5)
        return 0.30 * t_s + 0.30 * b_s + 0.25 * s_s + 0.15 * a_s
