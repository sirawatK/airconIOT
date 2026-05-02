# Azure IoT Aircon Control

Full-stack starter for a web-based air conditioner controller:

- `client/` - React + Vite dashboard for monitoring telemetry and sending commands.
- `server/` - Express API, WebSocket gateway, and Azure IoT Hub service integration.
- `docs/` - integration notes for Azure IoT Hub and device firmware.

The project runs without Azure credentials first. In that mode, the backend simulates telemetry and command acknowledgements so the UI stays useful while the device and hub are being prepared.

## Run Locally

```powershell
npm install
npm run dev
```

Open the React app:

```text
http://127.0.0.1:5173/
```

The Express API runs at:

```text
http://127.0.0.1:8787/
```

## Project Structure

```text
client/
  src/
    App.jsx
    App.css
  vite.config.js
  .env.example
server/
  src/
    config.js
    index.js
    realtime/wsHub.js
    routes/devices.js
    services/iotHubService.js
    services/telemetryService.js
  .env.example
docs/
  azure-iot-hub-integration.md
```

## Main API

```text
GET    /health
GET    /api/status
POST   /api/devices/:deviceId/commands
PATCH  /api/devices/:deviceId/twin
WS     /ws
```

## Azure Setup

Start with [docs/azure-iot-hub-integration.md](docs/azure-iot-hub-integration.md). The short version is:

1. Create an Azure IoT Hub.
2. Register the aircon controller device identity.
3. Put the IoT Hub service connection string and device ID into `server/.env`.
4. Put the Event Hub-compatible endpoint connection string into `server/.env` for telemetry.
5. Make the device publish telemetry JSON and handle the `setAirconState` direct method.
