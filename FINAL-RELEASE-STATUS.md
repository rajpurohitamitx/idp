# Industrial Guardian — Final Engineering Release Status

## Product target

A single industrial decision-support platform that receives camera frames and sensor telemetry, runs available vision/statistical analysis, correlates events conservatively, creates operator-reviewable alerts/incidents, and presents the current state in a responsive dashboard.

## Implemented in this source package

- React/TypeScript dashboard, navigation, camera/image analysis, sensor/device views, alerts, incidents, workers, access events, analytics, settings and restricted-zone configuration.
- Express/TypeScript API, Prisma/PostgreSQL schema, authentication middleware, audit utilities, device and sensor ingestion, image ingestion, alert/incident services and Socket.IO updates.
- Separate FastAPI AI service with image validation, OpenCV preprocessing, pluggable detector construction, ONNX Runtime inference path and capability/health reporting.
- YOLOv8-style ONNX output decoding, letterbox preprocessing and mapping of supported SafetyVision classes.
- PPE assessment that treats unsupported or unobserved items as unknown rather than compliant.
- Entry PPE flow that records the AI assessment but requires a human operator decision; no automatic gate approval/denial is made from the unvalidated model.
- Statistical sensor anomaly/rate-of-change rules and conservative camera/sensor event correlation.
- Offline sensor anomaly training utility and vision dataset audit, validation, training and evaluation utilities.
- ESP32 sensor/camera firmware examples, calibration sketch and Python camera/hardware test clients.
- Dockerfiles and development/production Compose configurations.
- Premium responsive dashboard with live AI capability transparency and non-simulated empty/error states.

## Capability truth table

| Target capability | Actual state in this package |
|---|---|
| PPE intelligence | ONNX integration and class mapping exist. Referenced checkpoint is not bundled; real-site accuracy is unvalidated. |
| Fire detection | No validated trained fire detector included. |
| Smoke detection | No validated trained smoke detector included. |
| Worker fall detection | Referenced PPE model exposes a single-frame fall class; temporal fall tracking and site validation are incomplete. |
| Restricted-zone detection | Zone configuration UI/API exists; camera tracking and geometric intrusion detection are not complete/validated. |
| OpenCV | Image decode/preprocessing is integrated; it is not a substitute for a trained hazard detector. |
| Real-time IoT | Backend ingestion and example firmware exist; physical hardware commissioning is outstanding. |
| ML anomaly detection | Offline training utility exists; trained inference is not connected to live alerting. Live rules are statistical/rate-of-change based. |
| Predictive maintenance | Not implemented. |
| Camera/sensor fusion | Conservative correlation logic exists; site validation is outstanding. |
| Intelligent alerts | Alert/hazard/incident workflows and rule-based severity are implemented; operational validation is outstanding. |
| Incident management | API and dashboard workflows are implemented; real-site workflow acceptance is outstanding. |
| Premium dashboard | Implemented as a responsive frontend; full production build must pass in a network-enabled build environment. |

## Data and model inventory

- `datasets/catalog.json` is a candidate-source research catalogue, not a record of downloaded data.
- `datasets/provenance.json` is intentionally empty because no third-party dataset was downloaded into this build environment.
- No newly trained weights are bundled. Synthetic smoke-test artifacts were discarded.
- The referenced SafetyVision ONNX weights are not bundled. Its model card identifies AGPL-3.0; confirm the exact current licence and obligations before use.
- Candidate dataset licences and embedded-image provenance must be checked source-by-source and image-by-image where applicable. Publicly downloadable does not mean commercially reusable.

## Checks performed in the available workspace

- AI service tests: 11 passed in the final workspace run.
- Python compilation: passed for `ai-service/` and `ml/`.
- Vision dataset audit, training, evaluation and Hugging Face downloader CLI help: passed.
- TypeScript/TSX syntax transpilation: passed for 196 source/test files. This is a syntax check, not a full dependency-aware typecheck or production build.
- Frontend build script syntax check: passed; it now fails the release build if frontend installation/build fails instead of silently publishing an API-only placeholder.
- Synthetic dataset audit/leakage and sensor anomaly smoke tests passed in the preceding engineering pass; synthetic artifacts were discarded.
- ZIP integrity: verified during packaging.

## Checks not performed

