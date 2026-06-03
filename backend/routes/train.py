"""Training route — runs the full ML pipeline."""

import os
import json
import time
import traceback
import pandas as pd
import numpy as np
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.orm import Session
from database import get_db, SessionLocal
from models import Dataset, TrainingRun
from schemas import TrainRequest
from agents.preprocessing import PreprocessingAgent
from agents.training import TrainingAgent, detect_task_type
from agents.tuning import TuningAgent
from agents.explainability import ExplainabilityAgent
from agents.evaluation import EvaluationAgent
from sklearn.metrics import accuracy_score, f1_score, roc_auc_score
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
import joblib
import logging

from utils.json_utils import sanitize_for_json

logger = logging.getLogger(__name__)
router = APIRouter()

# In-memory store for fitted preprocessors (per run)
_preprocessors = {}
_explainers = {}


def get_preprocessor(run_id: int):
    return _preprocessors.get(run_id)


def get_explainer(run_id: int):
    return _explainers.get(run_id)


DATASETS_DIR = os.path.join(os.path.dirname(__file__), "..", "storage", "datasets")


def _run_training_async(run_id: int, dataset_id: int, target_column: str):
    """Background task to run the full ML pipeline."""
    db = SessionLocal()
    pipeline_start = time.time()
    
    try:
        run = db.query(TrainingRun).filter(TrainingRun.id == run_id).first()
        dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
        
        if not run or not dataset:
            logger.error(f"Async training failed: Run {run_id} or Dataset {dataset_id} not found")
            return

        filepath = os.path.join(DATASETS_DIR, dataset.filename)
        if not os.path.exists(filepath):
            raise ValueError("Dataset file missing from storage")

        # ── Load dataset ────────────────────────────────────────────────────
        df = None
        for enc in ["utf-8", "cp1252", "latin-1", "iso-8859-1"]:
            try:
                df = pd.read_csv(filepath, encoding=enc)
                break
            except Exception:
                continue
        
        if df is None:
            df = pd.read_csv(filepath, encoding="utf-8", errors="ignore")

        if target_column not in df.columns:
            raise ValueError(f"Target column '{target_column}' not found in dataset")

        # ── 1. Preprocessing Agent ──────────────────────────────────────
        logger.info(f"[Run {run_id}] Step 1: Preprocessing...")
        preprocessor = PreprocessingAgent()
        X, y = preprocessor.fit_transform(df, target_column)
        _preprocessors[run.id] = preprocessor

        # Detect task type
        task_type = detect_task_type(y)
        dataset.target_column = target_column
        dataset.task_type = task_type
        db.commit()

        # ── 2. Training Agent ───────────────────────────────────────────
        logger.info(f"[Run {run_id}] Step 2: Training models...")
        trainer = TrainingAgent()
        model_results = trainer.run(X, y, task_type)

        if not model_results:
            raise ValueError("All models failed to train.")

        # ── 3. Tuning Agent ─────────────────────────────────────────────
        logger.info(f"[Run {run_id}] Step 3: Hyperparameter tuning...")
        tuner = TuningAgent()
        tuned_results = tuner.run(model_results, trainer.X_train, trainer.y_train, task_type)

        # Re-evaluate tuned models
        for name, res in tuned_results.items():
            try:
                model = res["model"]
                test_pred = model.predict(trainer.X_test)
                train_pred = model.predict(trainer.X_train)

                if task_type == "classification":
                    acc = accuracy_score(trainer.y_test, test_pred)
                    f1 = f1_score(trainer.y_test, test_pred, average="weighted")
                    train_acc = accuracy_score(trainer.y_train, train_pred)
                    
                    roc = None
                    try:
                        if hasattr(model, "predict_proba"):
                            proba = model.predict_proba(trainer.X_test)
                            if proba.shape[1] == 2:
                                roc = roc_auc_score(trainer.y_test, proba[:, 1])
                            else:
                                roc = roc_auc_score(trainer.y_test, proba, multi_class="ovr", average="weighted")
                    except Exception: pass

                    res["metrics"] = {
                        "accuracy": acc, "f1_score": f1, "roc_auc": roc,
                        "train_accuracy": train_acc, "overfit_gap": train_acc - acc,
                        "cv_mean": res["metrics"].get("cv_mean", 0),
                        "cv_std": res["metrics"].get("cv_std", 0),
                        "train_time_sec": res["metrics"].get("train_time_sec", 0),
                    }
                else:
                    rmse = np.sqrt(mean_squared_error(trainer.y_test, test_pred))
                    mae = mean_absolute_error(trainer.y_test, test_pred)
                    r2 = r2_score(trainer.y_test, test_pred)
                    train_rmse = np.sqrt(mean_squared_error(trainer.y_train, train_pred))
                    res["metrics"] = {
                        "rmse": rmse, "mae": mae, "r2": r2,
                        "train_rmse": train_rmse, "overfit_gap": train_rmse - rmse,
                        "cv_mean": res["metrics"].get("cv_mean", 0),
                        "cv_std": res["metrics"].get("cv_std", 0),
                        "train_time_sec": res["metrics"].get("train_time_sec", 0),
                    }
            except Exception as e:
                logger.warning(f"Failed to re-evaluate {name}: {e}")

        # ── 4. Evaluation Agent ─────────────────────────────────────────
        logger.info(f"[Run {run_id}] Step 4: Selecting best model...")
        evaluator = EvaluationAgent()
        best_name, best_result, all_scored = evaluator.select_best(tuned_results, task_type)
        model_path = evaluator.save_model(best_result["model"], run.id, best_name)

        # ── 5. Explainability Agent ─────────────────────────────────────
        logger.info(f"[Run {run_id}] Step 5: Generating explanations...")
        explainer = ExplainabilityAgent()
        X_selected = trainer.X_train[trainer.selected_features] if trainer.selected_features else trainer.X_train
        X_test_sel = trainer.X_test[trainer.selected_features] if trainer.selected_features else trainer.X_test
        
        try:
            shap_result = explainer.explain_model(
                best_result["model"], X_selected, X_test_sel,
                trainer.selected_features or X.columns.tolist()
            )
        except Exception as e:
            logger.error(f"SHAP failed: {e}")
            shap_result = {"feature_importance": {}, "method": "failed"}
            
        _explainers[run.id] = explainer
        pipeline_duration = round(time.time() - pipeline_start, 2)

        # ── Finalize DB ──────────────────────────────────────────────────
        all_models_data = {
            name: {
                "metrics": res["metrics"], "composite_score": res.get("composite_score"),
                "is_best": name == best_name,
            } for name, res in all_scored.items()
        }

        dataset_summary = {
            "total_rows": dataset.num_rows, "total_cols": dataset.num_cols,
            "rows_used": int(len(X)), "pipeline_duration_sec": pipeline_duration,
        }

        run.status = "completed"
        run.task_type = task_type
        run.best_model_name = best_name
        run.best_model_path = model_path
        run.metrics_json = json.dumps(sanitize_for_json(best_result["metrics"]))
        run.all_models_json = json.dumps(sanitize_for_json(all_models_data))
        run.shap_summary_json = json.dumps(sanitize_for_json(shap_result))
        run.feature_importance_json = json.dumps(sanitize_for_json(shap_result.get("feature_importance", {})))
        run.preprocessing_info_json = json.dumps(sanitize_for_json(preprocessor.get_info()))
        run.tuning_info_json = json.dumps(sanitize_for_json({
            name: res.get("best_params") for name, res in tuned_results.items() if res.get("best_params")
        }))
        run.completed_at = datetime.now(timezone.utc)
        db.commit()
        logger.info(f"Pipeline complete for Run {run_id}!")

    except Exception as e:
        logger.error(f"Pipeline failed for Run {run_id}: {traceback.format_exc()}")
        run = db.query(TrainingRun).filter(TrainingRun.id == run_id).first()
        if run:
            run.status = "failed"
            run.error_message = str(e)
            run.completed_at = datetime.now(timezone.utc)
            db.commit()
    finally:
        db.close()


@router.post("/train")
def train_pipeline(req: TrainRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """Start the AutoML pipeline in the background and return immediately."""
    dataset = db.query(Dataset).filter(Dataset.id == req.dataset_id).first()
    if not dataset:
        return {"error": "Dataset not found"}

    # Create run record
    run = TrainingRun(dataset_id=dataset.id, status="running")
    db.add(run)
    db.commit()
    db.refresh(run)

    # Start background task
    background_tasks.add_task(_run_training_async, run.id, dataset.id, req.target_column)

    return {
        "run_id": run.id,
        "status": "running",
        "message": "Training pipeline started in background"
    }
