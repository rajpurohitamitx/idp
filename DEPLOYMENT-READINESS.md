# Industrial Guardian — production deployment checklist

## Important status

This repository can be built and self-hosted, but it is **not honestly certifiable as a production life-safety system yet**. No representative site dataset, camera installation, sensor calibration, real device telemetry, failover test, penetration test, or operational acceptance test was supplied with the source archive. A passing unit test is not proof of detection accuracy.

## AI model

1. Review the SafetyVision model card and AGPL-3.0 terms before use: https://huggingface.co/ayushgupta7777/safetyvision-yolov8.
2. If the AGPL obligations do not fit the intended distribution, do not deploy those weights in a proprietary/commercial product without obtaining appropriate licensing. Choose a permissively licensed model only after checking its actual training-data and weight terms.
3. Download weights locally: `cd ai-service && pip install -r requirements.txt && python scripts/get_model.py`.
4. Confirm `ai-service/models/model.onnx` exists. Set `MODEL_BACKEND=yolo` and `MODEL_PATH=/app/models` in deployment.
5. Validate on labelled images from the actual site. Measure per-class precision, recall, false-negative rate, false-positive rate, and performance by lighting, camera angle, distance, PPE colour and occlusion. Set thresholds from that evaluation, not guesswork.

The referenced model has 13 classes: fall-detected, gloves/no-gloves, goggles/no-goggles, hardhat/no-hardhat, mask/no-mask, no-safety-vest, no-harness, person and safety vest. It does not detect safety shoes. The current live inference path does not emit fire/smoke detections because no validated trained fire/smoke model is included. Do not treat this application as a fire alarm.

## Local production-like deployment

1. Copy `.env.example` to `.env` and set strong unique secrets. Never commit `.env`.
2. Set `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `JWT_SECRET` (32+ random characters), and `FRONTEND_URL` in `.env`.
3. Install the model as above and set `MODEL_BACKEND=yolo` only after confirming the license is suitable.
4. Start: `docker compose -f docker-compose.production.yml --env-file .env up --build -d`.
5. Verify frontend, backend health, `/api-docs`, and AI `/health` from inside the private network. The AI service and database are intentionally not published to the host.
6. Configure TLS/reverse proxy, DNS, firewall, backups, restore tests, monitoring, log retention and alert routing before exposing it to the internet.

## Required real-world acceptance tests

- Test each PPE class with labelled positive and negative images, multiple workers, distances, lighting, occlusion and camera viewpoints.
- Keep certified fire/smoke detection independent. A future vision model must be separately validated and must not replace certified detectors.
- Calibrate every sensor against a traceable reference; record units, ranges, sample rates and fault behaviour.
- Test device disconnect/reconnect, delayed/duplicate/out-of-order readings, clock drift, invalid payloads, network outage and power loss.
- Verify alerts, acknowledgement, escalation, deduplication, cooldown and recovery with the actual operators.
- Run backup restore, security review, load test and a supervised pilot before production acceptance.

## ML anomaly detection

`ml/train_anomaly.py` is an offline trainer. It requires at least 2,000 real, non-demo NORMAL readings per sensor and writes `.joblib` artifacts plus a manifest. It is not currently wired into the live backend alert engine. Do not claim live ML anomaly alerts until a separately reviewed inference service, model versioning, drift monitoring, alert calibration and rollback path are implemented and tested.

## What cannot be completed from this ZIP alone

- Cloud deployment and DNS/TLS: requires your hosting account and credentials.
- Real trained anomaly models: requires your site's sensor readings and calibration metadata.
- Site-specific camera model validation/fine-tuning: requires labelled images/video from your cameras and permission to use them.
- Hardware commissioning: requires the exact ESP32 board, sensors, wiring, power supply and physical calibration.
- Safety certification and operational approval: requires qualified safety professionals and applicable local standards.

Never send passwords, API keys, database URLs or private tokens in chat. Enter them directly in your hosting provider's secret manager.
