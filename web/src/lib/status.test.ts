import { describe, expect, it } from "vitest";
import { getLinkStatus, LOST_MS, STALE_MS } from "@/lib/status";

const NOW = 1_000_000;

describe("getLinkStatus", () => {
  it.each([
    { age: 0, expected: "OK" },
    { age: STALE_MS - 1, expected: "OK" },
    { age: STALE_MS, expected: "STALE" },
    { age: LOST_MS - 1, expected: "STALE" },
    { age: LOST_MS, expected: "LOST" },
  ])("returns $expected when telemetry is $age ms old", ({ age, expected }) => {
    expect(getLinkStatus({ connection: "ONLINE", lastSeen: NOW - age, now: NOW })).toBe(expected);
  });

  it("trusts the broker over fresh telemetry", () => {
    expect(getLinkStatus({ connection: "OFFLINE", lastSeen: NOW, now: NOW })).toBe("OFFLINE");
  });

  it("is STALE when the vehicle is online but has sent no telemetry", () => {
    expect(getLinkStatus({ connection: "ONLINE", now: NOW })).toBe("STALE");
  });

  it("is OK when telemetry arrived after the last clock tick", () => {
    expect(getLinkStatus({ lastSeen: NOW + 500, now: NOW })).toBe("OK");
  });
});