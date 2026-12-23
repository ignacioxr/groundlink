import { describe, expect, it } from "vitest";
import { escapeXml, toCotEvent } from "./cot.js";
import type { Telemetry } from "./telemetry.js";

const NOW = Date.UTC(2026, 0, 1, 12, 0, 0);
const STALE_SEC = 10;

const telemetry: Telemetry = {
  vehicleId: "ugv-01",
  ts: 0,
  lat: 47.6062,
  lon: -122.3321,
  hae: 0,
  heading: 90,
  speedMps: 3,
  battery: 80,
  gpsDenied: false,
};

const createEvent = (overrides: Partial<Telemetry> = {}, staleSec = STALE_SEC) =>
  toCotEvent({ telemetry: { ...telemetry, ...overrides }, now: NOW, staleSec });

describe("escapeXml", () => {
  it("escapes every reserved XML character", () => {
    expect(escapeXml(`<a & "b" 'c'>`)).toBe("&lt;a &amp; &quot;b&quot; &apos;c&apos;&gt;");
  });

  it("leaves a normal vehicle id unchanged", () => {
    expect(escapeXml("ugv-01")).toBe("ugv-01");
  });
});

describe("toCotEvent", () => {
  it("has no XML declaration, so events can be streamed one after another", () => {
    const event = createEvent();

    expect(event).not.toContain("<?xml");
    expect(event).toMatch(/^<event .*<\/event>$/);
  });

  it("identifies the vehicle with a stable uid, a type and a callsign", () => {
    const event = createEvent();

    expect(event).toContain('uid="groundlink.ugv-01"');
    expect(event).toContain('type="a-f-G-E-V"');
    expect(event).toContain('<contact callsign="ugv-01"/>');
  });

  it("maps position, heading and speed", () => {
    const event = createEvent();

    expect(event).toContain('<point lat="47.6062" lon="-122.3321" hae="0"');
    expect(event).toContain('<track course="90" speed="3"/>');
  });

  it("goes stale after the configured time", () => {
    const event = createEvent();

    expect(event).toContain('time="2026-01-01T12:00:00.000Z"');
    expect(event).toContain('stale="2026-01-01T12:00:10.000Z"');
  });

  it("is stale immediately when staleSec is 0", () => {
    expect(createEvent({}, 0)).toContain('stale="2026-01-01T12:00:00.000Z"');
  });

  it("reports a GPS position with a known error", () => {
    const event = createEvent();

    expect(event).toContain('how="m-g"');
    expect(event).toContain('ce="10" le="15"');
  });

  it("reports an estimated position with an unknown error when GPS is denied", () => {
    const event = createEvent({ gpsDenied: true });

    expect(event).toContain('how="h-e"');
    expect(event).toContain('ce="9999999" le="9999999"');
  });

  it("escapes the vehicle id in the uid and the callsign", () => {
    const event = createEvent({ vehicleId: `a"<b` });

    expect(event).toContain('uid="groundlink.a&quot;&lt;b"');
    expect(event).toContain('callsign="a&quot;&lt;b"');
  });
});
