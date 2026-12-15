import type { Telemetry } from "./telemetry.js";

export const UGV_COT_TYPE = "a-f-G-E-V";

const UID_PREFIX = "groundlink";
const HOW_MACHINE_GPS = "m-g";
const HOW_ESTIMATED = "h-e";
const CE_GPS_M = 10;
const LE_GPS_M = 15;
const UNKNOWN_ERROR_M = 9999999;
const MS_PER_SEC = 1000;

const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => XML_ESCAPES[ch] ?? ch);
}

function isoTime(ms: number): string {
  return new Date(ms).toISOString();
}

export function cotUid(vehicleId: string): string {
  return `${UID_PREFIX}.${vehicleId}`;
}

type CotInput = {
  telemetry: Telemetry;
  now: number;
  staleSec: number;
};

export function toCotEvent({ telemetry: t, now, staleSec }: CotInput): string {
  const how = t.gpsDenied ? HOW_ESTIMATED : HOW_MACHINE_GPS;
  const ce = t.gpsDenied ? UNKNOWN_ERROR_M : CE_GPS_M;
  const le = t.gpsDenied ? UNKNOWN_ERROR_M : LE_GPS_M;
  const id = escapeXml(t.vehicleId);

  return [
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
    `<event version="2.0" uid="${escapeXml(cotUid(t.vehicleId))}" type="${UGV_COT_TYPE}" how="${how}"`,
    ` time="${isoTime(now)}" start="${isoTime(now)}" stale="${isoTime(now + staleSec * MS_PER_SEC)}">`,
    `<point lat="${t.lat}" lon="${t.lon}" hae="${t.hae}" ce="${ce}" le="${le}"/>`,
    `<detail>`,
    `<contact callsign="${id}"/>`,
    `<track course="${t.heading}" speed="${t.speedMps}"/>`,
    `<remarks>battery ${t.battery}%</remarks>`,
    `</detail>`,
    `</event>`,
  ].join("");
}
