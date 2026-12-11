export type LinkStatus = "OK" | "STALE" | "LOST";

export const STALE_MS = 1500;
export const LOST_MS = 5000;

export function getLinkStatus(lastSeen: number, now: number): LinkStatus {
  const age = now - lastSeen;

  if (age < STALE_MS) return "OK";
  if (age < LOST_MS) return "STALE";

  return "LOST";
}