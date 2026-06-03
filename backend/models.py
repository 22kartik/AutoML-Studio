"""SQLAlchemy ORM models for the AutoML system."""

from sqlalchemy import Column, Integer, String, Text, DateTime, Boolean, Float, ForeignKey
from sqlalchemy.sql import func
from database import Base


class Dataset(Base):
    __tablename__ = "datasets"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    original_name = Column(String(255), nullable=False)
    num_rows = Column(Integer)
    num_cols = Column(Integer)
    columns_json = Column(Text)  # JSON string of column names + dtypes
    target_column = Column(String(255))
    task_type = Column(String(50))  # "classification" or "regression"
    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())


class TrainingRun(Base):
    __tablename__ = "training_runs"

    id = Column(Integer, primary_key=True, index=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=False)
    status = Column(String(50), default="pending")  # pending, running, completed, failed
    task_type = Column(String(50))
    best_model_name = Column(String(100))
    best_model_path = Column(String(500))
    metrics_json = Column(Text)       # JSON: best model metrics
    all_models_json = Column(Text)    # JSON: all model results
    shap_summary_json = Column(Text)  # JSON: SHAP feature importance
    feature_importance_json = Column(Text)
    preprocessing_info_json = Column(Text)
    tuning_info_json = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    completed_at = Column(DateTime(timezone=True))
    error_message = Column(Text)


class DriftLog(Base):
    __tablename__ = "drift_logs"

    id = Column(Integer, primary_key=True, index=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=False)
    run_id = Column(Integer, ForeignKey("training_runs.id"))
    new_filename = Column(String(255))
    drift_detected = Column(Boolean, default=False)
    drift_details_json = Column(Text)  # JSON: per-feature drift results
    created_at = Column(DateTime(timezone=True), server_default=func.now())
