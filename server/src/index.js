import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { config, azureIsConfigured, telemetryIsConfigured } from './config.js';
import { createWsHub } from './realtime/wsHub.js';
import { createDeviceRouter } from './routes/devices.js';
import { startTelemetryStream } from './services/telemetryService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.resolve(__dirname, '../../client/dist');

const app = express();
const server = http.createServer(app);
const wsHub = createWsHub(server);

app.use(
  cors({
    origin: config.clientOrigin,
  }),
);
app.use(express.json());

app.get('/health', (_request, response) => {
  response.json({
    ok: true,
    service: 'aircon-iot-api',
  });
});

app.use('/api', createDeviceRouter({ broadcast: wsHub.broadcast }));

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(clientDistPath));
  app.get('*', (request, response, next) => {
    if (request.path.startsWith('/api') || request.path.startsWith('/ws')) {
      next();
      return;
    }

    response.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({
    ok: false,
    message: error.message ?? 'Unexpected server error',
  });
});

const telemetry = startTelemetryStream({ broadcast: wsHub.broadcast });

server.listen(config.port, () => {
  console.log(`API listening on port ${config.port}`);
  console.log(`Command mode: ${azureIsConfigured() ? 'Azure IoT Hub' : 'simulation'}`);
  console.log(`Telemetry mode: ${telemetryIsConfigured() ? 'Azure Event Hub-compatible endpoint' : 'simulation'}`);
  console.log(`WebSocket path: /ws`);
});

function shutdown() {
  Promise.resolve(telemetry.stop())
    .catch((error) => console.error(error))
    .finally(() => {
      wsHub.close();
      server.close(() => process.exit(0));
    });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
