"""Drift Detection Agent — uses KS test to detect distributional shifts."""

import math
import numpy as np
import pandas as pd
from scipy import stats
import logging

logger = logging.getLogger(__name__)


def _safe_float(val, decimals=6):
    """Convert to Python float, replacing NaN/Inf with None."""
    try:
        f = float(val)
        if math.isnan(f) or math.isinf(f):
            return None
        return round(f, decimals)
    except (TypeError, ValueError):
        return None


class DriftDetectionAgent:
    """Compares training data vs new data to detect distributional drift."""

    def __init__(self, p_threshold: float = 0.05):
        self.p_threshold = p_threshold

    def check_drift(self, reference_df: pd.DataFrame, new_df: pd.DataFrame,
                    numeric_cols: list = None, categorical_cols: list = None) -> dict:
        """
        Compare reference (training) data vs. new data using KS test for numerics
        and chi-squared test for categoricals.

        Returns drift report with per-feature results.
        """
        logger.info(f"Checking drift: reference={reference_df.shape}, new={new_df.shape}")

        if numeric_cols is None:
            numeric_cols = reference_df.select_dtypes(include=[np.number]).columns.tolist()
        if categorical_cols is None:
            categorical_cols = reference_df.select_dtypes(include=["object", "category"]).columns.tolist()

        feature_results = {}
        drift_flags = []

        # ── Numeric features: KS Test ──────────────────────────────────
        for col in numeric_cols:
            if col not in new_df.columns:
                continue
            try:
                ref_vals = reference_df[col].dropna().values.astype(float)
                new_vals = new_df[col].dropna().values.astype(float)

                # Filter out NaN/Inf that survived conversion
                ref_vals = ref_vals[np.isfinite(ref_vals)]
                new_vals = new_vals[np.isfinite(new_vals)]

                if len(ref_vals) == 0 or len(new_vals) == 0:
                    continue

                ks_stat, p_value = stats.ks_2samp(ref_vals, new_vals)
                drifted = bool(p_value < self.p_threshold)

                feature_results[col] = {
                    "type": "numeric",
                    "test": "KS",
                    "statistic": _safe_float(ks_stat),
                    "p_value": _safe_float(p_value),
                    "drifted": drifted,
                    "ref_mean": _safe_float(np.mean(ref_vals), 4),
                    "new_mean": _safe_float(np.mean(new_vals), 4),
                    "ref_std": _safe_float(np.std(ref_vals), 4),
                    "new_std": _safe_float(np.std(new_vals), 4),
                }

                if drifted:
                    drift_flags.append(col)
            except Exception as e:
                logger.warning(f"Drift check failed for {col}: {e}")

        # ── Categorical features: Chi-Squared ──────────────────────────
        for col in categorical_cols:
            if col not in new_df.columns:
                continue
            try:
                ref_counts = reference_df[col].value_counts()
                new_counts = new_df[col].value_counts()

                # Align categories
                all_cats = sorted(set(ref_counts.index) | set(new_counts.index), key=str)
                ref_aligned = [int(ref_counts.get(c, 0)) for c in all_cats]
                new_aligned = [int(new_counts.get(c, 0)) for c in all_cats]

                # Normalize to same total
                ref_total = sum(ref_aligned)
                new_total = sum(new_aligned)
                if ref_total == 0 or new_total == 0:
                    continue

                # Need at least 2 categories for chi-squared
                if len(all_cats) < 2:
                    continue

                ref_expected = [r * new_total / ref_total for r in ref_aligned]

                # Avoid zero expected
                ref_expected = [max(r, 0.001) for r in ref_expected]

                chi2, p_value = stats.chisquare(new_aligned, f_exp=ref_expected)
                drifted = bool(p_value < self.p_threshold)

                feature_results[col] = {
                    "type": "categorical",
                    "test": "chi-squared",
                    "statistic": _safe_float(chi2),
                    "p_value": _safe_float(p_value),
                    "drifted": drifted,
                }

                if drifted:
                    drift_flags.append(col)
            except Exception as e:
                logger.warning(f"Drift check failed for {col}: {e}")

        overall_drift = len(drift_flags) > 0
        drift_percentage = (len(drift_flags) / max(len(feature_results), 1)) * 100

        result = {
            "drift_detected": overall_drift,
            "drifted_features": drift_flags,
            "drift_percentage": round(drift_percentage, 2),
            "total_features_checked": len(feature_results),
            "feature_details": feature_results,
            "threshold": self.p_threshold,
        }

        logger.info(f"Drift detected: {overall_drift} ({len(drift_flags)} features drifted)")
        return result
