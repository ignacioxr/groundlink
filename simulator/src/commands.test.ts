import { describe, expect, it } from "vitest";
import { isCommandExpired, MAX_COMMAND_AGE_MS } from "./commands.js";
import type { CommandType, VehicleCommand } from "./topics.js";

const NOW = 1_000_000;
const ONE_HOUR_MS = 3_600_000;

const createCommand = (type: CommandType, ageMs: number): VehicleCommand => ({
  commandId: "cmd-1",
  type,
  issuedAt: NOW - ageMs,
});

describe("isCommandExpired", () => {
  it.each([
    { ageMs: 0, expected: false },
    { ageMs: 2_000, expected: false },
    { ageMs: MAX_COMMAND_AGE_MS, expected: false },
    { ageMs: MAX_COMMAND_AGE_MS + 1, expected: true },
    { ageMs: -MAX_COMMAND_AGE_MS, expected: false },
    { ageMs: -MAX_COMMAND_AGE_MS - 1, expected: true },
  ])("returns $expected for a RESUME that is $ageMs ms old", ({ ageMs, expected }) => {
    expect(isCommandExpired(createCommand("RESUME", ageMs), NOW)).toBe(expected);
  });

  it.each([ONE_HOUR_MS, -ONE_HOUR_MS])("never expires a HALT that is %i ms old", (ageMs) => {
    expect(isCommandExpired(createCommand("HALT", ageMs), NOW)).toBe(false);
  });
});