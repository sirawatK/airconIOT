import { EventHubConsumerClient, latestEventPosition } from "@azure/event-hubs";
import { config, telemetryIsConfigured } from "../config.js";

function parseJson(value) {
    if (typeof value !== "string") {
        return value;
    }

    try {
        return JSON.parse(value);
    } catch {
        return value;
    }
}

function normalizeTelemetry(body, deviceId = config.defaultDeviceId, source = "azure") {
    let payload = parseJson(body);
    const now = new Date();

    if (payload?.event?.payload) {
        payload = parseJson(payload.event.payload);
    } else if (payload?.payload) {
        payload = parseJson(payload.payload);
    }

    return {
        deviceId,
        source,
        time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        timestamp: now.toISOString(),
        temperature: Number(payload.temperature ?? payload.temp ?? 24),
        humidity: Number(payload.humidity ?? 55),
        power: Number(payload.power ?? payload.powerKw ?? 0.7),
    };
}

function nextSimulatedTelemetry(previous) {
    const now = new Date();
    const nextTemperature = Math.max(18, Math.min(31, previous.temperature + (Math.random() - 0.48) * 0.45));
    const nextHumidity = Math.max(40, Math.min(78, previous.humidity + (Math.random() - 0.5) * 2));
    const nextPower = Math.max(0.3, Math.min(1.6, previous.power + (Math.random() - 0.5) * 0.15));

    return {
        deviceId: config.defaultDeviceId,
        source: "simulator",
        time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        timestamp: now.toISOString(),
        temperature: Number(nextTemperature.toFixed(1)),
        humidity: Math.round(nextHumidity),
        power: Number(nextPower.toFixed(1)),
    };
}

export function startTelemetryStream({ broadcast }) {
    if (!telemetryIsConfigured()) {
        let latest = {
            temperature: 23.6,
            humidity: 55,
            power: 0.7,
        };

        const timer = setInterval(() => {
            latest = nextSimulatedTelemetry(latest);
            broadcast({ type: "telemetry", data: latest });
        }, 3200);

        return {
            mode: "simulation",
            stop: () => clearInterval(timer),
        };
    }

    const consumerClient = new EventHubConsumerClient(config.consumerGroup, config.eventHubConnectionString);
    const subscription = consumerClient.subscribe(
        {
            processEvents: async (events) => {
                for (const event of events) {
                    const deviceId = event.systemProperties?.["iothub-connection-device-id"] ?? config.defaultDeviceId;
                    broadcast({
                        type: "telemetry",
                        data: normalizeTelemetry(event.body, deviceId, "azure"),
                    });
                }
            },
            processError: async (error) => {
                broadcast({
                    type: "error",
                    data: {
                        message: error.message,
                    },
                });
            },
        },
        {
            startPosition: latestEventPosition,
        },
    );

    return {
        mode: "azure",
        stop: async () => {
            await subscription.close();
            await consumerClient.close();
        },
    };
}
