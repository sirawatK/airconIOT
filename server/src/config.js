import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: Number(process.env.PORT ?? 8787),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://127.0.0.1:5173',
  iotHubConnectionString: process.env.IOTHUB_CONNECTION_STRING ?? '',
  eventHubConnectionString: process.env.IOTHUB_EVENTHUB_CONNECTION_STRING ?? '',
  consumerGroup: process.env.IOTHUB_CONSUMER_GROUP ?? '$Default',
  defaultDeviceId: process.env.IOTHUB_DEVICE_ID ?? 'ESP32_AC_01',
};

export function azureIsConfigured() {
  return config.iotHubConnectionString.startsWith('HostName=');
}

export function telemetryIsConfigured() {
  return (
    config.eventHubConnectionString.startsWith('Endpoint=sb://') &&
    config.eventHubConnectionString.includes('EntityPath=') &&
    !config.eventHubConnectionString.includes('your-')
  );
}
