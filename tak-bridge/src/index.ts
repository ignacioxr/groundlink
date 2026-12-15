import mqtt from "mqtt";
import { config } from "./config.js";
import { toCotEvent } from "./cot.js";
import { parseTelemetry, TELEMETRY_SUBSCRIPTION, vehicleIdFromTopic } from "./telemetry.js";

const client = mqtt.connect(config.brokerUrl, {
  clientId: `tak-bridge-${process.pid}`,
});

client.on("connect", () => {
  console.log(`[bridge] connected to ${config.brokerUrl}`);
  client.subscribe(TELEMETRY_SUBSCRIPTION, { qos: 0 });
});

client.on("message", (topic, payload) => {
  const vehicleId = vehicleIdFromTopic(topic);
  if (!vehicleId) return;

  const telemetry = parseTelemetry(vehicleId, payload.toString());
  if (!telemetry) return;

  console.log(toCotEvent({ telemetry, now: Date.now(), staleSec: config.cotStaleSec }));
});

client.on("error", (err) => console.error("[bridge] mqtt error:", err.message));

process.on("SIGINT", async () => {
  await client.endAsync();
  process.exit(0);
});
