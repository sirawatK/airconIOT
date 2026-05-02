# Azure IoT Hub Integration

This project follows the flow:

```text
Aircon <-> IoT Device <-> Azure IoT Hub <-> Express API <-> React Dashboard
```

The React app sends commands to Express. Express invokes an Azure IoT Hub direct method or updates the device twin. The device publishes telemetry to IoT Hub, and Express reads it from the built-in Event Hub-compatible endpoint and streams it to React over WebSocket.

## 1. Create Azure Resources

Install the Azure CLI and IoT extension if needed:

```powershell
az login
az extension add --name azure-iot
```

Create resource names:

```powershell
$RESOURCE_GROUP="rg-aircon-iot"
$LOCATION="southeastasia"
$IOTHUB_NAME="aircon-iot-hub-001"
$DEVICE_ID="ESP32_AC_01"
```

Create the resource group and IoT Hub:

```powershell
az group create --name $RESOURCE_GROUP --location $LOCATION
az iot hub create --resource-group $RESOURCE_GROUP --name $IOTHUB_NAME --sku S1 --partition-count 2
```

Register the device identity:

```powershell
az iot hub device-identity create --hub-name $IOTHUB_NAME --device-id $DEVICE_ID
```

Get the device connection string for your ESP32 or gateway firmware:

```powershell
az iot hub device-identity connection-string show --hub-name $IOTHUB_NAME --device-id $DEVICE_ID --output table
```

## 2. Configure The Express Server

Copy the example environment file:

```powershell
Copy-Item server\.env.example server\.env
```

In the Azure portal, open your IoT Hub and copy these values:

- `IOTHUB_CONNECTION_STRING`: from `Shared access policies`, usually `iothubowner` while developing.
- `IOTHUB_EVENTHUB_CONNECTION_STRING`: from `Built-in endpoints`, use the Event Hub-compatible endpoint connection string.
- `IOTHUB_DEVICE_ID`: the device ID you created, for example `ESP32_AC_01`.

Your `server/.env` should look like this:

```text
PORT=8787
CLIENT_ORIGIN=http://127.0.0.1:5173
IOTHUB_CONNECTION_STRING=HostName=your-hub.azure-devices.net;SharedAccessKeyName=iothubowner;SharedAccessKey=...
IOTHUB_DEVICE_ID=ESP32_AC_01
IOTHUB_EVENTHUB_CONNECTION_STRING=Endpoint=sb://...;SharedAccessKeyName=...;SharedAccessKey=...;EntityPath=...
IOTHUB_CONSUMER_GROUP=$Default
```

Restart the app:

```powershell
npm run dev
```

## 3. Device Telemetry Contract

Your IoT device should publish device-to-cloud JSON messages like this:

```json
{
  "temperature": 24.7,
  "humidity": 58,
  "power": 0.8
}
```

The server accepts either `temperature` or `temp`, and either `power` or `powerKw`.

## 4. Device Command Contract

The Express server invokes the direct method named `setAirconState`. The device should handle that direct method and return a success response.

Method payload:

```json
{
  "power": true,
  "targetTemperature": 23,
  "mode": "cool",
  "fanSpeed": "Auto",
  "swing": true,
  "eco": false
}
```

Recommended device behavior:

- Validate the payload.
- Convert the desired state into the UART command format for the air conditioner controller.
- Send the UART command.
- Return a direct method response such as `{ "ok": true }`.
- Publish telemetry after the air conditioner state changes.

## 5. Device Twin Usage

The dashboard button `Send desired state to IoT Hub` updates:

```json
{
  "properties": {
    "desired": {
      "aircon": {
        "power": true,
        "targetTemperature": 23,
        "mode": "cool",
        "fanSpeed": "Auto",
        "swing": true,
        "eco": false
      }
    }
  }
}
```

Use direct methods for immediate commands when the device is online. Use desired twin properties when the device may be offline and should apply the latest desired state when it reconnects.

## 6. Useful References

- Azure IoT Hub direct methods: https://learn.microsoft.com/en-us/azure/iot-hub/iot-hub-devguide-direct-methods
- IoT Hub built-in Event Hub-compatible endpoint: https://learn.microsoft.com/en-us/azure/iot-hub/iot-hub-devguide-messages-read-builtin
- Azure CLI device identity commands: https://learn.microsoft.com/en-us/cli/azure/iot/hub/device-identity
- Azure CLI device connection string command: https://learn.microsoft.com/en-us/cli/azure/iot/hub/device-identity/connection-string
