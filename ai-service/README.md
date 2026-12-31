# Industrial Guardian AI service

FastAPI + OpenCV inference service. It exposes `GET /health` and `POST /analyze` (multipart `image`, optional `imageId`).

## Backends

- `MODEL_BACKEND=heuristic`: OpenCV/HOG and colour heuristics. Runs without weights; **not a trained detector** and must not be treated as reliable PPE/fire detection.
- `MODEL_BACKEND=yolo`: ONNX Runtime with the 13-class SafetyVision YOLOv8 PPE model. Download it with `python scripts/get_model.py`; the file is written to `models/model.onnx`. This model detects person, hardhat/no-hardhat, safety vest/no-safety-vest, gloves/no-gloves, goggles/no-goggles, mask/no-mask, fall-detected and no-harness. It does not detect safety shoes. Fire and smoke are explicitly unavailable in this model; colour heuristics are not emitted as detections.

The published weights are AGPL-3.0. Before proprietary or commercial deployment, review the license obligations and obtain appropriate legal/licensing advice. See the model card: https://huggingface.co/ayushgupta7777/safetyvision-yolov8 and Ultralytics licensing: https://www.ultralytics.com/license.

## Dataset acquisition

For the public Cognisight PPE candidate (dataset card declares CC BY 4.0; 16,014 labelled objects across six classes), install `ml/vision/requirements-training.txt` and run `python ml/vision/download_hf_ppe.py --confirm-license --extract`. This is a candidate dataset, not a rights or accuracy guarantee. Keep the original archive and generated manifest. See `datasets/catalog.json`.

## Local setup

```bash
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python scripts/get_model.py
# Set MODEL_BACKEND=yolo in .env after the model is downloaded
uvicorn app.main:app --host 0.0.0.0 --port 8001
```

Open `http://localhost:8001/docs`. Run tests with `pytest -q`.

## Deployment requirements

Deploy this as a persistent container/service with at least 1–2 CPU cores and enough memory for ONNX Runtime; do not use a short-lived serverless function for sustained camera streams. Mount or bake `models/model.onnx` into the container image. Set `MODEL_BACKEND=yolo`, `MODEL_PATH=/app/models`, and restrict `CORS_ORIGINS` to the actual frontend/backend origins. Keep the AI service private behind the backend or an authenticated network gateway; do not expose `/analyze` publicly without authentication and rate limits.

## Capability boundaries

`GET /health` returns a capability map. The current 13-class model is PPE-focused and includes a fall-detected class, but does not provide fire/smoke or safety-shoe detection. The OpenCV/HOG fallback is degraded and its PPE colour heuristics must not be used for access decisions or automated hazard creation. PPE compliance is fail-closed: unknown required items produce `UNKNOWN`, not `COMPLIANT`.

## Safety validation

This is decision support, not a certified safety system. Validate precision/recall on representative site images, camera angles, PPE colours, lighting and local workwear before operational use. Keep human review for all incidents. Do not use a single missed or detected frame to make disciplinary, access-denial, insurance or life-safety decisions. Fire/smoke detection is not implemented in this AI service. Use independently certified fire detection equipment; never rely on this platform for fire alarm or evacuation decisions.
