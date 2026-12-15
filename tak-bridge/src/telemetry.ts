export const TELEMETRY_SUBSCRIPTION = "vehicles/+/telemetry";

const TELEMETRY_TOPIC = /^vehicles\/([^/]+)\/telemetry$/;

export type Telemetry = {
  vehicleId: string;
  ts: number;
  lat: number;
  lon: number;
  hae: number;
  heading: number;
  speedMps: number;
  battery: number;
  gpsDenied: boolean;
};

export function vehicleIdFromTopic(topic: string): string | null {
  return TELEMETRY_TOPIC.exec(topic)?.[1] ?? null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function parseTelemetry(vehicleId: string, raw: string): Telemetry | null {
  let data: unknown;

  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }

  if (typeof data !== "object" || data === null) return null;

  const d = data as Record<string, unknown>;
  const numbers = [d.ts, d.lat, d.lon, d.hae, d.heading, d.speedMps, d.battery];

  if (!numbers.every(isFiniteNumber)) return null;

  return {
    vehicleId,
    ts: d.ts as number,
    lat: d.lat as number,
    lon: d.lon as number,
    hae: d.hae as number,
    heading: d.heading as number,
    speedMps: d.speedMps as number,
    battery: d.battery as number,
    gpsDenied: d.gpsDenied === true,
  };
}
