"""Hyperparameter Tuning Agent — tunes top 3 models via RandomizedSearchCV."""

import numpy as np
from sklearn.model_selection import RandomizedSearchCV
import logging

logger = logging.getLogger(__name__)

# ── Parameter Grids ──────────────────────────────────────────────────────

PARAM_GRIDS = {
    "Logistic Regression": {
        "C": [0.01, 0.1, 1, 10, 100],
        "solver": ["lbfgs", "liblinear"],
        "max_iter": [500, 1000, 2000],
    },
    "Ridge Regression": {
        "alpha": [0.01, 0.1, 1, 10, 100],
    },
    "Lasso": {
        "alpha": [0.001, 0.01, 0.1, 1, 10],
        "max_iter": [1000, 2000, 5000],
    },
    "ElasticNet": {
        "alpha": [0.001, 0.01, 0.1, 1],
        "l1_ratio": [0.1, 0.3, 0.5, 0.7, 0.9],
        "max_iter": [1000, 2000],
    },
    "Random Forest": {
        "n_estimators": [50, 100, 200, 300],
        "max_depth": [None, 5, 10, 20, 30],
        "min_samples_split": [2, 5, 10],
        "min_samples_leaf": [1, 2, 4],
    },
    "XGBoost": {
        "n_estimators": [50, 100, 200, 300],
        "max_depth": [3, 5, 7, 10],
        "learning_rate": [0.01, 0.05, 0.1, 0.2],
        "subsample": [0.6, 0.8, 1.0],
        "colsample_bytree": [0.6, 0.8, 1.0],
    },
    "Gradient Boosting": {
        "n_estimators": [50, 100, 200],
        "max_depth": [3, 5, 7],
        "learning_rate": [0.01, 0.05, 0.1, 0.2],
        "subsample": [0.7, 0.8, 1.0],
    },
    "SVM": {
        "C": [0.1, 1, 10, 100],
        "kernel": ["rbf", "linear"],
        "gamma": ["scale", "auto"],
    },
    "SVR": {
        "C": [0.1, 1, 10, 100],
        "kernel": ["rbf", "linear"],
        "gamma": ["scale", "auto"],
    },
    "K-Nearest Neighbors": {
        "n_neighbors": [3, 5, 7, 11, 15],
        "weights": ["uniform", "distance"],
        "metric": ["euclidean", "manhattan"],
    },
    "Decision Tree": {
        "max_depth": [None, 5, 10, 20, 30],
        "min_samples_split": [2, 5, 10],
        "min_samples_leaf": [1, 2, 4],
    },
    "AdaBoost": {
        "n_estimators": [50, 100, 200],
        "learning_rate": [0.01, 0.1, 0.5, 1.0],
    },
    "Extra Trees": {
        "n_estimators": [50, 100, 200, 300],
        "max_depth": [None, 10, 20, 30],
        "min_samples_split": [2, 5, 10],
    },
}


class TuningAgent:
    """Tunes the top 3 performing models using RandomizedSearchCV."""

    def run(self, model_results: dict, X_train, y_train, task_type: str) -> dict:
        """Pick top 3 models and tune their hyperparameters."""

        # ── Rank models by primary metric ───────────────────────────────
        if task_type == "classification":
            ranked = sorted(model_results.items(),
                            key=lambda x: x[1]["metrics"].get("accuracy", 0), reverse=True)
        else:
            ranked = sorted(model_results.items(),
                            key=lambda x: x[1]["metrics"].get("rmse", float("inf")))

        top_n = ranked[:3]
        logger.info(f"Tuning top 3 models: {[n for n, _ in top_n]}")

        scoring = "accuracy" if task_type == "classification" else "neg_mean_squared_error"
        tuned_results = {}

        for name, result in top_n:
            model = result["model"]
            params = PARAM_GRIDS.get(name)

            if not params:
                logger.warning(f"No param grid for {name}, skipping tuning")
                tuned_results[name] = result
                continue

            logger.info(f"Tuning {name}...")
            try:
                # Reduce n_iter for SPEED
                n_iter_val = 5 if task_type == "classification" else 10
                
                search = RandomizedSearchCV(
                    model,
                    param_distributions=params,
                    n_iter=n_iter_val,
                    scoring=scoring,
                    cv=2, # Reduce CV folds for speed
                    random_state=42,
                    n_jobs=-1,
                    verbose=0,
                )
                search.fit(X_train, y_train)
                tuned_results[name] = {
                    "model": search.best_estimator_,
                    "metrics": result["metrics"],
                    "best_params": search.best_params_,
                    "best_cv_score": round(float(search.best_score_), 4),
                }
                logger.info(f"  Best params: {search.best_params_}")
                logger.info(f"  Best CV score: {search.best_score_:.4f}")
            except Exception as e:
                logger.error(f"Tuning failed for {name}: {e}")
                tuned_results[name] = result

        # Keep untuned models too
        for name, result in model_results.items():
            if name not in tuned_results:
                tuned_results[name] = result

        return tuned_results
