import type { LinkStatus } from "@/lib/status";
import type { CommandAck, CommandState, CommandType, VehicleCommand } from "@/shared/types";

export type TrackedCommand = VehicleCommand & {
  state: CommandState;
  reason?: string;
};

const UNREACHABLE_LINKS: readonly LinkStatus[] = ["LOST", "OFFLINE"];

export function canSendCommand(
  type: CommandType,
  link: LinkStatus,
  current: TrackedCommand | undefined
): boolean {
  if (UNREACHABLE_LINKS.includes(link)) return false;
  if (type === "HALT") return true;

  return current?.state !== "PENDING";
}

export function resolveAck(current: TrackedCommand | undefined, ack: CommandAck): TrackedCommand | undefined {
  if (!current || current.commandId !== ack.commandId) return current;
  if (current.state === ack.status) return current;

  return { ...current, state: ack.status, reason: ack.reason };
}

export function resolveTimeout(current: TrackedCommand | undefined, commandId: string): TrackedCommand | undefined {
  if (!current || current.commandId !== commandId || current.state !== "PENDING") return current;

  return { ...current, state: "TIMEOUT" };
}