import { COMMAND_TYPES, type CommandAck, type CommandType, type VehicleCommand } from "./topics.js";

export const MAX_COMMAND_AGE_MS = 5000;

export type ParsedCommand =
  | { kind: "valid"; command: VehicleCommand }
  | { kind: "invalid"; commandId: string }
  | { kind: "unreadable" };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isCommandType = (value: unknown): value is CommandType =>
  typeof value === "string" && (COMMAND_TYPES as readonly string[]).includes(value);

export const isCommandExpired = (command: VehicleCommand, now: number): boolean => {
  if (command.type === "HALT") return false;

  return Math.abs(now - command.issuedAt) > MAX_COMMAND_AGE_MS;
}


export function parseCommand(raw: string): ParsedCommand {
  let data: unknown;

  try {
    data = JSON.parse(raw);
  } catch {
    return { kind: "unreadable" };
  }

  if (!isRecord(data)) return { kind: "unreadable" };

  const { commandId } = data;
  if (typeof commandId !== "string" || commandId === "") return { kind: "unreadable" };

  const { type, issuedAt } = data;
  if (!isCommandType(type) || typeof issuedAt !== "number") return { kind: "invalid", commandId };

  return { kind: "valid", command: { commandId, type, issuedAt } };
}

export function createAckLog(maxEntries: number) {
  const acks = new Map<string, CommandAck>();

  return {
    get: (commandId: string) => acks.get(commandId),
    remember(ack: CommandAck) {
      acks.set(ack.commandId, ack);

      if (acks.size > maxEntries) {
        const oldest = acks.keys().next().value;
        if (oldest !== undefined) acks.delete(oldest);
      }
    },
  };
}

export type AckLog = ReturnType<typeof createAckLog>;