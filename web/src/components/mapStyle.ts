import type { ExpressionSpecification, LayerSpecification } from "maplibre-gl";
import type { LinkStatus } from "@/lib/status";

export const VEHICLE_SOURCE_ID = "vehicles";
export const ARROW_IMAGE_ID = "heading-arrow";

const ARROW_SIZE_PX = 32;
const DOT_RADIUS_PX = 7;
const DOT_STROKE_PX = 2;
const ARROW_OFFSET_PX = -14;
const LABEL_OFFSET_EM = 1.4;
const LABEL_SIZE_PX = 12;
const OFFLINE_OPACITY = 0.4;
const ONLINE_OPACITY = 1;

export const STATUS_COLORS: Record<LinkStatus, string> = {
  OK: "#52c41a",
  STALE: "#f5a623",
  LOST: "#ff4d4f",
  OFFLINE: "#888888",
};

const statusColor: ExpressionSpecification = [
  "match",
  ["get", "status"],
  "OK", STATUS_COLORS.OK,
  "STALE", STATUS_COLORS.STALE,
  "LOST", STATUS_COLORS.LOST,
  STATUS_COLORS.OFFLINE,
];

const statusOpacity: ExpressionSpecification = [
  "case",
  ["==", ["get", "status"], "OFFLINE"],
  OFFLINE_OPACITY,
  ONLINE_OPACITY,
];

export const VEHICLE_LAYERS: LayerSpecification[] = [
  {
    id: "vehicle-heading",
    type: "symbol",
    source: VEHICLE_SOURCE_ID,
    layout: {
      "icon-image": ARROW_IMAGE_ID,
      "icon-rotate": ["get", "heading"],
      "icon-rotation-alignment": "map",
      "icon-offset": [0, ARROW_OFFSET_PX],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
    paint: {
      "icon-color": statusColor,
      "icon-opacity": statusOpacity,
    },
  },
  {
    id: "vehicle-dot",
    type: "circle",
    source: VEHICLE_SOURCE_ID,
    paint: {
      "circle-radius": DOT_RADIUS_PX,
      "circle-color": statusColor,
      "circle-opacity": statusOpacity,
      "circle-stroke-width": DOT_STROKE_PX,
      "circle-stroke-color": "#111111",
    },
  },
  {
    id: "vehicle-label",
    type: "symbol",
    source: VEHICLE_SOURCE_ID,
    layout: {
      "text-field": ["get", "vehicleId"],
      "text-size": LABEL_SIZE_PX,
      "text-offset": [0, LABEL_OFFSET_EM],
      "text-anchor": "top",
      "text-allow-overlap": true,
    },
    paint: {
      "text-color": "#eeeeee",
      "text-halo-color": "#111111",
      "text-halo-width": 1,
      "text-opacity": statusOpacity,
    },
  },
];

export function createArrowImage(): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = ARROW_SIZE_PX;
  canvas.height = ARROW_SIZE_PX;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context is not available");

  const s = ARROW_SIZE_PX;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.05);
  ctx.lineTo(s * 0.85, s * 0.9);
  ctx.lineTo(s * 0.5, s * 0.7);
  ctx.lineTo(s * 0.15, s * 0.9);
  ctx.closePath();
  ctx.fill();

  return ctx.getImageData(0, 0, s, s);
}