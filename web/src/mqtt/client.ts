import mqtt, { type MqttClient } from "mqtt";
import { config } from "../config";

const TELEMETRY_TOPIC = "vehicles/+/telemetry";

let client: MqttClient | undefined;

export function startMqtt() {
  if (client) return;

  client = mqtt.connect(config.mqttUrl);

  client.on("connect", () => {
    console.log(`[mqtt] connected to ${config.mqttUrl}`);
    client?.subscribe(TELEMETRY_TOPIC, { qos: 0 }, (err) => {
      if (err) console.error("[mqtt] subscribe failed", err);
    });
  });

  client.on("message", (topic, payload) => {
    try {
      console.log(topic, JSON.parse(payload.toString()));
    } catch {
      console.warn("[mqtt] bad payload", payload.toString());
    }
  });

  client.on("reconnect", () => console.warn("[mqtt] reconnecting..."));
  client.on("error", (err) => console.error("[mqtt]", err));
}

export function stopMqtt() {
  client?.end(true);
  client = undefined;
}

if (import.meta.hot) {
  import.meta.hot.dispose(stopMqtt);
}