#include "SH1106.h"
#include <ArduinoJson.h>
#include <HTTPClient.h>
#include <WiFi.h>
#include <Wire.h>

#define SDA_PIN 5
#define SCL_PIN 4

SH1106 display(0x3c, SDA_PIN, SCL_PIN);

// -----------------------------------------------------------------------------
// SECRETS & CONFIGURATION
// -----------------------------------------------------------------------------
const char *const WIFI_SSID = "YOUR_WIFI_SSID";
const char *const WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// The local IP/port of the FastAPI backend running `main.py`
const char *const BACKEND_URL = "http://192.168.1.XX:8000";
const char *const TELEMETRY_PATH = "/api/telemetry";
const char *const SPEEDTEST_PATH = "/api/speedtest-payload";

const int SCAN_INTERVAL_MS = 30000; // 30 Seconds

// -----------------------------------------------------------------------------
// HELPER FUNCS
// -----------------------------------------------------------------------------
// estimate distance from RSSI
float estimateDistance(int rssi) {
  int txPower = -40; // signal strength at 1 meter
  float n = 3.0;     // environmental factor
  return pow(10.0, ((txPower - rssi) / (10 * n)));
}

String guessFrequencyBand(int channel) {
  if (channel >= 1 && channel <= 14)
    return "2.4GHz";
  if (channel >= 36)
    return "5GHz";
  return "Unknown";
}

int calculateSNR(int rssi) {
  // Approximate noise floor is usually around -90 to -100 dBm. Let's assume -95
  // dBm.
  const int noiseFloor = -95;
  return rssi - noiseFloor;
}

float performDownloadSpeedTest() {
  HTTPClient http;
  String url = String(BACKEND_URL) + SPEEDTEST_PATH;

  Serial.print("Running Speedtest against: ");
  Serial.println(url);

  http.begin(url);

  unsigned long startTime = millis();
  int httpCode = http.GET();
  unsigned long endTime = millis();

  float bandwidthMbps = 0.0;

  if (httpCode == HTTP_CODE_OK) {
    int payloadSize = http.getSize(); // Should be ~ 1MB (1,048,576 bytes)

    float durationSeconds = (endTime - startTime) / 1000.0;

    // (Bytes * 8) / 1,000,000 = Megabits -> Megabits / Seconds = Mbps
    bandwidthMbps = ((payloadSize * 8.0) / 1000000.0) / durationSeconds;

    Serial.printf("Downloaded %d bytes in %.2f seconds.\n", payloadSize,
                  durationSeconds);
    Serial.printf("Bandwidth: %.2f Mbps\n", bandwidthMbps);
  } else {
    Serial.printf("Speedtest failed. HTTP Code: %d\n", httpCode);
  }

  http.end();
  return bandwidthMbps;
}

// -----------------------------------------------------------------------------
// MAIN LIFECYCLE
// -----------------------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println("\n------------------------------------");
  Serial.println("ESP32 AI WiFi Telemetry Node Booting");
  Serial.println("------------------------------------");

  // Initialize OLED
  Wire.begin(SDA_PIN, SCL_PIN);
  display.init();
  display.flipScreenVertically();
  display.setContrast(255);
  display.setFont(ArialMT_Plain_10);

  // Initial WiFi Connection
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  display.clear();
  display.drawString(0, 0, "Connecting WiFi...");
  display.display();

  Serial.print("Connecting to WiFi ");
  int retries = 0;
  while (WiFi.status() != WL_CONNECTED && retries < 20) {
    delay(500);
    Serial.print(".");
    retries++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nConnected!");
    Serial.print("IP Address: ");
    Serial.println(WiFi.localIP());

    display.clear();
    display.drawString(0, 0, "WiFi Connected!");
    display.drawString(0, 15, WiFi.localIP().toString());
    display.display();
    delay(2000);
  } else {
    Serial.println("\nFailed to connect. Will retry in loop.");
    display.clear();
    display.drawString(0, 0, "WiFi Failed!");
    display.display();
    delay(2000);
  }
}

