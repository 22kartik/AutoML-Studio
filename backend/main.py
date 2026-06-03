"""FastAPI main application — Multi-Agent AutoML System."""

import os
import sys
import logging

# Ensure the backend directory is in the path for imports
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
from routes import upload, train, results, predict, drift

# ── Logging ──────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

# ── Create storage directories ───────────────────────────────────────────
STORAGE_DIR = os.path.join(os.path.dirname(__file__), "storage")
os.makedirs(os.path.join(STORAGE_DIR, "datasets"), exist_ok=True)
os.makedirs(os.path.join(STORAGE_DIR, "models"), exist_ok=True)

# ── App ──────────────────────────────────────────────────────────────────
app = FastAPI(
    title="Multi-Agent AutoML System",
    description="Explainable AutoML with Data Drift Detection",
    version="1.0.0",
)

# ── CORS ─────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routes ───────────────────────────────────────────────────────────────
app.include_router(upload.router, prefix="/api", tags=["Upload"])
app.include_router(train.router, prefix="/api", tags=["Training"])
app.include_router(results.router, prefix="/api", tags=["Results"])
app.include_router(predict.router, prefix="/api", tags=["Prediction"])
app.include_router(drift.router, prefix="/api", tags=["Drift Detection"])


# ── Startup ──────────────────────────────────────────────────────────────
@app.on_event("startup")
def startup():
    """Create database tables on startup."""
    Base.metadata.create_all(bind=engine)
    logger.info("Database tables created / verified.")
    logger.info("Multi-Agent AutoML System is running!")


@app.get("/")
def root():
    return {
        "name": "Multi-Agent AutoML System",
        "version": "1.0.0",
        "endpoints": [
            "POST /api/upload-dataset",
            "POST /api/train",
            "GET /api/results",
            "GET /api/results/{run_id}",
            "POST /api/predict",
            "POST /api/check-drift",
            "GET /api/drift-logs",
            "GET /api/download-report/{run_id}",
        ],
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8003)
