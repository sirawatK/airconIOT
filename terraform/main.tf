locals {
  normalized_project = lower(replace(var.project_name, "_", "-"))
  suffix             = random_string.suffix.result
  name_prefix        = "${local.normalized_project}-${var.environment}-${local.suffix}"
  resource_group     = var.resource_group_name != "" ? var.resource_group_name : "rg-${local.name_prefix}"
}

resource "random_string" "suffix" {
  length  = 5
  lower   = true
  numeric = true
  special = false
  upper   = false
}

resource "azurerm_resource_group" "main" {
  name     = local.resource_group
  location = var.location
  tags     = var.tags
}

resource "azurerm_log_analytics_workspace" "main" {
  name                = "law-${local.name_prefix}"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  sku                 = "PerGB2018"
  retention_in_days   = 30
  tags                = var.tags
}

resource "azurerm_application_insights" "main" {
  name                = "appi-${local.name_prefix}"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  workspace_id        = azurerm_log_analytics_workspace.main.id
  application_type    = "web"
  tags                = var.tags
}

resource "azurerm_iothub" "main" {
  name                = "iot-${local.name_prefix}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  tags                = var.tags

  sku {
    name     = var.iot_hub_sku
    capacity = var.iot_hub_capacity
  }
}

resource "azurerm_iothub_consumer_group" "dashboard" {
  name                   = var.consumer_group_name
  iothub_name            = azurerm_iothub.main.name
  eventhub_endpoint_name = "events"
  resource_group_name    = azurerm_resource_group.main.name
}

resource "azurerm_iothub_shared_access_policy" "backend" {
  name                = "backend-service"
  resource_group_name = azurerm_resource_group.main.name
  iothub_name         = azurerm_iothub.main.name

  registry_read   = true
  registry_write  = true
  service_connect = true
  device_connect  = false
}

resource "null_resource" "device_identity" {
  triggers = {
    iothub_name         = azurerm_iothub.main.name
    resource_group_name = azurerm_resource_group.main.name
    device_id           = var.device_id
  }

  provisioner "local-exec" {
    interpreter = ["PowerShell", "-Command"]
    command     = <<-EOT
      $ErrorActionPreference = "Stop"
      az extension add --name azure-iot --upgrade --only-show-errors 2>$null
      az iot hub device-identity show --hub-name "${azurerm_iothub.main.name}" --device-id "${var.device_id}" --only-show-errors 1>$null 2>$null
      if ($LASTEXITCODE -ne 0) {
        az iot hub device-identity create --hub-name "${azurerm_iothub.main.name}" --device-id "${var.device_id}" --only-show-errors
      }
    EOT
  }
}

resource "azurerm_service_plan" "main" {
  name                = "asp-${local.name_prefix}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  os_type             = "Linux"
  sku_name            = var.app_service_sku_name
  tags                = var.tags
}

resource "azurerm_linux_web_app" "main" {
  name                = "app-${local.name_prefix}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id
  https_only          = true
  tags                = var.tags

  site_config {
    always_on          = var.app_service_always_on
    websockets_enabled = true
    app_command_line   = "npm start"

    application_stack {
      node_version = var.node_version
    }
  }

  app_settings = {
    NODE_ENV                                   = "production"
    PORT                                       = "8080"
    SCM_DO_BUILD_DURING_DEPLOYMENT             = "true"
    ENABLE_ORYX_BUILD                          = "true"
    WEBSITE_NODE_DEFAULT_VERSION               = "~22"
    CLIENT_ORIGIN                              = var.allowed_client_origin != "" ? var.allowed_client_origin : "https://app-${local.name_prefix}.azurewebsites.net"
    IOTHUB_DEVICE_ID                           = var.device_id
    IOTHUB_CONNECTION_STRING                   = azurerm_iothub_shared_access_policy.backend.primary_connection_string
    IOTHUB_EVENTHUB_CONNECTION_STRING          = "Endpoint=${azurerm_iothub.main.event_hub_events_endpoint};SharedAccessKeyName=${azurerm_iothub_shared_access_policy.backend.name};SharedAccessKey=${azurerm_iothub_shared_access_policy.backend.primary_key};EntityPath=${azurerm_iothub.main.event_hub_events_path}"
    IOTHUB_CONSUMER_GROUP                      = azurerm_iothub_consumer_group.dashboard.name
    APPLICATIONINSIGHTS_CONNECTION_STRING      = azurerm_application_insights.main.connection_string
    ApplicationInsightsAgent_EXTENSION_VERSION = "~3"
  }

  logs {
    application_logs {
      file_system_level = "Information"
    }

    http_logs {
      file_system {
        retention_in_days = 7
        retention_in_mb   = 35
      }
    }
  }

  depends_on = [
    null_resource.device_identity
  ]
}
