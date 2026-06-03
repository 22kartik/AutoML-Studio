"""Pydantic schemas for API request/response validation."""

from pydantic import BaseModel
from typing import Optional, Any
from datetime import datetime


# ── Dataset ──────────────────────────────────────────────────────────────

class DatasetOut(BaseModel):
    id: int
    filename: str
    original_name: str
    num_rows: Optional[int] = None
    num_cols: Optional[int] = None
    columns_json: Optional[str] = None
    target_column: Optional[str] = None
    task_type: Optional[str] = None
    uploaded_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ── Training ─────────────────────────────────────────────────────────────

class TrainRequest(BaseModel):
    dataset_id: int
    target_column: str


class TrainingRunOut(BaseModel):
    id: int
    dataset_id: int
    status: str
    task_type: Optional[str] = None
    best_model_name: Optional[str] = None
    metrics_json: Optional[str] = None
    all_models_json: Optional[str] = None
    shap_summary_json: Optional[str] = None
    feature_importance_json: Optional[str] = None
    preprocessing_info_json: Optional[str] = None
    tuning_info_json: Optional[str] = None
    created_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    error_message: Optional[str] = None

    class Config:
        from_attributes = True


# ── Prediction ───────────────────────────────────────────────────────────

class PredictRequest(BaseModel):
    run_id: int
    data: dict[str, Any]  # single row as {column: value}


class PredictResponse(BaseModel):
    prediction: Any
    explanation: Optional[dict] = None


# ── Drift ────────────────────────────────────────────────────────────────

class DriftResponse(BaseModel):
    drift_detected: bool
    details: dict
    id: int


# ── Generic ──────────────────────────────────────────────────────────────

class MessageResponse(BaseModel):
    message: str
