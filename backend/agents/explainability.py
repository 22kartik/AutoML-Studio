"""Explainability Agent — SHAP-based feature importance and prediction explanations."""

import numpy as np
import pandas as pd
import shap
import logging

logger = logging.getLogger(__name__)


class ExplainabilityAgent:
    """Generates SHAP explanations for model predictions."""

    def __init__(self):
        self.explainer = None
        self.shap_values = None

    def explain_model(self, model, X_train: pd.DataFrame, X_test: pd.DataFrame,
                      feature_names: list) -> dict:
        """Generate global feature importance using SHAP."""
        logger.info("Generating SHAP explanations...")

        try:
            # Use TreeExplainer for tree-based models, otherwise KernelExplainer
            model_type = type(model).__name__
            
            # Limit test set for SHAP to keep it FAST
            X_test_sample = X_test.iloc[:min(100, len(X_test))]
            
            if any(t in model_type for t in ["Forest", "XGB", "GBM", "Tree", "Extra"]):
                self.explainer = shap.TreeExplainer(model)
                self.shap_values = self.explainer.shap_values(X_test_sample)
            else:
                sample_size = min(30, len(X_train))
                background = shap.sample(X_train, sample_size)
                self.explainer = shap.KernelExplainer(model.predict, background)
                self.shap_values = self.explainer.shap_values(X_test_sample.iloc[:min(20, len(X_test_sample))])

            # Handle multi-class SHAP values (list of arrays)
            if isinstance(self.shap_values, list):
                # For multi-class, we take the mean of absolute SHAP values across classes
                # Use np.stack to avoid issues with np.array on lists of arrays
                shap_array = np.abs(np.stack(self.shap_values)).mean(axis=0)
            else:
                shap_array = np.abs(self.shap_values)

            # mean_importance shape should match feature_names
            if len(shap_array.shape) > 1:
                mean_importance = shap_array.mean(axis=0)
            else:
                mean_importance = shap_array

            # Build feature importance dict
            importance = {}
            for i, name in enumerate(feature_names):
                if i < len(mean_importance):
                    val = mean_importance[i]
                    # Ensure it's a scalar before rounding
                    if hasattr(val, "__len__") and len(val) > 0:
                        val = val[0]
                    importance[name] = round(float(val), 6)
                else:
                    importance[name] = 0.0

            importance = dict(sorted(importance.items(), key=lambda x: x[1], reverse=True))

            # Generate Detailed Summary
            summary = self._generate_detailed_summary(importance, feature_names)

            logger.info(f"Top features: {list(importance.keys())[:5]}")
            return {
                "feature_importance": importance,
                "method": "SHAP",
                "summary": summary,
            }

        except Exception as e:
            logger.warning(f"SHAP failed: {e}. Using permutation importance fallback.")
            return self._fallback_importance(model, X_test, feature_names)

    def _generate_detailed_summary(self, importance: dict, feature_names: list) -> str:
        """Generate a human-readable explanation of the model's logic."""
        top_features = list(importance.keys())
        if not top_features:
            return "The model was unable to identify specific drivers for this dataset, likely due to low feature correlation or high noise."

        main_feat = top_features[0]
        secondary = top_features[1:3]
        
        # Calculate concentration
        total_imp = sum(importance.values())
        top_imp = sum(list(importance.values())[:3])
        concentration = (top_imp / total_imp * 100) if total_imp > 0 else 0

        # Detailed 2-3 line summary
        line1 = f"Our analysis reveals that '{main_feat}' is the most influential factor, driving the model's primary logic."
        
        if secondary:
            line2 = f" Combined with '{' and '.join(secondary)}', these top features represent {concentration:.1f}% of the model's decision-making pattern, indicating a {'highly focused' if concentration > 60 else 'balanced'} strategy."
        else:
            line2 = f" This single feature dominates the model's behavior, accounting for a significant portion of its predictive power."

        line3 = f" For optimal results, focusing on monitoring or improving '{main_feat}' will provide the highest leverage in influencing future outcomes."

        return f"{line1}\n{line2}\n{line3}"

    def explain_prediction(self, model, single_row: pd.DataFrame,
                           feature_names: list) -> dict:
        """Explain a single prediction."""
        try:
            if self.explainer is None:
                return {"error": "No explainer fitted. Run explain_model first."}

            sv = self.explainer.shap_values(single_row)

            if sv is None:
                return {"error": "SHAP failed to generate values for this prediction."}

            explanation = {}
            # Flatten to handle multi-output or unexpected shapes
            sv_flat = np.array(sv).flatten()
            for i, name in enumerate(feature_names):
                if i < len(sv_flat):
                    val = sv_flat[i]
                    explanation[name] = {
                        "shap_value": round(float(val), 6),
                        "impact": "positive" if val > 0 else "negative",
                    }

            return {"prediction_explanation": explanation}
        except Exception as e:
            logger.error(f"Prediction explanation failed: {e}")
            return {"error": str(e)}

    def _fallback_importance(self, model, X_test, feature_names):
        """Fallback: use model's feature_importances_ if available."""
        importance = {}
        if hasattr(model, "feature_importances_"):
            for i, name in enumerate(feature_names):
                importance[name] = round(float(model.feature_importances_[i]), 6)
        elif hasattr(model, "coef_"):
            coefs = np.abs(model.coef_).flatten()
            for i, name in enumerate(feature_names):
                if i < len(coefs):
                    importance[name] = round(float(coefs[i]), 6)
        else:
            for name in feature_names:
                importance[name] = 0.0

        importance = dict(sorted(importance.items(), key=lambda x: x[1], reverse=True))
        return {"feature_importance": importance, "method": "fallback"}
