import express from 'express';
import { config, azureIsConfigured, telemetryIsConfigured } from '../config.js';
import { invokeAirconCommand, updateDesiredTwin } from '../services/iotHubService.js';

export function createDeviceRouter({ broadcast }) {
  const router = express.Router();

  router.get('/status', (_request, response) => {
    response.json({
      ok: true,
      defaultDeviceId: config.defaultDeviceId,
      azureConfigured: azureIsConfigured(),
      telemetryConfigured: telemetryIsConfigured(),
      websocketPath: '/ws',
    });
  });

  router.post('/devices/:deviceId/commands', async (request, response, next) => {
    try {
      const { deviceId } = request.params;
      const desiredState = request.body ?? {};
      const result = await invokeAirconCommand(deviceId, desiredState);

      broadcast({
        type: 'command',
        data: {
          deviceId,
          desiredState,
          result,
          timestamp: new Date().toISOString(),
        },
      });

      response.json(result);
    } catch (error) {
      next(error);
    }
  });

  router.patch('/devices/:deviceId/twin', async (request, response, next) => {
    try {
      const { deviceId } = request.params;
      const desiredState = request.body ?? {};
      const result = await updateDesiredTwin(deviceId, desiredState);

      broadcast({
        type: 'twin',
        data: {
          deviceId,
          desiredState,
          result,
          timestamp: new Date().toISOString(),
        },
      });

      response.json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
