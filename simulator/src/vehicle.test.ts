import { describe, expect, it } from "vitest";
import { applyCommand, createFleet, step, toTelemetry, type Vehicle } from "./vehicle.js";

const ORIGIN = { lat: 47.6062, lon: -122.3321 };
const ONE_SECOND = 1;

function createVehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  const [vehicle] = createFleet(1, ORIGIN);
  if (!vehicle) throw new Error("createFleet returned an empty fleet");

  return { ...vehicle, ...overrides };
}

const positionOf = ({ lat, lon }: Vehicle) => ({ lat, lon });

describe("step", () => {
  it("moves a vehicle that has battery", () => {
    const vehicle = createVehicle();

    expect(positionOf(step(vehicle, ONE_SECOND))).not.toEqual(positionOf(vehicle));
  });

  it("does not move a halted vehicle", () => {
    const vehicle = createVehicle({ halted: true, speedMps: 0 });

    expect(positionOf(step(vehicle, ONE_SECOND))).toEqual(positionOf(vehicle));
  });

  it("stops the vehicle when the battery runs out", () => {
    const vehicle = createVehicle({ batteryPct: 0.001 });
    const next = step(vehicle, ONE_SECOND);

    expect(next.batteryPct).toBe(0);
    expect(next.speedMps).toBe(0);
    expect(positionOf(next)).toEqual(positionOf(vehicle));
  });

  it("reports a depleted vehicle as IDLE", () => {
    const next = step(createVehicle({ batteryPct: 0 }), ONE_SECOND);

    expect(toTelemetry(next, 0).mode).toBe("IDLE");
  });
});

describe("applyCommand", () => {
  it("rejects RESUME when the battery is depleted", () => {
    const vehicle = createVehicle({ batteryPct: 0, halted: true, speedMps: 0 });

    expect(applyCommand(vehicle, "RESUME")).toEqual({ ok: false, reason: "battery-depleted" });
  });

  it("resumes a halted vehicle that has battery", () => {
    const halted = createVehicle({ halted: true, speedMps: 0 });
    const result = applyCommand(halted, "RESUME");

    expect(result).toMatchObject({ ok: true, vehicle: { halted: false } });
  });
});