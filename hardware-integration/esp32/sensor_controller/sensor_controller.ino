/*
 * Industrial Guardian ESP32 sensor gateway — prototype firmware.
 *
 * Hardware sends measurements only. Thresholds, anomaly analysis and hazard
 * decisions remain in the backend. Register every sensor ID in Hardware Centre
 * and use the exact same IDs below.
 *
 * Required Arduino libraries: ArduinoJson 6.x (WiFi, HTTPClient, time are ESP32 core).
 * Board: ESP32 Dev Module. Verify pins and voltage levels for your exact board.
 */
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include <time.h>
#include <math.h>

// -------------------------- SET THESE VALUES -------------------------------
const char* WIFI_SSID = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
// Local test: http://192.168.1.50:4000   |   deployed API: https://your-domain.vercel.app
// Do not add /api at the end; firmware adds API paths itself.
const char* BACKEND_URL = "https://YOUR-VERCEL-DOMAIN";
const char* DEVICE_ID = "ESP32-LINE1";
const char* DEVICE_TOKEN = "igd_PASTE_TOKEN_FROM_HARDWARE_CENTRE";

// For HTTPS, paste the trusted root CA certificate for your backend host here.
// Keep blank only when BACKEND_URL is http:// on a trusted local test network.
// Never enable insecure TLS for a real deployment.
static const char ROOT_CA_CERT[] PROGMEM = R"CERT(
PASTE_TRUSTED_ROOT_CA_PEM_HERE
)CERT";

// Sensor IDs must exactly match IDs registered in Hardware Centre.
const char* GAS_SENSOR_ID = "GAS-LINE1";       // Register type GAS, unit mV
const char* TEMP_SENSOR_ID = "TEMP-LINE1";     // Register type TEMPERATURE, unit C
const bool ENABLE_GAS_SENSOR = true;
const bool ENABLE_TEMP_SENSOR = true;

// Example pins only. Confirm your ESP32 board pinout before wiring.
const int GAS_ANALOG_PIN = 34;       // ADC1 input-only pin
const int TEMP_LM35_PIN = 35;        // LM35 analog output; use a proper ADC-safe circuit
const int STATUS_LED_PIN = 2;        // Many dev boards have onboard LED on GPIO 2
const int BUZZER_PIN = -1;           // Set to a safe GPIO if a low-voltage buzzer driver is fitted
const bool BUZZER_ACTIVE_HIGH = true;

// Per-sensor calibration: calibrated = (raw - offset) * scale.
// These are placeholders. Calibrate against a traceable reference before use.
const float GAS_OFFSET_MV = 0.0f;
const float GAS_SCALE = 1.0f;
const float TEMP_OFFSET_C = 0.0f;
const float TEMP_SCALE = 1.0f;

const unsigned long HEARTBEAT_INTERVAL_MS = 30000;
const unsigned long SENSOR_UPLOAD_INTERVAL_MS = 5000;
const unsigned long COMMAND_POLL_INTERVAL_MS = 3000;
const int MAX_BUFFERED_READINGS = 40;
// ---------------------------------------------------------------------------

WiFiClientSecure secureClient;
struct BufferedReading { String sensorId; String sensorType; float value; String unit; time_t ts; String eventId; };
BufferedReading bufferReadings[MAX_BUFFERED_READINGS];
int bufferedCount = 0;
unsigned long lastHeartbeat = 0, lastUpload = 0, lastCommandPoll = 0, eventCounter = 0;

String apiUrl(const String& path) { String base(BACKEND_URL); while (base.endsWith("/")) base.remove(base.length()-1); return base + path; }
String isoNow() {
  time_t now = time(nullptr);
  if (now < 1700000000) return "";
  struct tm t; gmtime_r(&now, &t); char b[25]; strftime(b, sizeof(b), "%Y-%m-%dT%H:%M:%SZ", &t); return String(b);
}
String nextEventId() { return String("IG-") + DEVICE_ID + "-" + String((uint32_t)millis()) + "-" + String(++eventCounter); }

bool beginHttp(HTTPClient& http, const String& url) {
  if (url.startsWith("https://")) {
    String ca(ROOT_CA_CERT);
    if (ca.indexOf("BEGIN CERTIFICATE") < 0) {
      Serial.println("HTTPS blocked: paste the trusted root CA PEM into ROOT_CA_CERT.");
      return false;
    }
    secureClient.setCACert(ROOT_CA_CERT);
    return http.begin(secureClient, url);
  }
  return http.begin(url);
}

