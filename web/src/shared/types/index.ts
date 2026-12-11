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