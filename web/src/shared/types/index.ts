export type Mode = "AUTONOMOUS" | "MANUAL" | "IDLE";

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
  mode: Mode;
};

export const CONNECTION_STATES = ["ONLINE", "OFFLINE"] as const;
export type ConnectionState = (typeof CONNECTION_STATES)[number];

export const CONNECTION_REASONS = ["connected", "shutdown", "connection-lost"] as const;
export type ConnectionReason = (typeof CONNECTION_REASONS)[number];

export type VehicleStatusMessage = {
  vehicleId: string;
  state: ConnectionState;
  reason: ConnectionReason;
};
