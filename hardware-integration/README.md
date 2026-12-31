# Industrial Guardian — hardware connection quick start

This is the practical setup path for a first real prototype. Hardware reports measurements; the backend applies calibration, thresholds, persistence, anomaly checks and hazard correlation. Never use this prototype as a replacement for certified alarms, safety PLCs, emergency stops or statutory protection systems.

## A. Connect an ESP32 sensor controller

1. In the Admin dashboard open **Hardware Centre → Register controller**.
2. Select **ESP32 sensor controller**, enter a unique ID such as `ESP32-LINE1`, name and location, then register it.
3. Copy the one-time `igd_...` device token immediately. The server stores only its hash; it cannot show the token again. Do not commit it to GitHub or send it to anyone.
4. Under **Add a sensor**, select that controller and register each physical sensor. Example IDs: `GAS-LINE1` (type GAS, unit mV) and `TEMP-LINE1` (type TEMPERATURE, unit C).
5. Open `hardware-integration/esp32/sensor_controller/sensor_controller.ino` in Arduino IDE. Install ArduinoJson 6.x and select the correct ESP32 board/COM port.
6. Enter Wi-Fi SSID/password, the backend base URL (without `/api`), device ID and device token. Paste a trusted root CA PEM into `ROOT_CA_CERT` for HTTPS. For local lab testing only, a reachable `http://<LAN-IP>:4000` backend can be used.
7. Make sure the sensor IDs in the sketch exactly match those registered in the dashboard. Set enable flags and pin numbers for the actual modules. Upload and open Serial Monitor at 115200 baud.
8. Confirm the device changes to **ONLINE**, its heartbeat timestamp updates, and readings appear under Sensors & telemetry / Hardware Centre.

### Sensor wiring and calibration cautions

- The sketch is an example for an ESP32 Dev Module, one analog gas/smoke module output and an LM35 temperature sensor. Pin assignments and voltage ranges must be checked against the exact board and sensor datasheets.
- ESP32 GPIO/ADC inputs are not 5V tolerant. Use a correctly designed voltage divider or signal-conditioning module for any sensor output that can exceed the ESP32 ADC input range. Do not connect mains or industrial 24V signals directly.
- Gas modules need warm-up, correct gas-specific calibration and environmental compensation. The example reports analog millivolts, not certified ppm. Do not label millivolts as ppm or use prototype thresholds as personnel-protection limits.
- The LM35 example assumes 10mV/°C and a correctly wired sensor. Replace the example if using a different temperature sensor.
- Do not connect an ACS712/current module to mains wiring as a casual prototype. Use a properly rated, isolated current transducer or industrial meter/gateway. AC current requires correct RMS measurement.
- Set `GAS_OFFSET_MV`, `GAS_SCALE`, `TEMP_OFFSET_C` and `TEMP_SCALE` only after calibration against a suitable reference. The backend uses `(raw - offset) * scale`.

## B. Connect an RTSP / network IP camera

An RTSP URL saved in the dashboard is inventory/configuration only; the web backend does not automatically pull the stream. To send frames into the AI image pipeline:

1. Register a **Camera / ESP32-CAM gateway** device under Hardware Centre and securely copy its one-time device token.
2. Register the camera and select that gateway in the camera controller dropdown. Enter the camera ID and RTSP URL.
3. On a PC or edge gateway on the same LAN as the camera, install Python 3, then `pip install opencv-python requests`.
4. Set environment variables `IG_DEVICE_TOKEN` and `IG_RTSP_URL` locally (do not put credentials in source code), then run:

   `python hardware-integration/camera/rtsp_camera_bridge.py --backend https://YOUR-DOMAIN --device-id CAMERA-GW-01 --camera-id CAM-LINE1`

The bridge reads frames locally, uploads snapshots over HTTPS, and sends camera heartbeats. Use a dedicated restricted camera account; avoid exposing RTSP credentials in logs or public repos. This is periodic frame analysis, not guaranteed continuous video recording.

## B2. ESP32-S2 / RFID prototype

An optional ESP32-S2 example is available at `hardware-integration/esp32s2_node/esp32s2_node.ino`. It demonstrates analog millivolt readings, RFID events and device commands. It requires the MFRC522 library and ArduinoJson 7.x, and its GPIO map is board-specific. Replace its placeholder Wi-Fi, backend, device ID, pairing code and trusted root CA certificate. Register all four sensor IDs exactly as shown in the sketch before using its sensor batch. Treat all analog channels as raw millivolts until each attached sensor has a validated conversion and calibration. Do not use the example keypad as secure access control.

## C. What the dashboard status means

- **Controller ONLINE**: the device token authenticated and a heartbeat was received within the configured timeout.
- **Sensor ONLINE / last reading**: the backend accepted a reading for that registered sensor. If it stays blank, check sensor ID spelling, controller association, unit, Serial Monitor HTTP errors and API URL.
- **Camera ONLINE**: the bridge/device successfully sent a camera heartbeat. A stored RTSP URL alone does not make it online.
- **No readings**: verify that each sensor ID in firmware exactly matches the sensor record and that the controller token belongs to the selected controller.

## D. Communication contract

- Heartbeat: `POST /api/devices/heartbeat`
- Sensor batch: `POST /api/v1/sensors/readings`
- Device command poll: `GET /api/devices/:deviceId/commands`
- Command acknowledgement: `POST /api/devices/commands/ack`
- Camera frame: `POST /api/images/analyze`
- Camera heartbeat: `POST /api/cameras/:cameraId/heartbeat`

All device requests use `Authorization: Bearer <device token>`. Batch events carry unique `eventId` values for duplicate protection. ESP32 RAM buffering is limited and is not persistent through power loss; use an industrial gateway with durable store-and-forward for production.

## E. Quick connection test from a laptop

Before flashing the ESP32, you can verify the registered device token and backend route from a computer with Python `requests` installed:

`python hardware-integration/tools/check_device_connection.py --backend https://YOUR-DOMAIN --device-id ESP32-LINE1`

To also submit a test reading for an already registered sensor (choose a safe test value in that sensor's configured unit):

`python hardware-integration/tools/check_device_connection.py --backend https://YOUR-DOMAIN --device-id ESP32-LINE1 --sensor-id GAS-LINE1 --value 120 --unit mV`

Set `IG_DEVICE_TOKEN` in your local terminal environment or pass `--token`. Do not paste the token into a shared terminal screenshot or public repository.

## E. Commissioning checklist

- Verify sensor datasheets, pinout, power, isolation and enclosure rating.
- Verify units and calibrate every sensor against a suitable reference.
- Confirm actual readings and timestamps in the dashboard.
- Test Wi-Fi loss/recovery, device offline alerts, backend outage and token rotation.
- Set warning/critical thresholds through a documented site risk assessment.
- Validate false-positive and false-negative rates at the site before operational use.
- Keep certified fire/gas alarms, emergency stops and safety PLCs independent.