void loop() {
  // 1. Ensure WiFi is connected before doing anything
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi disconnected. Reconnecting...");
    display.clear();
    display.drawString(0, 0, "Disconnected. Reconnecting...");
    display.display();
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    delay(5000);
    return;
  }

  Serial.println("\n--- Initiating Telemetry Cycle ---");

  // 2. Perform Download Speed Test (Measures Current Network Link)
  float currentBandwidthMbps = performDownloadSpeedTest();

  // 3. Scan for Nearby Access Points
  Serial.println("Scanning nearby networks...");
  int numNetworks = WiFi.scanNetworks();

  if (numNetworks == 0) {
    Serial.println("No networks found.");
  } else {
    Serial.printf("Found %d networks.\n", numNetworks);

    // 4. Prepare JSON Payload
    // Allocate a JSON Document. Sizing depends on number of networks.
    // 1024 bytes is usually safe for ~10 scanned networks.
    StaticJsonDocument<2048> doc;

    // Node Info
    doc["node_mac"] = WiFi.macAddress();
    doc["node_id"] =
        "NODE-1"; // Also ensure we send node_id as the backend expects it.
    doc["building_id"] =
        1; // HARDCODED for demonstration. Change dynamically or map in backend.
    doc["x"] = 10;
    doc["y"] = 5;
    doc["timestamp"] = "2026-03-06T10:00:00"; // Dummy test timestamp

    // Readings Array
    JsonArray readings = doc.createNestedArray("readings");

    for (int i = 0; i < numNetworks; ++i) {
      JsonObject accessPoint = readings.createNestedObject();

      accessPoint["ssid"] = WiFi.SSID(i);
      accessPoint["bssid"] = WiFi.BSSIDstr(i);
      accessPoint["rssi"] = WiFi.RSSI(i);
      accessPoint["channel"] = WiFi.channel(i);

      // Derived metrics
      accessPoint["frequency_band"] = guessFrequencyBand(WiFi.channel(i));
      accessPoint["snr"] = calculateSNR(WiFi.RSSI(i));

      // For the network we are CURRENTLY connected to, log the speedtest
      // results. For others, set to 0.0 or null.
      if (WiFi.SSID(i) == WIFI_SSID) {
        accessPoint["measured_bandwidth_mbps"] = currentBandwidthMbps;
        accessPoint["connected_users"] =
            random(10, 50); // Simulated user count for active router

        // --- DRAW TO OLED FOR ACTIVE AP ---
        display.clear();
        display.drawString(0, 0, "Router Monitor");

        display.drawString(0, 15, "SSID:");
        display.drawString(40, 15, String(WIFI_SSID));

        int rssi = WiFi.RSSI(i);
        float distance = estimateDistance(rssi);
        int users = accessPoint["connected_users"];

        display.drawString(0, 28, "RSSI:");
        display.drawString(40, 28, String(rssi) + " dBm");

        display.drawString(0, 41, "Range:");
        display.drawString(50, 41, String(distance, 1) + " m");

        display.drawString(0, 54, "Users:");
        display.drawString(50, 54, String(users));

        display.display();
      } else {
        accessPoint["measured_bandwidth_mbps"] = 0.0;
        accessPoint["connected_users"] =
            random(0, 15); // Simulated user count for others
      }

      // Logging to serial for debug
      Serial.printf("%2d: %-15s (%s) | %s | RSSI: %d dBm | SNR: %d dB\n", i + 1,
                    WiFi.SSID(i).c_str(), WiFi.BSSIDstr(i).c_str(),
                    guessFrequencyBand(WiFi.channel(i)).c_str(), WiFi.RSSI(i),
                    calculateSNR(WiFi.RSSI(i)));
    }

    // 5. POST to Backend
    HTTPClient http;
    String url = String(BACKEND_URL) + TELEMETRY_PATH;
    http.begin(url);
    http.addHeader("Content-Type", "application/json");

    String jsonPayload;
    serializeJson(doc, jsonPayload);

    Serial.println("Sending Telemetry Payload...");
    int httpResponseCode = http.POST(jsonPayload);

    if (httpResponseCode > 0) {
      Serial.printf("HTTP Response code: %d\n", httpResponseCode);
      String response = http.getString();
      Serial.println(response);
    } else {
      Serial.printf("Error code: %d\n", httpResponseCode);
    }

    http.end();
  }

  // Clear scan results to free memory
  WiFi.scanDelete();

  Serial.printf("Sleeping for %d ms...\n", SCAN_INTERVAL_MS);
  delay(SCAN_INTERVAL_MS);
}
