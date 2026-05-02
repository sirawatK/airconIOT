# Terraform Deployment

This folder provisions the Azure infrastructure for the React + Express + Azure IoT Hub aircon controller.

## What It Creates

- Resource Group
- Azure IoT Hub
- IoT Hub consumer group for the dashboard telemetry reader
- IoT Hub shared access policy for the Express backend
- IoT device identity, created through Azure CLI after the hub exists
- Linux App Service Plan
- Linux Web App with WebSockets enabled
- Log Analytics Workspace
- Application Insights
- App Service environment variables for IoT Hub and telemetry

## Prerequisites

Install and login:

```powershell
az login
az extension add --name azure-iot
terraform version
```

## Configure

```powershell
cd C:\Users\SKs\Documents\Codex\2026-05-01\this-is-the-flow-build-me\terraform
Copy-Item terraform.tfvars.example terraform.tfvars
```

Edit `terraform.tfvars` if you want different names, region, SKU, or device ID.

## Apply

```powershell
terraform init
terraform plan
terraform apply
```

After apply, get the device connection string for your ESP32 firmware:

```powershell
terraform output device_connection_string_command
```

Run the printed command. The device connection string belongs only on the IoT device, not in the React app.

## Deploy The App Code

From the project root:

```powershell
npm install
npm run build
Compress-Archive -Path package.json,package-lock.json,client,server -DestinationPath app.zip -Force
az webapp deploy --resource-group <resource-group-name> --name <web-app-name> --src-path app.zip --type zip
```

You can get the exact deploy command from Terraform:

```powershell
terraform output zip_deploy_command
```

## Runtime Flow

```text
ESP32 / IoT Device -> MQTT -> Azure IoT Hub
Azure IoT Hub -> Event Hub-compatible endpoint -> Express
Express -> WebSocket -> React
React -> REST -> Express -> IoT Hub direct method / device twin -> MQTT -> Device
```

## Security Notes

Terraform stores generated App Service settings in state, including IoT Hub backend keys. For real production use, store Terraform state in an encrypted remote backend and restrict access to the state file.