- No third-party dataset download or new model training; network/DNS access to external repositories was unavailable.
- No real ONNX inference because the model weights are absent and ONNX Runtime is not installed in this workspace.
- No complete frontend/backend dependency install or production build; package registry access and/or dependencies were unavailable.
- No Docker image build or Compose deployment; Docker was unavailable.
- No PostgreSQL migration/restore/load test, cloud deployment, ESP32 flashing, physical sensor calibration or factory camera test.
- No measured accuracy, false-negative rate, false-positive rate or safety certification.

## Safety and production acceptance gates

Before a factory pilot: obtain rights-cleared datasets and model weights; inspect labels and image provenance; train separate task-appropriate models; test on site-separated held-out data; measure per-class precision/recall and false-negative rates; validate camera angles, distances, lighting, occlusion and PPE variants; run shadow mode with human-reviewed ground truth; calibrate sensors against traceable references; test offline/restart/clock-drift/duplicate-message cases; conduct security, load and backup/restore tests; and obtain independent site safety approval.

Do not use this platform to control emergency stops, evacuation, certified fire alarms, machine guarding or autonomous access decisions. Until all acceptance gates pass, describe it as an experimental monitoring and decision-support platform.

## Hardware onboarding and UI interaction follow-up

- Hardware Centre now has an in-product connection guide and a clear route to register the first controller.
- Device registration offers ESP32, sensor-controller, industrial gateway and RFID-reader types. Sensors can be registered as individual channels under a controller; cameras are separately registered with optional stream URL and entry-camera flag.
- Added `HARDWARE-CONNECTION-GUIDE.md` covering recommended topology, pairing-code claim flow, calibration, network camera separation, roles and safety boundaries.
- Added an administrator-only Users & Roles page for creating staff accounts, changing roles and deactivating accounts. Supported roles are ADMIN, SUPERVISOR and OPERATOR.
- Topbar search now opens a keyboard-accessible page navigator (Ctrl/Cmd+K); notification button navigates to Alerts.
- Camera capture, alert actions and incident resolution now provide visible success/error feedback instead of silently failing.
- These are software/UI improvements only. No physical ESP32, sensor, camera or factory network has been connected or commissioned in this environment. The example ESP32 firmware still requires device-specific wiring, calibration and secure provisioning.

## Hardware onboarding and UI interaction follow-up

- Hardware Centre now has an in-product connection guide and a clear route to register the first controller.
- Device registration offers ESP32, sensor-controller, industrial gateway and RFID-reader types. Sensors can be registered as individual channels under a controller; cameras are separately registered with optional stream URL and entry-camera flag.
- Added `HARDWARE-CONNECTION-GUIDE.md` covering recommended topology, pairing-code claim flow, calibration, network camera separation, roles and safety boundaries.
- Added an administrator-only Users & Roles page for creating staff accounts, changing roles and deactivating accounts. Supported roles are ADMIN, SUPERVISOR and OPERATOR.
- Topbar search now opens a keyboard-accessible page navigator (Ctrl/Cmd+K); notification button navigates to Alerts.
- Camera capture, alert actions and incident resolution now provide visible success/error feedback instead of silently failing.
- These are software/UI improvements only. No physical ESP32, sensor, camera or factory network has been connected or commissioned in this environment. The example ESP32 firmware still requires device-specific wiring, calibration and secure provisioning.

## Demo simulation reliability repair (latest source update)

- Each demo action now ensures its own idempotent demo fixture exists; individual buttons no longer depend on the operator having run Seed Demo Data first.
- PPE simulation no longer depends on filesystem/object-storage image writes. It creates an explicitly synthetic PPE check and hazard/alert/incident records without claiming a real image or AI inference.
- Fusion simulation creates demo-marked sensor telemetry and camera evidence in the same configured location/time window, then exercises the existing hazard correlation service.
- RFID access simulation marks its access log as demo data. Heartbeat simulation marks the demo controller and emitted event as synthetic.
- Run All now continues through all scenarios and reports success/failure per step rather than stopping silently at the first failure.
- API errors now distinguish common database schema mismatch, database unavailable, record conflict and validation failures. Vercel server logs still need to be checked for any remaining unclassified runtime exception.

Validation for this source update: ZIP integrity and TypeScript/TSX syntax transpilation passed. Full dependency-backed TypeScript typecheck, frontend/backend production build, live Vercel API tests, and real hardware commissioning have not been run in this environment.
