"""Feature Engineering & Model Training Agent."""

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.feature_selection import SelectKBest, f_classif, f_regression
from sklearn.linear_model import LogisticRegression, Ridge, Lasso, ElasticNet
from sklearn.ensemble import (
    RandomForestClassifier, RandomForestRegressor,
    GradientBoostingClassifier, GradientBoostingRegressor,
    AdaBoostClassifier, AdaBoostRegressor,
    ExtraTreesClassifier, ExtraTreesRegressor,
)
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor
from sklearn.svm import SVC, SVR
from sklearn.neighbors import KNeighborsClassifier, KNeighborsRegressor
from xgboost import XGBClassifier, XGBRegressor
from sklearn.metrics import accuracy_score, f1_score, roc_auc_score
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
import logging
import time

logger = logging.getLogger(__name__)


def detect_task_type(y: pd.Series) -> str:
    """Auto-detect classification vs regression."""
    if y.dtype == "object" or y.dtype.name == "category":
        return "classification"
    n_unique = y.nunique()
    if n_unique <= 20 and n_unique / len(y) < 0.05:
        return "classification"
    return "regression"


class TrainingAgent:
    """Trains multiple models and evaluates them."""

    def __init__(self):
        self.task_type = None
        self.selected_features = None
        self.feature_selector = None
        self.X_train = None
        self.X_test = None
        self.y_train = None
        self.y_test = None

    def run(self, X: pd.DataFrame, y: pd.Series, task_type: str = None):
        """Run feature selection + multi-model training."""
        self.task_type = task_type or detect_task_type(y)
        logger.info(f"Task type detected: {self.task_type}")

        # ── SAFETY: Force-fill NaN/inf before SelectKBest ───────────────
        X = X.copy()
        X = X.replace([np.inf, -np.inf], 0.0)
        if X.isnull().any().any():
            nan_count = int(X.isnull().sum().sum())
            logger.warning(f"Training agent: force-filling {nan_count} NaN values before feature selection")
            X = X.fillna(0.0)

        # ── Feature Selection ───────────────────────────────────────────
        k = min(max(5, X.shape[1] // 2), X.shape[1])
        score_func = f_classif if self.task_type == "classification" else f_regression
        self.feature_selector = SelectKBest(score_func=score_func, k=k)

        X_selected = pd.DataFrame(
            self.feature_selector.fit_transform(X, y),
            columns=X.columns[self.feature_selector.get_support()],
        )
        self.selected_features = X_selected.columns.tolist()
        logger.info(f"Selected {len(self.selected_features)} features: {self.selected_features}")

        # ── Train/Test Split ────────────────────────────────────────────
        self.X_train, self.X_test, self.y_train, self.y_test = train_test_split(
            X_selected, y, test_size=0.2, random_state=42
        )

        # ── Define Models ───────────────────────────────────────────────
        # Use more efficient configurations for speed
        if self.task_type == "classification":
            models = {
                "Logistic Regression": LogisticRegression(max_iter=1000, random_state=42, n_jobs=-1),
                "Random Forest": RandomForestClassifier(n_estimators=100, max_depth=10, random_state=42, n_jobs=-1),
                "XGBoost": XGBClassifier(n_estimators=100, max_depth=5, learning_rate=0.1, random_state=42, 
                                         use_label_encoder=False, eval_metric="logloss", verbosity=0, n_jobs=-1),
                "Decision Tree": DecisionTreeClassifier(max_depth=10, random_state=42),
                "Extra Trees": ExtraTreesClassifier(n_estimators=100, max_depth=10, random_state=42, n_jobs=-1),
                "K-Nearest Neighbors": KNeighborsClassifier(n_neighbors=5, n_jobs=-1),
            }
        else:
            models = {
                "Ridge Regression": Ridge(random_state=42),
                "Lasso": Lasso(random_state=42, max_iter=1000),
                "Random Forest": RandomForestRegressor(n_estimators=100, max_depth=10, random_state=42, n_jobs=-1),
                "XGBoost": XGBRegressor(n_estimators=100, max_depth=5, learning_rate=0.1, random_state=42, verbosity=0, n_jobs=-1),
                "Decision Tree": DecisionTreeRegressor(max_depth=10, random_state=42),
                "Extra Trees": ExtraTreesRegressor(n_estimators=100, max_depth=10, random_state=42, n_jobs=-1),
            }

        # For large datasets, skip slow models or reduce complexity
        if len(X_selected) > 5000:
            logger.info("Large dataset detected, optimizing model list for speed")
            # KNN is slow on large data
            if "K-Nearest Neighbors" in models:
                del models["K-Nearest Neighbors"]

        # ── Train & Evaluate ────────────────────────────────────────────
        results = {}
        for name, model in models.items():
            logger.info(f"Training {name}...")
            t0 = time.time()
            try:
                model.fit(self.X_train, self.y_train)
            except Exception as e:
                logger.error(f"  {name} failed to train: {e}")
                continue
            train_time = round(time.time() - t0, 2)
            train_pred = model.predict(self.X_train)
            test_pred = model.predict(self.X_test)

            if self.task_type == "classification":
                train_score = accuracy_score(self.y_train, train_pred)
                test_score = accuracy_score(self.y_test, test_pred)
                f1 = f1_score(self.y_test, test_pred, average="weighted")
                try:
                    if hasattr(model, "predict_proba"):
                        proba = model.predict_proba(self.X_test)
                        if proba.shape[1] == 2:
                            roc = roc_auc_score(self.y_test, proba[:, 1])
                        else:
                            roc = roc_auc_score(self.y_test, proba, multi_class="ovr", average="weighted")
                    else:
                        roc = None
                except Exception:
                    roc = None

                cv_folds = 3
                if len(y) < 6:
                    cv_folds = 2
                
                # Check if we have enough samples for CV
                if len(y) < 4:
                    cv_scores = np.array([test_score]) # Fallback to test score
                else:
                    try:
                        cv_scores = cross_val_score(model, X_selected, y, cv=cv_folds, scoring="accuracy", n_jobs=-1)
                    except Exception:
                        cv_scores = np.array([test_score])

                metrics = {
                    "accuracy": round(test_score, 4),
                    "f1_score": round(f1, 4),
                    "roc_auc": round(roc, 4) if roc is not None else None,
                    "train_accuracy": round(train_score, 4),
                    "overfit_gap": round(train_score - test_score, 4),
                    "cv_mean": round(cv_scores.mean(), 4),
                    "cv_std": round(cv_scores.std(), 4),
                    "train_time_sec": train_time,
                }
            else:
                train_rmse = np.sqrt(mean_squared_error(self.y_train, train_pred))
                test_rmse = np.sqrt(mean_squared_error(self.y_test, test_pred))
                mae = mean_absolute_error(self.y_test, test_pred)
                r2 = r2_score(self.y_test, test_pred)
                
                cv_folds = 3
                if len(y) < 6:
                    cv_folds = 2
                
                if len(y) < 4:
                    cv_scores = np.array([r2])
                else:
                    try:
                        cv_scores = cross_val_score(model, X_selected, y, cv=cv_folds, scoring="r2", n_jobs=-1)
                    except Exception:
                        cv_scores = np.array([r2])

                metrics = {
                    "rmse": round(test_rmse, 4),
                    "mae": round(mae, 4),
                    "r2": round(r2, 4),
                    "train_rmse": round(train_rmse, 4),
                    "overfit_gap": round(train_rmse - test_rmse, 4),
                    "cv_mean": round(cv_scores.mean(), 4),
                    "cv_std": round(cv_scores.std(), 4),
                    "train_time_sec": train_time,
                }

            results[name] = {"model": model, "metrics": metrics}
            logger.info(f"  {name}: {metrics}")

        return results
