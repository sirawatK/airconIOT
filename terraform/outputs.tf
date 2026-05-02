output "resource_group_name" {
  description = "Azure Resource Group name."
  value       = azurerm_resource_group.main.name
}

output "iot_hub_name" {
  description = "Azure IoT Hub name."
  value       = azurerm_iothub.main.name
}

output "iot_hub_hostname" {
  description = "Azure IoT Hub hostname used by devices."
  value       = azurerm_iothub.main.hostname
}

output "device_id" {
  description = "Device identity created for the aircon controller."
  value       = var.device_id
}

output "web_app_name" {
  description = "Azure App Service Web App name."
  value       = azurerm_linux_web_app.main.name
}

output "web_app_url" {
  description = "Public HTTPS URL for the deployed web application."
  value       = "https://${azurerm_linux_web_app.main.default_hostname}"
}

output "device_connection_string_command" {
  description = "Run this command to retrieve the IoT device connection string for firmware."
  value       = "az iot hub device-identity connection-string show --hub-name ${azurerm_iothub.main.name} --device-id ${var.device_id} --output table"
}

output "zip_deploy_command" {
  description = "Run after terraform apply to deploy the app package to Azure App Service."
  value       = "Compress-Archive -Path package.json,package-lock.json,client,server -DestinationPath app.zip -Force; az webapp deploy --resource-group ${azurerm_resource_group.main.name} --name ${azurerm_linux_web_app.main.name} --src-path app.zip --type zip"
}
