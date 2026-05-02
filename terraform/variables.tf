variable "project_name" {
  description = "Short name used as a prefix for Azure resources."
  type        = string
  default     = "aircon-iot"
}

variable "environment" {
  description = "Deployment environment label."
  type        = string
  default     = "dev"
}

variable "location" {
  description = "Azure region for all resources."
  type        = string
  default     = "southeastasia"
}

variable "resource_group_name" {
  description = "Optional existing/new resource group name. Leave empty to generate one."
  type        = string
  default     = ""
}

variable "device_id" {
  description = "IoT Hub device identity used by the aircon controller."
  type        = string
  default     = "ESP32_AC_01"
}

variable "iot_hub_sku" {
  description = "IoT Hub SKU. Use F1 only for experiments; S1 is safer for real telemetry."
  type        = string
  default     = "S1"
}

variable "iot_hub_capacity" {
  description = "IoT Hub unit count."
  type        = number
  default     = 1
}

variable "consumer_group_name" {
  description = "Consumer group used by the Express telemetry reader."
  type        = string
  default     = "aircon-dashboard"
}

variable "app_service_sku_name" {
  description = "App Service Plan SKU. B1 is a practical low-cost starting point for WebSockets."
  type        = string
  default     = "B1"
}

variable "node_version" {
  description = "Node runtime used by Azure App Service."
  type        = string
  default     = "22-lts"
}

variable "app_service_always_on" {
  description = "Keep the Web App warm. Must be false on Free/Shared SKUs."
  type        = bool
  default     = true
}

variable "allowed_client_origin" {
  description = "CORS origin for local or custom-domain clients. Leave empty to use the App Service URL."
  type        = string
  default     = ""
}

variable "tags" {
  description = "Tags applied to Azure resources."
  type        = map(string)
  default = {
    app = "azure-iot-aircon-control"
  }
}
