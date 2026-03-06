# AI-Based WiFi Infrastructure Planning & Monitoring System 📡️

This is a full-stack, comprehensive platform for calculating, simulating, and validating complex enterprise WiFi topologies using real-world blueprints, exact hardware transmission specifications, and real-time ESP32 edge telemetry data.

## Features ✨

* **OpenStreetMap Blueprint Builder:** Directly query the Nominatim API to extract latitude/longitude bounds and raw building footprint polygons, utilizing free `react-leaflet` instances without any API key requirements.
* **Component-Accurate Simulation Engine:** Calculates multi-floor path-loss simulations using exact frequency-band specifications (2.4GHz / 5GHz) and real-world Antenna Gain / TX Power characteristics instead of generic approximations.
* **Hardware-Specific Router Library:** Includes specific hardware loadouts (e.g., UniFi AP AC Pro, Meraki MR36, Aruba AP-515) loaded into an interactive drag-and-drop Topology Editor canvas.
* **Continuous Edge Telemetry:** Collect and ingest continuous RSSI link degradation, SNR, packet loss, and live bandwidth capabilities using an external array of ESP32 sensor nodes.
* **AI Gap Analysis (The Comparison Engine):** Actively compares the calculated Inverse-Square Law and Multi-Wall Path Loss models against *actual* live data collected from the ESP32 array to locate DBSCAN-clustered contiguous dead zones where reality severely underperforms theory.

## Project Structure 📁

The stack consists of three distinct modules running concurrently:

* `/frontend` - React 18, Vite, Zustand State, Recharts, `react-leaflet` & `react-leaflet-draw`, TailwindCSS
* `/backend` - FastAPI (Python), SQLAlchemy + PostgreSQL, Scikit-Learn (DBSCAN), Uvicorn
* `/firmware` - Arduino C++ sketch (`esp32_telemetry.ino`) targetting the ESP32 NodeMCU

## Setup & Deployment Instructions 🚀

### 1. Leaflet (OpenStreetMap) Setup

The frontend relies on the `leaflet` Javascript API for drawing site blueprints. OpenStreetMap is entirely free, open-source, and does absolutely not require any API keys or billing methods.

### 2. Frontend Configuration

Navigate to the `frontend/` directory and configure the environment variables (API Key is not required):

```bash
cd frontend

# Create .env file
echo "VITE_API_URL=http://localhost:8000" > .env

# Install Dependencies
npm install

# Run the Development server
npm run dev
```

### 3. Backend Setup & Migrations

The Backend requires a running PostgreSQL instance (handled by `docker-compose.yml` if you use the Docker setup).

```bash
cd backend

# Create Virtual Env
python -m venv venv
source venv/bin/activate # (Or .\venv\Scripts\activate on Windows)

# Install requirements
pip install -r requirements.txt

# Run Alembic Database Migrations (Important!)
# This sets up the new router_models, telemetry_logs, and gap_clusters tables.
alembic upgrade head

# Run FastAPI Server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 4. ESP32 Sensor Node Setup

1. Open the Arduino IDE.
2. Install the `ESP32` board definitions via the Boards Manager.
3. Install the `ArduinoJson` library via the Library Manager.
4. Open the `firmware/esp32_telemetry.ino` sketch.
5. Update the WiFi Secrets and Target IP:
   ```cpp
   const char* const WIFI_SSID       = "Your_WiFi_Network";
   const char* const WIFI_PASSWORD   = "Your_Password";
   // The IP Address where the FastAPI Docker container or Uvicorn server is running locally
   const char* const BACKEND_URL     = "http://192.168.1.XX:8000"; 
   ```
6. Connect your ESP32 via USB and click **Upload**.
7. Open the Serial Monitor at `115200` baud to ensure it connects and begins transmitting batch-telemetry payloads.

## System Workflow ⚙️

1. **Plan:** A user queries a high school campus using the OpenStreetMap Site Selection wizard, extracting the exact floor boundaries.
2. **Design:** The user drags high-end `Cisco Catalyst 9120` access points out of the component library, projecting their exact 5GHz range against cinder-block walls.
3. **Deploy:** Hardware is physically mounted on-site based on the simulation coordinates, accompanied by 5 battery-powered ESP32 nodes distributed evenly.
4. **Monitor:** ESP32 nodes scan environment variables every 30 seconds and execute a 1MB bandwidth sink against the FastAPI server, compiling the differential data.
5. **Analyze:** The Dashboard Comparison Engine tab highlights a massive "Red" zone where a physical steel beam (not present in OpenStreetMap) dropped bandwidth by 82% below expectations.
6. **Remediate:** The AI Analysis Engine suggests boosting TX power by +5dBm on the nearest adjacent router to fill the gap.
