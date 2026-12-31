# Industrial Guardian

Industrial Guardian is an industrial monitoring and decision-support platform. It brings camera analysis, PPE screening, device/sensor telemetry, rule-based anomaly detection, incident workflows and a live operations dashboard into one application.

> **Safety boundary:** This software is not a certified safety system. It must not replace certified fire detection, emergency alarms, emergency stops, machine guarding, evacuation systems or site procedures. AI results are advisory and require site-specific validation and operator review.

## Final product scope

1. **PPE intelligence:** a pluggable ONNX detector integration for the supported classes in its checkpoint; unobserved/unsupported PPE remains unknown, not compliant.
2. **Fire and smoke:** capability reserved in the architecture, but no validated trained fire/smoke detector is included. No colour heuristic is treated as a fire alarm.
3. **Worker falls:** the referenced PPE checkpoint has a single-frame fall class; temporal fall tracking and site validation are still required.
4. **Restricted zones:** zone configuration and management are present; camera-to-zone geometry/tracking must be completed and validated before claiming automatic detection.
5. **OpenCV:** image decoding/preprocessing and vision pipeline support.
6. **IoT monitoring:** backend device/sensor ingestion and ESP32 example firmware; physical commissioning is site-dependent.
7. **Machine-learning anomaly detection:** offline IsolationForest training utility; production live inference is not connected. Current live alerts use statistical/rate-of-change rules.
8. **Predictive maintenance:** not implemented; requires labelled fault histories, asset context and validated models.
9. **Camera/sensor fusion:** conservative event correlation rules; site-specific calibration and failure-mode testing required.
10. **Intelligent alerts:** alert/hazard generation, severity logic, event deduplication/cooldowns and operator workflows.
11. **Incident management:** incident, alert, audit, access, worker, device, sensor and camera workflows.
12. **Premium dashboard:** responsive React dashboard with live status, capability transparency, camera analysis, sensors, alerts, incidents and restricted-zone configuration.

The dashboard intentionally reports unavailable/unvalidated capabilities instead of fabricating activity or model readiness.

## Architecture

- `frontend/` — React, TypeScript, Vite, Tailwind and Recharts.
- Root `src/` — canonical Node.js/Express/TypeScript backend, Prisma and Socket.IO.
- `prisma/` — PostgreSQL schema and seed entry point.
- `ai-service/` — Python FastAPI, OpenCV preprocessing and replaceable ONNX detector.
- `ml/` — offline vision dataset audit/training/evaluation and sensor anomaly training utilities.
- `datasets/` — dataset source catalogue and provenance register. This is a research register, not a bundled image dataset.
- `hardware-integration/` — ESP32 firmware examples and camera/sensor test clients.
- `docker-compose.production.yml` — production-oriented self-hosted stack.

## Local development

Requirements: Node.js 24 (matches the backend package engine), npm, Python 3.11+, and PostgreSQL. Docker Compose is the simplest route for the application services.

### Development Compose

```bash
cp .env.example .env
# Set a unique JWT_SECRET (32+ random characters) in .env.
docker compose up --build
```

The development Compose file exposes the dashboard at `http://localhost:5173`, API at `http://localhost:4000`, and AI service at `http://localhost:8001`. It defaults to the explicitly degraded OpenCV heuristic backend so the development stack can start without model weights; this mode is not a safety detector. It uses a local development database password and must not be exposed directly to the public internet. No default administrator password is provided; create an administrator through the supported admin provisioning flow or a secure database provisioning procedure.

### Run tests

```bash
# AI service
cd ai-service
python -m pip install -r requirements.txt
python -m pytest -q tests
cd ..

# Backend unit tests
npm ci
npm test

# Frontend production build
cd frontend
npm ci
npm run build
```

Backend integration tests require a disposable PostgreSQL database. See `backend/tests/integration/` and the test configuration before running them.

## AI model and dataset status

No third-party image dataset or trained checkpoint is bundled. The existing PPE model downloader points to a published SafetyVision ONNX checkpoint whose model card identifies AGPL-3.0. Review the exact model card, weights and licence obligations before any proprietary/commercial deployment. If the weights are absent, production Compose intentionally fails visibly when configured for `MODEL_BACKEND=yolo`; do not silently substitute heuristic detections for safety decisions.

The dataset catalogue contains candidate sources and licensing caveats. Public availability is not proof that every embedded image is cleared for commercial training. Review source lineage, image-level rights, attribution, labels, duplicates and split leakage before training. Non-commercial datasets must not be used for commercial training without separate permission.

