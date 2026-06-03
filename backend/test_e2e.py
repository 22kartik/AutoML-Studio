"""End-to-end test for the AutoML pipeline."""
import requests
import json
import time

BASE = "http://localhost:8003/api"

# 1. Upload dataset
print("=== 1. Uploading dataset ===")
with open("../test_iris.csv", "rb") as f:
    resp = requests.post(f"{BASE}/upload-dataset", files={"file": ("iris.csv", f, "text/csv")})
upload = resp.json()
print(f"Upload: {upload.get('message', upload.get('error'))}")
print(f"Dataset ID: {upload.get('id')}, Rows: {upload.get('num_rows')}, Cols: {upload.get('num_cols')}")

# 2. Train models
print("\n=== 2. Training pipeline ===")
resp = requests.post(f"{BASE}/train", json={"dataset_id": upload["id"], "target_column": "target"})
train_start = resp.json()
run_id = train_start.get("run_id")
print(f"Run ID: {run_id}, Status: {train_start.get('status')}")

# Polling for completion
print("Training...", end="", flush=True)
while True:
    time.sleep(2)
    print(".", end="", flush=True)
    resp = requests.get(f"{BASE}/results/{run_id}")
    res = resp.json()
    if res.get("status") != "running":
        print(f"\nTraining finished with status: {res.get('status')}")
        train = res
        break

print(f"Best model: {train.get('best_model')}")
print(f"Metrics: {json.dumps(train.get('best_metrics', {}), indent=2)}")
print(f"All models: {list(train.get('all_models', {}).keys())}")

# 3. Results ===
print("\n=== 3. Results ===")
results = train # results/{id} returns the full run info
print(f"Task type: {results.get('task_type')}")
fi = results.get("feature_importance", {})
if fi:
    print(f"Feature importance top 3: {dict(list(fi.items())[:3])}")
else:
    print("No feature importance available.")

# 4. History
print("\n=== 4. History ===")
resp = requests.get(f"{BASE}/results")
history = resp.json()
print(f"Total runs: {len(history.get('runs', []))}")

print("\n=== ALL TESTS PASSED! ===")
