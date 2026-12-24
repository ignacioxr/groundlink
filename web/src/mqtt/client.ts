import mqtt, { type MqttClient } from "mqtt";
import { config } from "@/config";
import { parseTopic, SUBSCRIPTIONS, topics } from "@/mqtt/topics";
import type { CommandAck, CommandType, Telemetry, VehicleCommand, VehicleStatusMessage } from "@/shared/types";
import { useCommands } from "@/store/commands";
import { useVehicles } from "@/store/vehicles";

const FLUSH_MS = 100;
const COMMAND_TIMEOUT_MS = 5000;
const RESUME_EXPIRY_SEC = 5;
const MQTT_PROTOCOL_VERSION = 5;

let client: MqttClient | undefined;
let flushTimer: ReturnType<typeof setInterval> | undefined;
const buffer = new Map<string, Telemetry>();
const commandTimers = new Set<ReturnType<typeof setTimeout>>();
const decoder = new TextDecoder();

export function startMqtt() {
  if (client) return;

  client = mqtt.connect(config.mqttUrl, { protocolVersion: MQTT_PROTOCOL_VERSION });

  client.on("connect", () => {
    console.log(`[mqtt] connected to ${config.mqttUrl}`);

    client?.subscribe(SUBSCRIPTIONS, { qos: 1 }, (err) => {
      if (err) console.error("[mqtt] subscribe failed", err);
    });
  });

  client.on("message", handleMessage);
  client.on("reconnect", () => console.warn("[mqtt] reconnecting..."));
  client.on("error", (err) => console.error("[mqtt]", err));

  flushTimer = setInterval(flush, FLUSH_MS);
}

export function stopMqtt() {
  clearInterval(flushTimer);
  flushTimer = undefined;
  buffer.clear();

  for (const timer of commandTimers) clearTimeout(timer);
  commandTimers.clear();

  client?.end(true);
  client = undefined;
}

export function sendCommand(vehicleId: string, type: CommandType) {
  const command: VehicleCommand = { commandId: crypto.randomUUID(), type, issuedAt: Date.now() };
  const { track, markTimedOut } = useCommands.getState();

  if (!client?.connected) {
    track(vehicleId, { ...command, state: "REJECTED", reason: "console-offline" });
    return;
  }

  track(vehicleId, { ...command, state: "PENDING" });

  const properties = type === "RESUME" ? { messageExpiryInterval: RESUME_EXPIRY_SEC } : undefined;

  client.publish(topics.commands(vehicleId), JSON.stringify(command), { qos: 1, properties }, (err) => {
    if (err) console.error("[mqtt] command publish failed", err);
  });

  const timer = setTimeout(() => {
    commandTimers.delete(timer);
    markTimedOut(vehicleId, command.commandId);
  }, COMMAND_TIMEOUT_MS);

  commandTimers.add(timer);
}

function handleMessage(topic: string, payload: Uint8Array) {
  const route = parseTopic(topic);

  if (!route || payload.length === 0) return;

  let data: unknown;

  try {
    data = JSON.parse(decoder.decode(payload));
  } catch {
    console.warn("[mqtt] bad payload on", topic);
    return;
  }

  const { vehicleId, kind } = route;

  switch (kind) {
    case "telemetry":
      buffer.set(vehicleId, { ...(data as Telemetry), vehicleId });
      break;
    case "status":
      useVehicles.getState().setConnection({ ...(data as VehicleStatusMessage), vehicleId });
      break;
    case "commands/ack":
      useCommands.getState().receiveAck(vehicleId, { ...(data as CommandAck), vehicleId });
      break;
  }
}

function flush() {
  if (buffer.size === 0) return;

  useVehicles.getState().upsertMany([...buffer.values()]);
  buffer.clear();
}

if (import.meta.hot) {
  import.meta.hot.dispose(stopMqtt);
}