### Download the referenced PPE checkpoint

In a network-enabled environment, after reviewing its licence:

```bash
cd ai-service
python -m pip install -r requirements.txt
python scripts/get_model.py
```

The expected path is `ai-service/models/model.onnx`. Set `MODEL_BACKEND=yolo` only after confirming the weights and licence. The checkpoint does not provide validated fire/smoke, safety-shoe or temporal fall detection.

### Dataset audit and model training

Training requires rights-cleared, correctly labelled data and a compatible PyTorch/Ultralytics installation. The training stack's own licence must also be reviewed.

```bash
python -m pip install -r ml/vision/requirements-training.txt
python ml/vision/validate_dataset.py path/to/data.yaml
python ml/vision/audit_dataset.py path/to/data.yaml --report datasets/audit-report.json
python ml/vision/train_detector.py --data path/to/data.yaml --epochs 100 --imgsz 640 --batch 8
```

Evaluate only on an independent site/camera/time-held-out dataset. Report per-class precision, recall, mAP, false-negative rate and confidence intervals. Training completion alone is not an acceptance result. Follow `ml/vision/TRAINING-AND-VALIDATION.md`.

## Production-oriented self-hosted deployment

1. Obtain a server with Docker Engine and Docker Compose, persistent storage and adequate CPU/GPU resources for the selected inference workload.
2. Copy `.env.example` to `.env` and replace every placeholder with unique secrets. Never commit `.env`.
3. Set `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `JWT_SECRET` (32+ random characters), `FRONTEND_URL`, `API_PORT` and `WEB_PORT`.
4. Resolve model and dataset licences. Place a reviewed model at `ai-service/models/model.onnx` and explicitly set `MODEL_BACKEND=yolo` in `.env`. Production Compose defaults to YOLO if the variable is unset; a missing model should fail visibly.
5. Start the stack:

```bash
docker compose -f docker-compose.production.yml --env-file .env up --build -d
```

6. Put TLS/reverse proxy and appropriate access controls in front of the public frontend/API. Keep PostgreSQL and AI service private. Configure backups, retention, monitoring, log rotation and restore drills.
7. Run the acceptance checklist in `DEPLOYMENT-READINESS.md` before any supervised pilot.

Cloud deployment cannot be completed from source alone: it requires a hosting account, DNS/domain, secret values, database/storage resources, billing and site configuration. Never paste secrets into chat.

## Hardware commissioning

Use the calibration sketch first. Calibrate each sensor against an appropriate reference, document units and sample rates, and test power/network loss, clock drift, duplicate/out-of-order readings and restart recovery. Example ESP32 firmware is not proof of a commissioned sensor installation.

## Release acceptance boundary

This source package is an engineering release candidate. AI weights, third-party datasets, real factory data and physical hardware are not included. No claim of universal hazard coverage, a particular real-world accuracy, certification or production validation is made. See `FINAL-RELEASE-STATUS.md` for the exact status and remaining gates.


## Demo simulations

The Settings page exposes individual demo scenarios and **Run All Simulations**. These endpoints require an authenticated ADMIN and are disabled unless `DEMO_MODE_ENABLED=true` is set in the backend environment. Keep the setting `false` in production unless you intentionally want to generate clearly labelled demo records in that production database. After changing the environment variable, restart or redeploy the backend and reload Settings. Demo seeding creates demo devices, cameras, sensors and a demo worker record; it does not create staff login accounts.


## Deployment note: demo simulations and hardware page

The Settings simulation controls call the authenticated `/api/demo/*` endpoints. Set `DEMO_MODE_ENABLED=true` in the Vercel project environment used by the API function (Production, and Preview if testing Preview), then redeploy. The UI keeps simulation buttons clickable so a disabled backend returns its actual error instead of silently disabling the controls. Use demo mode only in a controlled test environment; generated records are marked as demo data.

The Hardware Centre loads devices from `/api/devices` and controller diagnostics from `/api/v1/hardware/:deviceId/diagnostics`. If a controller has no diagnostics yet, the page now safely displays an empty state rather than crashing. A page-level error boundary also displays an actionable error instead of a blank screen.


## Hardware integration

See [`hardware-integration/README.md`](hardware-integration/README.md) for the ESP32 setup, sensor registration, RTSP camera bridge, calibration cautions and commissioning checklist.
