# Industrial Guardian — hardware connection guide

## Recommended architecture

Use **one ESP32 / industrial IoT gateway per machine, electrical panel, or physically grouped sensor cluster**. Connect compatible low-voltage sensors to that controller. Register each sensor as an individual channel in Industrial Guardian so it can have its own ID, unit, calibration and warning/critical thresholds.

Do not buy one ESP32 for every sensor by default. The correct count depends on cable lengths, electrical noise, sensor interfaces, sampling rates, enclosure/IP rating and the number of available GPIO/ADC/I2C/SPI/RS-485 channels. Use an industrial gateway or PLC interface where 24V industrial signals, 4–20mA, Modbus/RS-485, isolation or certified hardware are required. Never connect industrial voltages directly to ESP32 pins.

Network cameras connect directly over Ethernet/Wi-Fi to the camera/network infrastructure and are registered separately in the Cameras page. They do not connect through an ESP32 sensor controller.

## Provisioning flow

1. In **Devices**, create a controller with a unique device ID (example `ESP32-LINE1-01`), type `ESP32` or `SENSOR_CONTROLLER`, and a location.
2. For first-time setup, copy the one-time `deviceToken` displayed by the Add Controller form into the example firmware together with Wi-Fi settings, backend base URL and device ID, then flash the board. Store the token securely; it is shown only once.
3. To rotate credentials or re-pair later, generate a pairing code in **Hardware Centre**. This invalidates the existing token. Claim the code by POSTing JSON `{ "deviceId": "ESP32-LINE1-01", "code": "<pairing-code>" }` to `/api/v1/hardware/claim`. The response contains the replacement device token. Put the replacement token in the firmware and reflash/reprovision the board. The example currently expects a token in firmware; it does not automatically claim the pairing code. Do not commit tokens to source control or share them in screenshots.
4. Register each physical sensor under the controller in **Devices**. Assign unique sensor IDs (for example `GAS-L1-01`, `TEMP-L1-01`), correct type/unit and thresholds based on the sensor datasheet and site risk assessment.
5. Calibrate each sensor against a traceable/known reference. Verify live readings, heartbeat, signal strength and offline alerts in Hardware Centre / Sensors.
6. Test disconnection, reconnection, bad readings, sensor faults and alert routing before operational use.

## Roles

- **ADMIN**: facility configuration, account management, device provisioning/pairing and system administration.
- **SUPERVISOR**: operational oversight, alert and incident response, monitoring.
- **OPERATOR**: day-to-day monitoring and operational recording.

The API remains the permission boundary. UI hiding is not security. Create named accounts for each person; do not share the administrator login. The Users & Roles page is visible to administrators only.

## Safety boundary

Industrial Guardian is decision-support. It must not replace certified fire/gas detection, emergency stops, machine interlocks, statutory alarms or safety PLCs. Do not use an ESP32 prototype as a safety-rated controller. Commission hardware with qualified personnel and follow manufacturer wiring, isolation, grounding and enclosure requirements.
