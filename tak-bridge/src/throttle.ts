export function shouldSend(lastSendAt: number | undefined, now: number, minIntervalMs: number): boolean {
  return lastSendAt === undefined || now - lastSendAt >= minIntervalMs;
}