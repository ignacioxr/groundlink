import mqtt, { type MqttClient } from "mqtt";
import { config } from "@/config";
import type { Telemetry } from "@/shared/types";
import { useVehicles } from "@/store/vehicles";

const TELEMETRY_TOPIC = "vehicles/+/telemetry";
const FLUSH_MS = 100;

let client: MqttClient | undefined;
let flushTimer: ReturnType<typeof setInterval> | undefined;
const buffer = new Map<string, Telemetry>();

export function startMqtt() {
  if (client) return;

  client = mqtt.connect(config.mqttUrl);

  client.on("connect", () => {
    console.log(`[mqtt] connected to ${config.mqttUrl}`);

    client?.subscribe(TELEMETRY_TOPIC, { qos: 0 }, (err) => {
      if (err) console.error("[mqtt] subscribe failed", err);
    });
  });

  client.on("message", (_topic, payload) => {
    try {
      const t = JSON.parse(payload.toString()) as Telemetry;
      buffer.set(t.vehicleId, t);
    } catch {
      console.warn("[mqtt] bad payload", payload.toString());
    }
  });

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

function flush() {
  if(buffer.size === 0) return;

  useVehicles.getState().upsertMany([...buffer.values()]);
  buffer.clear();
}

if (import.meta.hot) {
  import.meta.hot.dispose(stopMqtt);
}