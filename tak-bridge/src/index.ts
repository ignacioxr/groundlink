import mqtt from "mqtt";
import { config } from "./config.js";
import { toCotEvent } from "./cot.js";
import { createCotServer } from "./server.js";
import { parseConnectionState, parseTelemetry, type Telemetry } from "./telemetry.js";
import { shouldSend } from "./throttle.js";
import { parseTopic, SUBSCRIPTIONS } from "./topic.js";

const SHUTDOWN_TIMEOUT_MS = 3000;

type TrackState = {
  telemetry: Telemetry;
  lastSentAt?: number;
  offline: boolean;
};

const tracks = new Map<string, TrackState>();

function cotFor(track: TrackState, now: number): string {
  const staleSec = track.offline ? 0 : config.cotStaleSec;

  return toCotEvent({ telemetry: track.telemetry, now, staleSec });
}

const cot = createCotServer({
  port: config.cotPort,
  onClient: (send) => {
    const now = Date.now();
    for (const track of tracks.values()) send(cotFor(track, now));
  },
});

function handleTelemetry(vehicleId: string, raw: string): void {
  const telemetry = parseTelemetry(vehicleId, raw);
  if (!telemetry) return;

  const now = Date.now();
  const previous = tracks.get(vehicleId);
  const track: TrackState = { telemetry, lastSentAt: previous?.lastSentAt, offline: false };
  tracks.set(vehicleId, track);

  if (!shouldSend(track.lastSentAt, now, config.cotMinIntervalMs)) return;

  track.lastSentAt = now;
  cot.broadcast(cotFor(track, now));
}

function handleStatus(vehicleId: string, raw: string): void {
  const track = tracks.get(vehicleId);
  if (!track || parseConnectionState(raw) !== "OFFLINE") return;

  track.offline = true;
  cot.broadcast(cotFor(track, Date.now()));
}

const client = mqtt.connect(config.brokerUrl, {
  clientId: `tak-bridge-${process.pid}`,
});

client.on("connect", () => {
  console.log(`[mqtt] connected to ${config.brokerUrl}`);
  client.subscribe(SUBSCRIPTIONS.telemetry, { qos: 0 });
  client.subscribe(SUBSCRIPTIONS.status, { qos: 1 });
});

client.on("message", (topic, payload) => {
  const parsed = parseTopic(topic);
  if (!parsed) return;

  if (parsed.kind === "telemetry") handleTelemetry(parsed.vehicleId, payload.toString());
  else handleStatus(parsed.vehicleId, payload.toString());
});

client.on("error", (err) => console.error("[mqtt] error:", err.message));

async function shutdown(): Promise<void> {
  console.log("[bridge] shutting down");

  const timeout = new Promise<void>((resolve) => setTimeout(resolve, SHUTDOWN_TIMEOUT_MS));
  await Promise.race([Promise.all([cot.close(), client.endAsync()]), timeout]);

  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);