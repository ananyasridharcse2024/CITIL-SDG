#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <ArduinoJson.h>
#include <HTTPClient.h>
#include <WiFi.h>
#include <Wire.h>

#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);

const char *ssid = "WIFI_NAME";
const char *password = "PASSWORD";

String serverName = "http://10.28.167.193:8000/api/telemetry";

void setup() {

  Serial.begin(115200);

  Wire.begin(21, 22);

  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {
    Serial.println("OLED not found");
    while (true)
      ;
  }

  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(WHITE);

  display.setCursor(0, 0);
  display.println("Connecting WiFi...");
  display.display();

  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  display.clearDisplay();
  display.setCursor(0, 0);
  display.println("WiFi Connected!");
  display.display();

  delay(1500);
}

void loop() {

  if (WiFi.status() == WL_CONNECTED) {

    int rssi = WiFi.RSSI();
    String quality;

    if (rssi > -50)
      quality = "Excellent";
    else if (rssi > -60)
      quality = "Good";
    else if (rssi > -70)
      quality = "Medium";
    else
      quality = "Weak";

    // ---------- OLED DISPLAY ----------

    display.clearDisplay();

    display.setCursor(0, 0);
    display.println("WiFi Monitor");

    display.setCursor(0, 15);
    display.print("RSSI: ");
    display.print(rssi);
    display.println(" dBm");

    display.setCursor(0, 30);
    display.print("Quality: ");
    display.println(quality);

    display.setCursor(0, 45);
    display.print("IP:");
    display.println(WiFi.localIP());

    display.display();

    // ---------- SEND TO SERVER ----------

    HTTPClient http;

    http.begin(serverName);
    http.addHeader("Content-Type", "application/json");

    StaticJsonDocument<512> doc;

    doc["node_id"] = "NODE-1";
    doc["x"] = 10;
    doc["y"] = 5;
    doc["timestamp"] = "2026-03-06T10:00:00";

    JsonArray readings = doc.createNestedArray("readings");

    JsonObject r = readings.createNestedObject();

    // Create some jitter for bandwidth and users so the frontend graph
    // animates!
    float baseBandwidth = 50.0;
    float jitter =
        random(-100, 100) / 10.0; // Random value between -10.0 and +10.0

    r["router_id"] = "AP-1";
    r["rssi"] = rssi;
    r["measured_bandwidth_mbps"] = baseBandwidth + jitter;
    r["noise_floor_dbm"] = -90;
    r["snr_db"] = 40;
    r["link_speed_mbps"] = 72;
    r["packet_loss_percent"] = 1;
    r["connected_users"] = random(8, 15);

    String body;
    serializeJson(doc, body);

    int httpResponseCode = http.POST(body);

    Serial.print("HTTP Response: ");
    Serial.println(httpResponseCode);

    http.end();
  }

  else {

    display.clearDisplay();
    display.setCursor(10, 20);
    display.println("WiFi Failed!");
    display.display();
  }

  delay(5000);
}
