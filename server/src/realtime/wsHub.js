import { WebSocketServer } from 'ws';

export function createWsHub(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const clients = new Set();

  function send(client, message) {
    if (client.readyState === client.OPEN) {
      client.send(JSON.stringify(message));
    }
  }

  wss.on('connection', (client) => {
    clients.add(client);
    send(client, {
      type: 'status',
      data: {
        connected: true,
        message: 'Dashboard WebSocket connected',
      },
    });

    client.on('close', () => {
      clients.delete(client);
    });
  });

  return {
    broadcast(message) {
      for (const client of clients) {
        send(client, message);
      }
    },
    close() {
      wss.close();
    },
  };
}
