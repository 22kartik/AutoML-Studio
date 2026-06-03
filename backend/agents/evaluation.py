"""Evaluation & Decision Agent — selects the best model using composite scoring."""

import numpy as np
import joblib
import os
import logging

logger = logging.getLogger(__name__)


class EvaluationAgent:
    """Evaluates all models and selects the best one based on performance,
    overfitting gap, and cross-validation stability."""

    def __init__(self, models_dir: str = None):
        self.models_dir = models_dir or os.path.join(
            os.path.dirname(os.path.dirname(__file__)), "storage", "models"
        )
        os.makedirs(self.models_dir, exist_ok=True)

    def select_best(self, model_results: dict, task_type: str) -> tuple[str, dict, dict]:
        """
        Select the best model using a composite score:
        - 50% primary metric (accuracy or -RMSE)
        - 25% inverse overfitting gap
        - 25% cross-validation stability

        Returns: (best_name, best_model_dict, all_scored_results)
        """
        logger.info("Evaluating models for best selection...")

        scored = {}
        for name, result in model_results.items():
            m = result["metrics"]
            
            # Ensure metrics exist and are numeric
            def _get_val(dict_obj, key):
                v = dict_obj.get(key, 0)
                try:
                    v = float(v)
                    return v if np.isfinite(v) else 0.0
                except:
                    return 0.0

            if task_type == "classification":
                perf = _get_val(m, "accuracy")
            else:
                perf = _get_val(m, "r2")

            overfit = abs(_get_val(m, "overfit_gap"))
            overfit_score = max(0, 1 - overfit * 5)  # Penalize >0.2 gap

            cv_std = _get_val(m, "cv_std")
            stability_score = max(0, 1 - cv_std * 10)  # Penalize >0.1 std

            composite = 0.50 * perf + 0.25 * overfit_score + 0.25 * stability_score

            scored[name] = {
                **result,
                "composite_score": round(float(composite), 4),
                "perf_score": round(float(perf), 4),
                "overfit_score": round(float(overfit_score), 4),
                "stability_score": round(float(stability_score), 4),
            }
            logger.info(
                f"  {name}: composite={composite:.4f} "
                f"(perf={perf:.4f}, overfit={overfit_score:.4f}, stability={stability_score:.4f})"
            )

        best_name = max(scored, key=lambda k: scored[k]["composite_score"])
        logger.info(f"Best model: {best_name}")

        return best_name, scored[best_name], scored

    def save_model(self, model, run_id: int, model_name: str) -> str:
        """Save the model to disk using joblib."""
        filename = f"run_{run_id}_{model_name.replace(' ', '_').lower()}.joblib"
        path = os.path.join(self.models_dir, filename)
        joblib.dump(model, path)
        logger.info(f"Model saved: {path}")
        return path
