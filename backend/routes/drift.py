"""Drift detection route — compare training vs. new data distributions."""

import os
import json
import uuid
import math
import numpy as np
import pandas as pd
from fastapi import APIRouter, UploadFile, File, Form, Depends
from sqlalchemy.orm import Session
from database import get_db
from models import Dataset, TrainingRun, DriftLog
from agents.drift_detection import DriftDetectionAgent
import logging

from utils.json_utils import sanitize_for_json

logger = logging.getLogger(__name__)
router = APIRouter()

DATASETS_DIR = os.path.join(os.path.dirname(__file__), "..", "storage", "datasets")

def _read_file_safe(filepath: str, filename: str) -> pd.DataFrame:
    """Read CSV or Excel with multiple encoding and delimiter fallbacks."""
    ext = os.path.splitext(filename)[1].lower()
    
    if ext in (".xlsx", ".xls"):
        try:
            return pd.read_excel(filepath, engine="openpyxl")
        except Exception as e:
            logger.error(f"Excel read failed: {e}")
            raise ValueError(f"Failed to read Excel file: {str(e)}")

    # CSV path
    encodings = ["utf-8", "cp1252", "latin-1", "iso-8859-1"]
    delimiters = [",", ";", "\t", "|"]
    
    for enc in encodings:
        for sep in delimiters:
            try:
                df = pd.read_csv(filepath, encoding=enc, sep=sep)
                if df.shape[1] > 1 or len(delimiters) == 1:
                    return df
            except Exception:
                continue
                
    return pd.read_csv(filepath, encoding="utf-8", errors="ignore")


@router.post("/check-drift")
async def check_drift(
    file: UploadFile = File(...),
    dataset_id: int = Form(...),
    run_id: int = Form(None),
    db: Session = Depends(get_db),
):
    """Upload new data and check for drift against the original training data."""

    # Get reference dataset
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        return {"error": "Reference dataset not found"}

    ref_path = os.path.join(DATASETS_DIR, dataset.filename)
    if not os.path.exists(ref_path):
        return {"error": "Reference dataset file not found"}

    # Save new file
    new_filename = f"drift_{uuid.uuid4().hex}_{file.filename}"
    new_path = os.path.join(DATASETS_DIR, new_filename)
    contents = await file.read()
    with open(new_path, "wb") as f:
        f.write(contents)

    try:
        ref_df = _read_file_safe(ref_path, dataset.filename)
        new_df = _read_file_safe(new_path, file.filename)

        logger.info(f"Drift check: ref_df={ref_df.shape}, new_df={new_df.shape}")

        # Remove target column if present
        if dataset.target_column and dataset.target_column in ref_df.columns:
            ref_df = ref_df.drop(columns=[dataset.target_column], errors="ignore")
        if dataset.target_column and dataset.target_column in new_df.columns:
            new_df = new_df.drop(columns=[dataset.target_column], errors="ignore")

        # Only keep columns that exist in both dataframes
        common_cols = [c for c in ref_df.columns if c in new_df.columns]
        if not common_cols:
            return {"error": "No common columns between reference and new data"}

        ref_df = ref_df[common_cols]
        new_df = new_df[common_cols]

        # Run drift detection
        agent = DriftDetectionAgent()
        result = agent.check_drift(ref_df, new_df)

        # Sanitize result for JSON serialization (handles NaN/Inf)
        result = sanitize_for_json(result)

        # Save to DB
        log = DriftLog(
            dataset_id=dataset_id,
            run_id=run_id,
            new_filename=new_filename,
            drift_detected=result["drift_detected"],
            drift_details_json=json.dumps(result),
        )
        db.add(log)
        db.commit()
        db.refresh(log)

        return {
            "id": log.id,
            "drift_detected": result["drift_detected"],
            "details": result,
        }

    except Exception as e:
        logger.error(f"Drift check failed: {e}", exc_info=True)
        return {"error": f"Drift check failed: {str(e)}"}


@router.get("/drift-logs")
def get_drift_logs(db: Session = Depends(get_db)):
    """Get all drift detection logs."""
    logs = db.query(DriftLog).order_by(DriftLog.created_at.desc()).all()
    results = []
    for log in logs:
        dataset = db.query(Dataset).filter(Dataset.id == log.dataset_id).first()
        details = None
        if log.drift_details_json:
            try:
                details = json.loads(log.drift_details_json)
            except Exception:
                details = None
        results.append({
            "id": log.id,
            "dataset_id": log.dataset_id,
            "dataset_name": dataset.original_name if dataset else "Unknown",
            "run_id": log.run_id,
            "drift_detected": log.drift_detected,
            "details": details,
            "created_at": log.created_at.isoformat() if log.created_at else None,
        })
    return {"logs": results}
