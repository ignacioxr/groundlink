import type { ConnectionState } from "@/shared/types";

export type LinkStatus = "OK" | "STALE" | "LOST" | "OFFLINE";

export const STALE_MS = 1500;
export const LOST_MS = 5000;

type LinkInput = {
  connection?: ConnectionState;
  lastSeen?: number;
  now: number;
};

export function getLinkStatus({ connection, lastSeen, now }: LinkInput): LinkStatus {
  if (connection === "OFFLINE") return "OFFLINE";
  if (lastSeen === undefined) return "STALE";

  const age = now - lastSeen;

  if (age < STALE_MS) return "OK";
  if (age < LOST_MS) return "STALE";

  return "LOST";
}
