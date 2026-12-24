import { setTimeout as delay } from "node:timers/promises";
import mqtt, { type MqttClient } from "mqtt";
import { applyCommand, createFleet, step, toTelemetry } from "./vehicle.js";
import { config } from "./config.js";
import { createAckLog, isCommandExpired, parseCommand, type AckLog } from "./commands.js";
import { topics, type CommandAck, type VehicleCommand, type VehicleStatusMessage } from "./topics.js";

const MAX_STEP_SEC = 0.5;
const SHUTDOWN_TIMEOUT_MS = 3000;
const MAX_REMEMBERED_COMMANDS = 100;

const statusPayload = (msg: VehicleStatusMessage) => JSON.stringify(msg);

let fleet = createFleet(config.vehicleCount, config.origin);
const clients = new Map<string, MqttClient>();

for (const v of fleet) clients.set(v.id, connectVehicle(v.id));

function connectVehicle(id: string): MqttClient {
  const ackLog = createAckLog(MAX_REMEMBERED_COMMANDS);
  const client = mqtt.connect(config.brokerUrl, {
    clientId: `sim-${id}`,
    keepalive: config.keepaliveSec,
    will: {
      topic: topics.status(id),
      payload: statusPayload({ vehicleId: id, state: "OFFLINE", reason: "connection-lost" }),
      qos: 1,
      retain: true,
    },
  });

  client.on("connect", () => {
    console.log(`[sim] ${id} connected`);
    client.publish(
      topics.status(id),
      statusPayload({ vehicleId: id, state: "ONLINE", reason: "connected" }),
      { qos: 1, retain: true }
    );
    client.subscribe(topics.commands(id), { qos: 1 }, (err) => {
      if (err) console.error(`[sim] ${id} subscribe failed:`, err.message);
    });
  });

  client.on("message", (_topic, payload) => handleCommand(id, client, ackLog, payload.toString()));
  client.on("error", (err) => console.error(`[sim] ${id} MQTT error:`, err.message));

  return client;
}

function handleCommand(vehicleId: string, client: MqttClient, ackLog: AckLog, raw: string) {
  const parsed = parseCommand(raw);

  if (parsed.kind === "unreadable") {
    console.warn(`[sim] ${vehicleId} dropped unreadable command`);
    return;
  }

  const commandId = parsed.kind === "valid" ? parsed.command.commandId : parsed.commandId;
  const previous = ackLog.get(commandId);

  if (previous) {
    console.log(`[sim] ${vehicleId} duplicate ${commandId}, re-sending ack`);
    publishAck(client, previous);
    return;
  }

  const ack: CommandAck =
    parsed.kind === "valid"
      ? execute(vehicleId, parsed.command)
      : { commandId, vehicleId, status: "REJECTED", reason: "invalid-command" };

  ackLog.remember(ack);
  publishAck(client, ack);
}

function execute(vehicleId: string, command: VehicleCommand): CommandAck {
  const { commandId, type } = command;
  const vehicle = fleet.find((v) => v.id === vehicleId);

  if (!vehicle) return { commandId, vehicleId, status: "REJECTED", reason: "invalid-command" };

  if (isCommandExpired(command, Date.now())) {
    console.log(`[sim] ${vehicleId} ${type} rejected: command-expired`);
    return { commandId, vehicleId, status: "REJECTED", reason: "command-expired" };
  }

  const result = applyCommand(vehicle, type);

  if (!result.ok) {
    console.log(`[sim] ${vehicleId} ${type} rejected: ${result.reason}`);
    return { commandId, vehicleId, status: "REJECTED", reason: result.reason };
  }

  fleet = fleet.map((v) => (v.id === vehicleId ? result.vehicle : v));
  console.log(`[sim] ${vehicleId} ${type} accepted`);

  return { commandId, vehicleId, status: "ACCEPTED" };
}

function publishAck(client: MqttClient, ack: CommandAck) {
  client.publish(topics.commandAck(ack.vehicleId), JSON.stringify(ack), { qos: 1 });
}

let lastTick = Date.now();
const timer = setInterval(tick, 1000 / config.publishHz);

function tick() {
  const now = Date.now();
  const dtSec = Math.min((now - lastTick) / 1000, MAX_STEP_SEC);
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

  const goOffline = Promise.allSettled(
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
  ).then(() => true);

  const finished = await Promise.race([goOffline, delay(SHUTDOWN_TIMEOUT_MS, false)]);

  if (!finished) console.warn(`[sim] shutdown timed out after ${SHUTDOWN_TIMEOUT_MS} ms`);
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);