import mqtt, { type MqttClient } from "mqtt";
import { config } from "@/config";
import type { Telemetry, VehicleStatusMessage } from "@/shared/types";
import { useVehicles } from "@/store/vehicles";

const SUBSCRIPTIONS = ["vehicles/+/telemetry", "vehicles/+/status"];
const FLUSH_MS = 100;

let client: MqttClient | undefined;
let flushTimer: ReturnType<typeof setInterval> | undefined;
const buffer = new Map<string, Telemetry>();
const decoder = new TextDecoder();

export function startMqtt() {
  if (client) return;

  client = mqtt.connect(config.mqttUrl);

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

  client?.end(true);
  client = undefined;
}

function handleMessage(topic: string, payload: Uint8Array) {
  const [, vehicleId, kind] = topic.split("/");

  if (!vehicleId || payload.length === 0) return;

  let data: unknown;

  try {
    data = JSON.parse(decoder.decode(payload));
  } catch {
    console.warn("[mqtt] bad payload on", topic);
    return;
  }

  switch (kind) {
    case "telemetry":
      buffer.set(vehicleId, data as Telemetry);
      break;
    case "status":
      useVehicles.getState().setConnection(data as VehicleStatusMessage);
      break;
  }
}

function flush() {
  if(buffer.size === 0) return;

  useVehicles.getState().upsertMany([...buffer.values()]);
  buffer.clear();
}

if (import.meta.hot) {
  import.meta.hot.dispose(stopMqtt);
}