"""Predict route — make predictions with the best saved model."""

import os
import json
import pandas as pd
import joblib
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from models import TrainingRun
from schemas import PredictRequest
from routes.train import get_preprocessor, get_explainer
from utils.json_utils import sanitize_for_json

router = APIRouter()


@router.post("/predict")
def predict(req: PredictRequest, db: Session = Depends(get_db)):
    """Make a prediction using the best model from a training run."""
    run = db.query(TrainingRun).filter(TrainingRun.id == req.run_id).first()
    if not run:
        return {"error": "Training run not found"}
    if run.status != "completed":
        return {"error": "Training run is not completed"}
    if not run.best_model_path or not os.path.exists(run.best_model_path):
        return {"error": "Model file not found"}

    # Load model
    model = joblib.load(run.best_model_path)

    # Create DataFrame from input
    input_df = pd.DataFrame([req.data])

    # Get preprocessor if available
    preprocessor = get_preprocessor(run.id)
    if preprocessor:
        try:
            input_df = preprocessor.transform(input_df)
        except Exception as e:
            return {"error": f"Preprocessing failed: {str(e)}"}

    # Make prediction
    try:
        prediction = model.predict(input_df)
        result = prediction[0]

        # Convert numpy types to Python types
        if hasattr(result, "item"):
            result = result.item()

        # Try to get explanation
        explanation = None
        explainer_agent = get_explainer(run.id)
        if explainer_agent:
            try:
                expl = explainer_agent.explain_prediction(
                    model, input_df, input_df.columns.tolist()
                )
                explanation = expl
            except Exception:
                pass

        return sanitize_for_json({
            "prediction": result,
            "model_used": run.best_model_name,
            "explanation": explanation,
        })
    except Exception as e:
        return {"error": f"Prediction failed: {str(e)}"}
