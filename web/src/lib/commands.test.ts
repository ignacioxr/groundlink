import { describe, expect, it } from "vitest";
import { canSendCommand, resolveAck, resolveTimeout, type TrackedCommand } from "@/lib/commands";
import type { CommandAck } from "@/shared/types";

const pendingHalt: TrackedCommand = {
  commandId: "cmd-1",
  type: "HALT",
  issuedAt: 0,
  state: "PENDING",
};

const acceptedAck: CommandAck = {
  commandId: "cmd-1",
  vehicleId: "ugv-01",
  status: "ACCEPTED",
};

describe("canSendCommand", () => {
  it("allows HALT while another command is pending", () => {
    expect(canSendCommand("HALT", "OK", pendingHalt)).toBe(true);
  });

  it("blocks RESUME while another command is pending", () => {
    expect(canSendCommand("RESUME", "OK", pendingHalt)).toBe(false);
  });

  it.each(["LOST", "OFFLINE"] as const)("blocks every command when the link is %s", (link) => {
    expect(canSendCommand("HALT", link, undefined)).toBe(false);
    expect(canSendCommand("RESUME", link, undefined)).toBe(false);
  });
});

describe("resolveAck", () => {
  it("applies the ack to the matching command", () => {
    expect(resolveAck(pendingHalt, acceptedAck)?.state).toBe("ACCEPTED");
  });

  it("ignores an ack for an older command", () => {
    expect(resolveAck(pendingHalt, { ...acceptedAck, commandId: "cmd-0" })).toBe(pendingHalt);
  });

  it("lets a late ack resolve a timed out command", () => {
    const timedOut: TrackedCommand = { ...pendingHalt, state: "TIMEOUT" };

    expect(resolveAck(timedOut, acceptedAck)?.state).toBe("ACCEPTED");
  });

  it("keeps the same reference for a duplicate ack", () => {
    const accepted: TrackedCommand = { ...pendingHalt, state: "ACCEPTED" };

    expect(resolveAck(accepted, acceptedAck)).toBe(accepted);
  });
});

describe("resolveTimeout", () => {
  it("marks a pending command as timed out", () => {
    expect(resolveTimeout(pendingHalt, "cmd-1")?.state).toBe("TIMEOUT");
  });

  it("does not overwrite a command that was already acknowledged", () => {
    const accepted: TrackedCommand = { ...pendingHalt, state: "ACCEPTED" };

    expect(resolveTimeout(accepted, "cmd-1")).toBe(accepted);
  });
});