import mqtt, { MqttClient } from "mqtt";
import { createFleet, step, toTelemetry } from "./vehicle.js";
import { config } from "./config.js";
import { topics, VehicleStatusMessage } from "./topics.js";

const statusPayload = (msg: VehicleStatusMessage) => JSON.stringify(msg);

let fleet = createFleet(config.vehicleCount, config.origin);
const clients = new Map<string, MqttClient>();

for (const v of fleet) clients.set(v.id, connectVehicle(v.id));

function connectVehicle(id: string): MqttClient {
  const client = mqtt.connect(config.brokerUrl, {
    clientId: `sim-${id}`,
    keepalive: config.keepaliveSec,
    will: {
      topic: topics.status(id),
      payload: statusPayload({ vehicleId: id, state: "OFFLINE", reason: "connection-lost" }),
      qos: 1,
      retain: true
    }
  });

  client.on("connect", () => {
    console.log(`[sim] ${id} connected`);
    client.publish(
      topics.status(id),
      statusPayload({ vehicleId: id, state: "ONLINE", reason: "connected" }),
      { qos: 1, retain: true }
    );
  });

  client.on("error", (err) => console.error(`[sim] ${id} MQTT error:`, err.message));

  return client;
}

let lastTick = Date.now();
const timer = setInterval(tick, 1000 / config.publishHz);

function tick() {
  const now = Date.now();
  const dtSec = (now - lastTick) / 1000;
  lastTick = now;

  fleet = fleet.map((v) => step(v, dtSec));

  for (const v of fleet) {
    const client = clients.get(v.id);

    if (!client?.connected) continue;
    client.publish(topics.telemetry(v.id), JSON.stringify(toTelemetry(v, now)), { qos: 0 });
  }
}

let shuttingDown = false;

async function shutdown() {
  if (shuttingDown) return;
  
  shuttingDown = true;
  console.log("[sim] shutting down");
  clearInterval(timer);

  await Promise.allSettled(
    [...clients].map(async ([id, client]) => {
      if (client.connected) {
        await client.publishAsync(
          topics.status(id),
          statusPayload({ vehicleId: id, state: "OFFLINE", reason: "shutdown" }),
          { qos: 1, retain: true }
        );
      }

      await client.endAsync();
    })
  );
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);