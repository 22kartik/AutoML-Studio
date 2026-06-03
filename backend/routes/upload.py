"""Upload dataset route — supports CSV and Excel files."""

import os
import uuid
import json
import pandas as pd
from fastapi import APIRouter, UploadFile, File, Depends
from sqlalchemy.orm import Session
from database import get_db
from models import Dataset
from utils.json_utils import sanitize_for_json

router = APIRouter()

DATASETS_DIR = os.path.join(os.path.dirname(__file__), "..", "storage", "datasets")
os.makedirs(DATASETS_DIR, exist_ok=True)

ALLOWED_EXTENSIONS = {".csv", ".xlsx", ".xls"}


def _read_file(filepath: str, filename: str) -> pd.DataFrame:
    """Read a CSV or Excel file into a DataFrame."""
    ext = os.path.splitext(filename)[1].lower()
    if ext == ".csv":
        # Try multiple encodings and delimiters
        encodings = ["utf-8", "cp1252", "latin-1", "iso-8859-1"]
        delimiters = [",", ";", "\t", "|"]
        
        for encoding in encodings:
            for sep in delimiters:
                try:
                    df = pd.read_csv(filepath, encoding=encoding, sep=sep)
                    # If it only has one column, it might have failed to split correctly (unless it actually only has one column)
                    if df.shape[1] > 1 or len(delimiters) == 1:
                        return df
                except Exception:
                    continue
                    
        # Last resort: read with defaults and errors ignored
        return pd.read_csv(filepath, encoding="utf-8", errors="ignore")
    elif ext in (".xlsx", ".xls"):
        return pd.read_excel(filepath, engine="openpyxl")
    else:
        raise ValueError(f"Unsupported file type: {ext}")


@router.post("/upload-dataset")
async def upload_dataset(file: UploadFile = File(...), db: Session = Depends(get_db)):
    """Upload a CSV or Excel dataset, store it, and return preview info."""
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        return {"error": "Only CSV and Excel (.xlsx, .xls) files are supported"}

    # Save file
    unique_name = f"{uuid.uuid4().hex}_{file.filename}"
    filepath = os.path.join(DATASETS_DIR, unique_name)

    contents = await file.read()
    with open(filepath, "wb") as f:
        f.write(contents)

    # Read and analyze
    try:
        df = _read_file(filepath, file.filename)
    except Exception as e:
        os.remove(filepath)
        return {"error": f"Failed to parse file: {str(e)}"}

    # If it came from Excel, also save a CSV copy for consistent downstream use
    csv_name = unique_name
    if ext in (".xlsx", ".xls"):
        csv_name = unique_name.rsplit(".", 1)[0] + ".csv"
        csv_path = os.path.join(DATASETS_DIR, csv_name)
        df.to_csv(csv_path, index=False)
        # Remove original Excel to save space
        os.remove(filepath)

    columns_info = {col: str(df[col].dtype) for col in df.columns}

    # Save metadata to DB
    dataset = Dataset(
        filename=csv_name,
        original_name=file.filename,
        num_rows=len(df),
        num_cols=len(df.columns),
        columns_json=json.dumps(columns_info),
    )
    db.add(dataset)
    db.commit()
    db.refresh(dataset)

    # Return only first 100 rows for preview to keep it FAST
    preview_df = df.head(100)
    all_data = preview_df.fillna("").to_dict(orient="records")
    
    return {
        "id": dataset.id,
        "filename": file.filename,
        "num_rows": len(df),
        "num_cols": len(df.columns),
        "columns": columns_info,
        "preview": sanitize_for_json(all_data),
        "preview_count": len(df),
        "message": f"Dataset uploaded successfully — {len(df)} rows loaded",
    }
