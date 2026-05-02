import iothub from 'azure-iothub';
import { config, azureIsConfigured } from '../config.js';

const { Client } = iothub;

function getClient() {
  if (!azureIsConfigured()) {
    return null;
  }

  return Client.fromConnectionString(config.iotHubConnectionString);
}

export async function invokeAirconCommand(deviceId, desiredState) {
  const client = getClient();
  const methodName = desiredState.methodName ?? 'setAirconState';
  const payload = {
    power: desiredState.power,
    targetTemperature: desiredState.targetTemperature,
    mode: desiredState.mode,
    fanSpeed: desiredState.fanSpeed,
    swing: desiredState.swing,
    eco: desiredState.eco,
  };

  if (!client) {
    return {
      mode: 'simulation',
      acknowledged: true,
      deviceId,
      methodName,
      payload,
      message: 'Azure IoT Hub connection string is not configured, so the server simulated the command.',
    };
  }

  const methodParams = {
    methodName,
    payload,
    responseTimeoutInSeconds: 20,
    connectTimeoutInSeconds: 10,
  };

  return new Promise((resolve, reject) => {
    client.invokeDeviceMethod(deviceId, methodParams, (error, result) => {
      if (error) {
        reject(error);
        return;
      }

      resolve({
        mode: 'azure',
        acknowledged: true,
        deviceId,
        methodName,
        result,
      });
    });
  });
}

export async function updateDesiredTwin(deviceId, desiredState) {
  const client = getClient();
  const patch = {
    properties: {
      desired: {
        aircon: desiredState,
        updatedAt: new Date().toISOString(),
      },
    },
  };

  if (!client) {
    return {
      mode: 'simulation',
      acknowledged: true,
      deviceId,
      patch,
    };
  }

  return new Promise((resolve, reject) => {
    client.getTwin(deviceId, (twinError, twin) => {
      if (twinError) {
        reject(twinError);
        return;
      }

      twin.update(patch, (updateError) => {
        if (updateError) {
          reject(updateError);
          return;
        }

        resolve({
          mode: 'azure',
          acknowledged: true,
          deviceId,
          patch,
        });
      });
    });
  });
}
