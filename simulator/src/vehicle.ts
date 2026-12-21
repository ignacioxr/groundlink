import { movePosition } from "./geo.js";
import type { CommandType, RejectReason, VehicleMode } from "./topics.js";

const SPACING_DEG = 0.005;
const CRUISE_SPEED_MPS = 3;
const MAX_TURN_DEG_PER_SEC = 25;
const BATTERY_DRAIN_PCT_PER_SEC = 0.025;

export type Vehicle = {
  id: string;
  lat: number;
  lon: number;
  headingDeg: number;
  speedMps: number;
  batteryPct: number;
  halted: boolean;
};

export type CommandResult =
  | { ok: true; vehicle: Vehicle }
  | { ok: false; reason: RejectReason };

export function createFleet(count: number, origin: { lat: number; lon: number }): Vehicle[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `ugv-${String(i + 1).padStart(2, "0")}`,
    lat: origin.lat + i * SPACING_DEG,
    lon: origin.lon,
    headingDeg: Math.random() * 360,
    speedMps: CRUISE_SPEED_MPS,
    batteryPct: 100,
    halted: false,
  }));
}

export function step(v: Vehicle, dtSec: number): Vehicle {
  const batteryPct = Math.max(0, v.batteryPct - BATTERY_DRAIN_PCT_PER_SEC * dtSec);

  if (batteryPct === 0) return { ...v, batteryPct, speedMps: 0, halted: true };
  if (v.halted) return { ...v, batteryPct };

  const turn = (Math.random() - 0.5) * 2 * MAX_TURN_DEG_PER_SEC * dtSec;
  const headingDeg = (v.headingDeg + turn + 360) % 360;
  const { lat, lon } = movePosition(v.lat, v.lon, headingDeg, v.speedMps * dtSec);

  return { ...v, lat, lon, headingDeg, batteryPct };
}

export function applyCommand(v: Vehicle, type: CommandType): CommandResult {
  switch (type) {
    case "HALT":
      return { ok: true, vehicle: { ...v, halted: true, speedMps: 0 } };
    case "RESUME":
      if (v.batteryPct <= 0) return { ok: false, reason: "battery-depleted" };
      return { ok: true, vehicle: { ...v, halted: false, speedMps: CRUISE_SPEED_MPS } };
  }
}

export function toTelemetry(v: Vehicle, now: number) {
  const mode: VehicleMode = v.halted ? "IDLE" : "AUTONOMOUS";

  return {
    vehicleId: v.id,
    ts: now,
    lat: v.lat,
    lon: v.lon,
    hae: 0,
    heading: Math.round(v.headingDeg),
    speedMps: v.speedMps,
    battery: Number(v.batteryPct.toFixed(1)),
    gpsDenied: false,
    mode,
  };
}