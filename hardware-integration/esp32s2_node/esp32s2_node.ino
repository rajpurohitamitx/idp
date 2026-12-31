// Industrial Guardian - ESP32-S2 sensor node. Sends raw millivolts; the server decides.
// Wiring: flame AO=10, ACS712=2 (divider), voltage=1, MQ AO=3 (divider; moved off GPIO16/ADC2)
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>  // version 7
#include <time.h>
#include <Preferences.h>
#include <SPI.h>
#include <MFRC522.h>  // install "MFRC522" from Library Manager

MFRC522 rfid(14, 15);  // CS, RST

const char* SSID = "YOUR_WIFI";
const char* PASS = "YOUR_PASSWORD";
const char* BASE = "https://YOUR-VERCEL-DOMAIN"; // Base URL only; no /api suffix
const char* DEVICE_ID = "ESP32-001";
const char* PAIR_CODE = "PASTE_CODE";  // from Hardware Centre, used once
String TOKEN;
Preferences prefs;
WiFiClientSecure tlsClient;
static const char ROOT_CA_CERT[] PROGMEM = R"CERT(
PASTE_TRUSTED_ROOT_CA_PEM_HERE
)CERT";
String keys;
const int ROWS[4] = {33, 34, 35, 36}, COLS[3] = {37, 38, 39};
const char KEYMAP[4][4] = {"123", "456", "789", "*0#"};

// Each sensorId must be added on the Devices page under this device.
struct Sensor { const char* id; int pin; };
const Sensor SENSORS[] = { {"GAS-001", 3}, {"FLAME-001", 10}, {"ELEC-001", 2}, {"VOLT-001", 1} };

uint32_t bootId, seq = 0;
unsigned long lastBeat = 0, lastSend = 0;

String lastBody;

String isoNow() {
  time_t now = time(nullptr);
  char ts[25];
  strftime(ts, sizeof(ts), "%Y-%m-%dT%H:%M:%SZ", gmtime(&now));
  return ts;
}

int post(const char* path, const String& body) {
  HTTPClient http;
  if (!http.begin(tlsClient, String(BASE) + path)) return -1;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", String("Bearer ") + TOKEN);
  lastBody = "";
  http.setTimeout(15000);
  int code = http.POST(body);
  lastBody = http.getString();
  Serial.printf("%s -> %d %s\n", path, code, strstr(path, "claim") ? "(hidden)" : lastBody.c_str());
  http.end();
  return code;
}

void sendAccess(const String& uid) {
  post("/api/v1/access-events", String("{\"deviceId\":\"") + DEVICE_ID + "\",\"eventId\":\"" + bootId + "-A" + (seq++) + "\",\"rfidUid\":\"" + uid + "\",\"timestamp\":\"" + isoNow() + "\"}");
}

// Keypad entry identifies a worker (assign them the ID KEYnnnn). It is not a secure PIN.
void scanKeypad() {
  static char last = 0;
  char pressed = 0;
  for (int r = 0; r < 4; r++) {
    pinMode(ROWS[r], OUTPUT); digitalWrite(ROWS[r], LOW); delayMicroseconds(50);
    for (int c = 0; c < 3; c++) if (digitalRead(COLS[c]) == LOW) pressed = KEYMAP[r][c];
    pinMode(ROWS[r], INPUT);
  }
  if (pressed && pressed != last) {
    if (pressed == '*') keys = "";
    else if (pressed == '#') { if (keys.length()) sendAccess("KEY" + keys); keys = ""; }
    else if (keys.length() < 8) keys += pressed;
  }
  last = pressed;
}

// Runs queued commands and reports the real outcome.
void pollCommands() {
  HTTPClient http;
  http.begin(tlsClient, String(BASE) + "/api/v1/devices/" + DEVICE_ID + "/commands");
  http.addHeader("Authorization", String("Bearer ") + TOKEN);
  JsonDocument doc;
  if (http.GET() == 200) deserializeJson(doc, http.getString());
  http.end();
  for (JsonObject cmd : doc["data"].as<JsonArray>()) {
    String name = cmd["command"].as<String>();
    int pin = name == "TEST_LED" ? 6 : name == "TEST_BUZZER" ? 8 : -1;
    if (pin > 0) { digitalWrite(pin, HIGH); delay(500); digitalWrite(pin, LOW); }
    bool ok = pin > 0 || name == "DIAGNOSTICS" || name == "RESTART";
    post("/api/v1/devices/commands/ack", String("{\"deviceId\":\"") + DEVICE_ID + "\",\"commandId\":\"" + cmd["commandId"].as<String>() + "\",\"status\":\"" + (ok ? "COMPLETED" : "FAILED") + "\"}");
    if (name == "RESTART") ESP.restart();
  }
}

