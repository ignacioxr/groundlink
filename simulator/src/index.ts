import mqtt from "mqtt";
import { createFleet, step, toTelemetry } from "./vehicle.js";
import { config } from "./config.js";

const telemetryTopic = (id: string) => `vehicles/${id}/telemetry`;

let fleet = createFleet(config.vehicleCount, config.origin);
let timer: NodeJS.Timeout | undefined;
let lastTick = Date.now();

const client = mqtt.connect(config.brokerUrl);

client.on("connect", () => {
  console.log(`[sim] connected to ${config.brokerUrl}: ${fleet.length} vehicles @ ${config.publishHz} Hz`);

  if(timer) return;

  lastTick = Date.now();
  timer = setInterval(tick, 1000 / config.publishHz);
});

client.on("reconnect", () => console.warn("[sim] reconnecting..."));
client.on("error", (err) => console.error("[sim] MQTT error:", err.message));

function tick() {
  const now = Date.now();
  const dtSec = (now - lastTick) / 1000;
  lastTick = now;

  fleet = fleet.map((v) => step(v, dtSec));

  for(const v of fleet) {
    client.publish(telemetryTopic(v.id), JSON.stringify(toTelemetry(v, now)), { qos: 0 });
  }
}

function shutdown() {
  console.log("[sim] shutting down");

  clearInterval(timer);
  client.end(false, {}, () => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);