"""Data Preprocessing Agent — handles cleaning, encoding, and scaling."""

import pandas as pd
import numpy as np
from sklearn.preprocessing import StandardScaler, LabelEncoder
import logging

logger = logging.getLogger(__name__)


class PreprocessingAgent:
    """Cleans raw data: handles missing values, encodes categoricals, scales numerics."""

    def __init__(self):
        self.scaler = StandardScaler()
        self.label_encoders = {}
        self.numeric_cols = []
        self.categorical_cols = []
        self.fill_values = {}
        self.feature_names = []
        self.dropped_cols = []
        self.nan_report = {"before": 0, "after": 0, "rows_before": 0, "rows_after": 0}

    def fit_transform(self, df: pd.DataFrame, target_col: str) -> tuple[pd.DataFrame, pd.Series]:
        """Clean the dataset and return (X, y) with fitted transformers."""
        df = df.copy()
        self.nan_report["rows_before"] = len(df)
        self.nan_report["before"] = int(df.isnull().sum().sum())
        logger.info(f"Preprocessing: {df.shape[0]} rows x {df.shape[1]} cols, NaN count: {self.nan_report['before']}")

        # ── 1. Drop duplicates and mostly empty rows ────────────────────
        before = len(df)
        df = df.drop_duplicates()
        
        # Drop rows where more than 50% of values are missing
        df = df.dropna(thresh=int(df.shape[1] * 0.5))
        
        logger.info(f"Cleaned dataset: dropped {before - len(df)} rows (duplicates/mostly-empty)")
        
        if df.empty:
            raise ValueError("The dataset is empty after dropping duplicates and mostly-empty rows.")

        # ── 2. Separate target ──────────────────────────────────────────
        y = df[target_col].copy()
        X = df.drop(columns=[target_col])

        # ── 3. Drop columns that are mostly empty (>90% NaN) ────────────
        nan_pct = X.isnull().mean()
        mostly_empty = nan_pct[nan_pct > 0.9].index.tolist()
        if mostly_empty:
            logger.info(f"Dropping {len(mostly_empty)} mostly-empty columns: {mostly_empty}")
            X = X.drop(columns=mostly_empty)
            self.dropped_cols.extend(mostly_empty)

        # ── 4. Drop constant columns (zero variance) ───────────────────
        nunique = X.nunique()
        constant_cols = nunique[nunique <= 1].index.tolist()
        if constant_cols:
            logger.info(f"Dropping {len(constant_cols)} constant columns: {constant_cols}")
            X = X.drop(columns=constant_cols)
            self.dropped_cols.extend(constant_cols)

        # ── 5. Coerce numeric-looking columns to actual numeric ─────────
        for col in X.columns:
            if X[col].dtype == "object":
                try:
                    converted = pd.to_numeric(X[col], errors="coerce")
                    if converted.notna().sum() / len(converted) > 0.5:
                        X[col] = converted
                except Exception:
                    pass

        # ── 6. Identify column types ────────────────────────────────────
        self.numeric_cols = X.select_dtypes(include=[np.number]).columns.tolist()
        self.categorical_cols = X.select_dtypes(include=["object", "category", "bool"]).columns.tolist()

        # ── 7. Handle missing values ────────────────────────────────────
        for col in self.numeric_cols:
            median_val = X[col].median()
            if pd.isna(median_val):
                median_val = 0.0
            self.fill_values[col] = median_val
            X[col] = X[col].fillna(median_val)

        for col in self.categorical_cols:
            mode_series = X[col].mode()
            mode_val = mode_series.iloc[0] if len(mode_series) > 0 else "UNKNOWN"
            self.fill_values[col] = mode_val
            X[col] = X[col].fillna(mode_val)

        # ── 8. Replace inf BEFORE encoding/scaling ──────────────────────
        X = X.replace([np.inf, -np.inf], np.nan).fillna(0)

        # ── 9. Encode categorical variables ─────────────────────────────
        for col in self.categorical_cols:
            le = LabelEncoder()
            X[col] = le.fit_transform(X[col].astype(str))
            self.label_encoders[col] = le

        # ── 10. Scale numeric features ──────────────────────────────────
        if self.numeric_cols:
            X[self.numeric_cols] = self.scaler.fit_transform(X[self.numeric_cols])

        # ── 11. Encode target if categorical ────────────────────────────
        if y.dtype == "object" or y.dtype.name == "category" or y.dtype == bool:
            le_target = LabelEncoder()
            y = pd.Series(le_target.fit_transform(y.astype(str)), name=target_col, index=y.index)
            self.label_encoders["__target__"] = le_target

        # ── 12. Handle target NaN ───────────────────────────────────────
        if y.isnull().any():
            valid_mask = y.notna()
            X = X[valid_mask].reset_index(drop=True)
            y = y[valid_mask].reset_index(drop=True)
            logger.info(f"Dropped {(~valid_mask).sum()} rows with NaN target")

        # ── 13. FINAL SAFETY: Force everything to float64, kill ALL NaN/inf
        X = X.replace([np.inf, -np.inf], np.nan).fillna(0.0)
        X = X.astype(np.float64)

        self.feature_names = X.columns.tolist()
        self.nan_report["rows_after"] = len(X)
        self.nan_report["after"] = int(X.isnull().sum().sum())
        logger.info(f"Preprocessing complete: {X.shape[0]} rows x {X.shape[1]} features")

        return X, y

    def transform(self, df: pd.DataFrame, target_col: str = None) -> pd.DataFrame:
        """Transform new data using fitted transformers (for prediction/drift)."""
        df = df.copy()
        if target_col and target_col in df.columns:
            df = df.drop(columns=[target_col])

        # Drop columns that were dropped during fit
        for col in self.dropped_cols:
            if col in df.columns:
                df = df.drop(columns=[col])

        # Fill missing
        for col in self.numeric_cols:
            if col in df.columns:
                df[col] = df[col].fillna(self.fill_values.get(col, 0))
        for col in self.categorical_cols:
            if col in df.columns:
                df[col] = df[col].fillna(self.fill_values.get(col, "UNKNOWN"))

        # Encode categoricals
        for col in self.categorical_cols:
            if col in df.columns and col in self.label_encoders:
                le = self.label_encoders[col]
                df[col] = df[col].astype(str).apply(
                    lambda x: le.transform([x])[0] if x in le.classes_ else -1
                )

        # Scale numerics
        if self.numeric_cols:
            valid_num_cols = [c for c in self.numeric_cols if c in df.columns]
            if valid_num_cols:
                df[valid_num_cols] = self.scaler.transform(df[valid_num_cols])

        # Ensure same columns as training
        for col in self.feature_names:
            if col not in df.columns:
                df[col] = 0
        df = df[self.feature_names]

        # Safety: force float64, fill any remaining NaN
        df = df.astype(np.float64).replace([np.inf, -np.inf], 0.0).fillna(0.0)

        return df

    def get_info(self) -> dict:
        """Return preprocessing summary."""
        return {
            "numeric_features": self.numeric_cols,
            "categorical_features": self.categorical_cols,
            "dropped_columns": self.dropped_cols,
            "fill_values": {k: str(v) for k, v in self.fill_values.items()},
            "total_features": len(self.feature_names),
            "nan_report": self.nan_report,
        }