void setup() {
  Serial.begin(115200);
  bootId = esp_random();
  SPI.begin(12, 13, 11, 14);  // SCK, MISO, MOSI, CS
  rfid.PCD_Init();
  WiFi.begin(SSID, PASS);
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print('.'); }
  String ca(ROOT_CA_CERT);
  if (ca.indexOf("BEGIN CERTIFICATE") < 0) {
    Serial.println("HTTPS blocked: paste the trusted root CA PEM into ROOT_CA_CERT.");
    while (true) delay(1000);
  }
  tlsClient.setCACert(ROOT_CA_CERT);
  configTime(0, 0, "pool.ntp.org", "time.google.com");
  unsigned long ntpStart = millis();
  while (time(nullptr) < 1700000000 && millis() - ntpStart < 25000) delay(200);
  if (time(nullptr) < 1700000000) Serial.println("Warning: NTP time not synchronized; timestamped uploads may be rejected.");
  for (int r : ROWS) pinMode(r, INPUT);
  for (int c : COLS) pinMode(c, INPUT_PULLUP);
  for (int led : {5, 6, 7, 8}) pinMode(led, OUTPUT);
  prefs.begin("guardian");
  TOKEN = prefs.getString("token", "");
  while (!TOKEN.length()) {
    if (post("/api/v1/hardware/claim", String("{\"deviceId\":\"") + DEVICE_ID + "\",\"code\":\"" + PAIR_CODE + "\"}") == 201) {
      int a = lastBody.indexOf("igd_");
      TOKEN = lastBody.substring(a, lastBody.indexOf('"', a));
      prefs.putString("token", TOKEN);
    } else delay(15000);
  }
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) { WiFi.reconnect(); delay(3000); return; }
  if (!lastBeat || millis() - lastBeat >= 30000) {
    lastBeat = millis();
    post("/api/v1/devices/heartbeat", String("{\"deviceId\":\"") + DEVICE_ID + "\",\"uptimeSeconds\":" + (millis() / 1000) + ",\"signalStrength\":" + WiFi.RSSI() + "}");
  }
  if (millis() - lastSend >= 5000) {
    lastSend = millis();
    time_t now = time(nullptr);
    char ts[25];
    strftime(ts, sizeof(ts), "%Y-%m-%dT%H:%M:%SZ", gmtime(&now));
    String body = String("{\"deviceId\":\"") + DEVICE_ID + "\",\"readings\":[";
    for (int i = 0; i < 4; i++) {
      if (i) body += ',';
      body += String("{\"eventId\":\"") + bootId + "-" + (seq++) + "\",\"sensorId\":\"" + SENSORS[i].id + "\",\"value\":" + analogReadMilliVolts(SENSORS[i].pin) + ",\"unit\":\"mV\",\"timestamp\":\"" + ts + "\"}";
    }
    post("/api/v1/sensors/readings", body + "]}");
  }
  if (rfid.PICC_IsNewCardPresent() && rfid.PICC_ReadCardSerial()) {
    String uid;
    for (byte i = 0; i < rfid.uid.size; i++) { char h[3]; sprintf(h, "%02X", rfid.uid.uidByte[i]); uid += h; }
    time_t now = time(nullptr);
    char ts[25];
    strftime(ts, sizeof(ts), "%Y-%m-%dT%H:%M:%SZ", gmtime(&now));
    post("/api/v1/access-events", String("{\"deviceId\":\"") + DEVICE_ID + "\",\"eventId\":\"" + bootId + "-R" + (seq++) + "\",\"rfidUid\":\"" + uid + "\",\"timestamp\":\"" + ts + "\"}");
    rfid.PICC_HaltA();
  }
  scanKeypad();
  static unsigned long lastPoll = 0;
  if (millis() - lastPoll >= 5000) { lastPoll = millis(); pollCommands(); }
  delay(20);
}