int requestJson(const String& method, const String& path, const String& body, String& response) {
  if (WiFi.status() != WL_CONNECTED) return -1;
  HTTPClient http;
  if (!beginHttp(http, apiUrl(path))) return -2;
  http.setTimeout(12000);
  http.addHeader("Authorization", String("Bearer ") + DEVICE_TOKEN);
  if (method == "POST") http.addHeader("Content-Type", "application/json");
  int code = method == "GET" ? http.GET() : http.POST(body);
  response = http.getString();
  http.end();
  return code;
}

float analogMillivolts(int pin) {
  // analogReadMilliVolts uses ESP32 ADC calibration when supported by the core.
  return (float)analogReadMilliVolts(pin);
}
float readGasMillivolts() { return (analogMillivolts(GAS_ANALOG_PIN) - GAS_OFFSET_MV) * GAS_SCALE; }
float readLm35Celsius() { return ((analogMillivolts(TEMP_LM35_PIN) / 10.0f) - TEMP_OFFSET_C) * TEMP_SCALE; }

void bufferReading(const char* sensorId, const char* type, float value, const char* unit) {
  if (!isfinite(value)) { Serial.printf("Skip invalid value for %s\n", sensorId); return; }
  if (bufferedCount >= MAX_BUFFERED_READINGS) {
    for (int i=1; i<MAX_BUFFERED_READINGS; i++) bufferReadings[i-1] = bufferReadings[i];
    bufferedCount--;
    Serial.println("Warning: RAM buffer full; oldest unsent reading discarded.");
  }
  bufferReadings[bufferedCount++] = { String(sensorId), String(type), value, String(unit), time(nullptr), nextEventId() };
}

void sampleSensors() {
  if (ENABLE_GAS_SENSOR) bufferReading(GAS_SENSOR_ID, "GAS", readGasMillivolts(), "mV");
  if (ENABLE_TEMP_SENSOR) bufferReading(TEMP_SENSOR_ID, "TEMPERATURE", readLm35Celsius(), "C");
}

void flushReadings() {
  if (!bufferedCount) return;
  StaticJsonDocument<6144> doc;
  doc["deviceId"] = DEVICE_ID;
  JsonArray rows = doc.createNestedArray("readings");
  for (int i=0; i<bufferedCount; i++) {
    if (bufferReadings[i].ts < 1700000000) { Serial.println("Waiting for valid NTP time before upload."); return; }
    JsonObject r = rows.createNestedObject();
    r["eventId"] = bufferReadings[i].eventId;
    r["sensorId"] = bufferReadings[i].sensorId;
    r["sensorType"] = bufferReadings[i].sensorType;
    r["value"] = bufferReadings[i].value;
    r["unit"] = bufferReadings[i].unit;
    char ts[25]; struct tm t; gmtime_r(&bufferReadings[i].ts, &t); strftime(ts, sizeof(ts), "%Y-%m-%dT%H:%M:%SZ", &t); r["timestamp"] = ts;
  }
  String body, response; serializeJson(doc, body);
  int code = requestJson("POST", "/api/v1/sensors/readings", body, response);
  if (code >= 200 && code < 300) {
    Serial.printf("Sensor batch accepted (HTTP %d): %s\n", code, response.c_str());
    bufferedCount = 0;
  } else {
    Serial.printf("Sensor batch failed (HTTP %d). Retaining %d readings for retry. %s\n", code, bufferedCount, response.c_str());
  }
}

void sendHeartbeat() {
  String ts = isoNow(); if (!ts.length()) { Serial.println("NTP time not ready; heartbeat delayed."); return; }
  StaticJsonDocument<256> doc;
  doc["deviceId"] = DEVICE_ID; doc["timestamp"] = ts; doc["firmwareVersion"] = "1.1.0";
  doc["uptimeSeconds"] = millis()/1000; doc["signalStrength"] = WiFi.RSSI();
  String body, response; serializeJson(doc, body);
  int code = requestJson("POST", "/api/devices/heartbeat", body, response);
  Serial.printf("Heartbeat HTTP %d %s\n", code, response.c_str());
}

