"""Results route — view training history and detailed results."""

import json
from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from database import get_db
from models import TrainingRun, Dataset

router = APIRouter()


@router.get("/results")
def list_results(db: Session = Depends(get_db)):
    """List all training runs with summary info."""
    runs = db.query(TrainingRun).order_by(TrainingRun.created_at.desc()).all()
    results = []
    for run in runs:
        dataset = db.query(Dataset).filter(Dataset.id == run.dataset_id).first()
        results.append({
            "id": run.id,
            "dataset_id": run.dataset_id,
            "dataset_name": dataset.original_name if dataset else "Unknown",
            "status": run.status,
            "task_type": run.task_type,
            "best_model": run.best_model_name,
            "metrics": json.loads(run.metrics_json) if run.metrics_json else None,
            "created_at": run.created_at.isoformat() if run.created_at else None,
            "completed_at": run.completed_at.isoformat() if run.completed_at else None,
            "error_message": run.error_message,
        })
    return {"runs": results}


@router.get("/results/{run_id}")
def get_result(run_id: int, db: Session = Depends(get_db)):
    """Get detailed results for a specific training run."""
    run = db.query(TrainingRun).filter(TrainingRun.id == run_id).first()
    if not run:
        return {"error": "Run not found"}

    dataset = db.query(Dataset).filter(Dataset.id == run.dataset_id).first()

    return {
        "id": run.id,
        "dataset_id": run.dataset_id,
        "dataset_name": dataset.original_name if dataset else "Unknown",
        "status": run.status,
        "task_type": run.task_type,
        "best_model": run.best_model_name,
        "metrics": json.loads(run.metrics_json) if run.metrics_json else None,
        "all_models": json.loads(run.all_models_json) if run.all_models_json else None,
        "shap_summary": json.loads(run.shap_summary_json) if run.shap_summary_json else None,
        "feature_importance": json.loads(run.feature_importance_json) if run.feature_importance_json else None,
        "preprocessing_info": json.loads(run.preprocessing_info_json) if run.preprocessing_info_json else None,
        "tuning_info": json.loads(run.tuning_info_json) if run.tuning_info_json else None,
        "created_at": run.created_at.isoformat() if run.created_at else None,
        "completed_at": run.completed_at.isoformat() if run.completed_at else None,
        "error_message": run.error_message,
    }


@router.get("/download-report/{run_id}")
def download_report(run_id: int, db: Session = Depends(get_db)):
    """Download a JSON report for a training run."""
    run = db.query(TrainingRun).filter(TrainingRun.id == run_id).first()
    if not run:
        return {"error": "Run not found"}

    dataset = db.query(Dataset).filter(Dataset.id == run.dataset_id).first()

    report = {
        "report_type": "AutoML Training Report",
        "run_id": run.id,
        "dataset": {
            "name": dataset.original_name if dataset else "Unknown",
            "rows": dataset.num_rows if dataset else None,
            "columns": dataset.num_cols if dataset else None,
            "target": dataset.target_column if dataset else None,
        },
        "task_type": run.task_type,
        "best_model": run.best_model_name,
        "best_metrics": json.loads(run.metrics_json) if run.metrics_json else None,
        "all_models": json.loads(run.all_models_json) if run.all_models_json else None,
        "feature_importance": json.loads(run.feature_importance_json) if run.feature_importance_json else None,
        "preprocessing": json.loads(run.preprocessing_info_json) if run.preprocessing_info_json else None,
        "hyperparameter_tuning": json.loads(run.tuning_info_json) if run.tuning_info_json else None,
        "created_at": run.created_at.isoformat() if run.created_at else None,
        "completed_at": run.completed_at.isoformat() if run.completed_at else None,
    }

    return JSONResponse(
        content=report,
        headers={"Content-Disposition": f"attachment; filename=report_run_{run_id}.json"},
    )
