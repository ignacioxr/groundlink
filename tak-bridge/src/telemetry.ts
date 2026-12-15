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

export const CONNECTION_STATES = ["ONLINE", "OFFLINE"] as const;
export type ConnectionState = (typeof CONNECTION_STATES)[number];

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseObject(raw: string): Record<string, unknown> | null {
  try {
    const data: unknown = JSON.parse(raw);
    return typeof data === "object" && data !== null ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function parseTelemetry(vehicleId: string, raw: string): Telemetry | null {
  const d = parseObject(raw);
  if (!d) return null;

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

export function parseConnectionState(raw: string): ConnectionState | null {
  const state = parseObject(raw)?.state;

  return (CONNECTION_STATES as readonly unknown[]).includes(state) ? (state as ConnectionState) : null;
}