void acknowledge(const char* commandId, const char* status, const char* result) {
  StaticJsonDocument<384> doc; doc["commandId"] = commandId; doc["deviceId"] = DEVICE_ID; doc["status"] = status;
  if (result) doc["result"]["message"] = result;
  String body, response; serializeJson(doc, body);
  int code = requestJson("POST", "/api/devices/commands/ack", body, response);
  Serial.printf("Command ack %s -> HTTP %d\n", commandId, code);
}

void pollCommands() {
  String response; int code = requestJson("GET", String("/api/devices/") + DEVICE_ID + "/commands", "", response);
  if (code != 200) { if (code > 0) Serial.printf("Command poll HTTP %d: %s\n", code, response.c_str()); return; }
  DynamicJsonDocument doc(4096);
  if (deserializeJson(doc, response) != DeserializationError::Ok) { Serial.println("Could not parse command response."); return; }
  JsonArray commands = doc["data"].as<JsonArray>();
  for (JsonObject c : commands) {
    const char* commandId = c["commandId"] | "";
    const char* command = c["command"] | "";
    if (!strlen(commandId)) continue;
    acknowledge(commandId, "RUNNING", "Command received");
    if (!strcmp(command, "TEST_LED")) {
      digitalWrite(STATUS_LED_PIN, HIGH); delay(500); digitalWrite(STATUS_LED_PIN, LOW);
      acknowledge(commandId, "COMPLETED", "Status LED test completed");
    } else if (!strcmp(command, "TEST_BUZZER")) {
      if (BUZZER_PIN >= 0) { digitalWrite(BUZZER_PIN, BUZZER_ACTIVE_HIGH ? HIGH : LOW); delay(300); digitalWrite(BUZZER_PIN, BUZZER_ACTIVE_HIGH ? LOW : HIGH); }
      acknowledge(commandId, "COMPLETED", BUZZER_PIN >= 0 ? "Buzzer test completed" : "No buzzer configured on this controller");
    } else if (!strcmp(command, "DIAGNOSTICS")) {
      String info = String("WiFi RSSI ") + WiFi.RSSI() + " dBm; buffered readings " + bufferedCount;
      Serial.println(info); acknowledge(commandId, "COMPLETED", info.c_str());
    } else if (!strcmp(command, "RESTART")) {
      acknowledge(commandId, "COMPLETED", "Restarting controller"); delay(250); ESP.restart();
    } else {
      acknowledge(commandId, "FAILED", "Unsupported command by this firmware");
    }
  }
}

void connectWifi() {
  WiFi.mode(WIFI_STA); WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("Connecting to Wi-Fi %s", WIFI_SSID);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis()-start < 30000) { delay(500); Serial.print('.'); }
  if (WiFi.status() == WL_CONNECTED) Serial.printf("\nConnected: %s, RSSI %d dBm\n", WiFi.localIP().toString().c_str(), WiFi.RSSI());
  else Serial.println("\nWi-Fi not connected; loop will retry.");
}

void setup() {
  Serial.begin(115200); delay(300);
  pinMode(STATUS_LED_PIN, OUTPUT); digitalWrite(STATUS_LED_PIN, LOW);
  if (BUZZER_PIN >= 0) { pinMode(BUZZER_PIN, OUTPUT); digitalWrite(BUZZER_PIN, BUZZER_ACTIVE_HIGH ? LOW : HIGH); }
  analogReadResolution(12);
  connectWifi();
  configTime(0, 0, "pool.ntp.org", "time.google.com");
  Serial.println("Waiting for network time...");
  unsigned long start = millis();
  while (time(nullptr) < 1700000000 && millis()-start < 25000) delay(250);
  if (time(nullptr) >= 1700000000) Serial.println("Clock synchronized.");
  else Serial.println("NTP unavailable; uploads wait until time becomes valid.");
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) { connectWifi(); delay(1000); }
  unsigned long now = millis();
  if (WiFi.status() == WL_CONNECTED) {
    if (now-lastHeartbeat >= HEARTBEAT_INTERVAL_MS || !lastHeartbeat) { sendHeartbeat(); lastHeartbeat = now; }
    if (now-lastUpload >= SENSOR_UPLOAD_INTERVAL_MS || !lastUpload) { sampleSensors(); flushReadings(); lastUpload = now; }
    if (now-lastCommandPoll >= COMMAND_POLL_INTERVAL_MS || !lastCommandPoll) { pollCommands(); lastCommandPoll = now; }
  }
  delay(50);
}
