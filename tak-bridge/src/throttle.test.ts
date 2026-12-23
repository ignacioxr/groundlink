import { describe, expect, it } from "vitest";
import { shouldSend } from "./throttle.js";

const LAST_SENT_AT = 5_000;
const MIN_INTERVAL_MS = 1_000;

describe("shouldSend", () => {
  it("sends the first update", () => {
    expect(shouldSend(undefined, LAST_SENT_AT, MIN_INTERVAL_MS)).toBe(true);
  });

  it.each([
    { elapsed: 200, expected: false },
    { elapsed: MIN_INTERVAL_MS - 1, expected: false },
    { elapsed: MIN_INTERVAL_MS, expected: true },
    { elapsed: MIN_INTERVAL_MS + 1, expected: true },
  ])("returns $expected when $elapsed ms have passed", ({ elapsed, expected }) => {
    expect(shouldSend(LAST_SENT_AT, LAST_SENT_AT + elapsed, MIN_INTERVAL_MS)).toBe(expected);
  });
});
