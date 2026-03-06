#include <HTTPClient.h>
#include <WiFi.h>


// Replace with your network credentials
const char *ssid = "YOUR_WIFI_SSID";
const char *password = "YOUR_WIFI_PASSWORD";

// Replace with your laptop's local IPv4 address and FastAPI port
// E.g., http://192.168.1.100:8000/api/telemetry
const char *serverName = "http://YOUR_LAPTOP_IP:8000/api/telemetry";

// Give this ESP32 a unique ID (e.g., matching a classroom)
const String nodeId = "CLASSROOM_ESP32_01";

// For simulation
unsigned long lastTime = 0;
unsigned long timerDelay = 5000; // send data every 5 seconds

void setup() {
  Serial.begin(115200);

  WiFi.begin(ssid, password);
  Serial.println("Connecting to WiFi...");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("");
  Serial.print("Connected to WiFi network with IP Address: ");
  Serial.println(WiFi.localIP());

  Serial.println("Timer set to 5 seconds (timerDelay variable), it will take 5 "
                 "seconds before publishing the first reading.");
}

void loop() {
  if ((millis() - lastTime) > timerDelay) {
    if (WiFi.status() == WL_CONNECTED) {
      HTTPClient http;

      // Your Domain name with URL path or IP address with path
      http.begin(serverName);

      // Specify content-type header
      http.addHeader("Content-Type", "application/json");

      // In a real scenario, you'd scan networks. Here we simulate the data as
      // requested. Simulate RSSI fluctuating between -90 and -40
      int simulatedRSSI = random(-90, -40);

      // Simulate connected users (if this esp32 acted as a sniffing node or AP
      // itself) We will sometimes simulate high users to trigger alerts (>40)
      int simulatedUsers = random(10, 60);

      // Current timestamp (dummy ISO string for example)
      String timestamp = "2023-11-01T12:00:00Z";

      // Prepare JSON payload
      String httpRequestData = "{\"node_id\":\"" + nodeId +
                               "\", \"x\": 50, \"y\": 50, \"timestamp\":\"" +
                               timestamp + "\", \"readings\": [";
      httpRequestData += "{\"rssi\":" + String(simulatedRSSI) +
                         ", \"connected_users\":" + String(simulatedUsers) +
                         "}";
      httpRequestData += "]}";

      Serial.print("Sending payload: ");
      Serial.println(httpRequestData);

      // Send HTTP POST request
      int httpResponseCode = http.POST(httpRequestData);

      if (httpResponseCode > 0) {
        Serial.print("HTTP Response code: ");
        Serial.println(httpResponseCode);
        String payload = http.getString();
        Serial.println(payload);
      } else {
        Serial.print("Error code: ");
        Serial.println(httpResponseCode);
        Serial.println(http.errorToString(httpResponseCode));
      }

      http.end();
    } else {
      Serial.println("WiFi Disconnected");
    }
    lastTime = millis();
  }
}
