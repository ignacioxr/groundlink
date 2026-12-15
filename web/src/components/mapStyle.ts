import type { ExpressionSpecification, LayerSpecification } from "maplibre-gl";
import ms from "milsymbol";
import type { LinkStatus } from "@/lib/status";

export const VEHICLE_SOURCE_ID = "vehicles";
export const ARROW_IMAGE_ID = "heading-arrow";
export const SIDC_IMAGE_PREFIX = "sidc:";

const SYMBOL_SIZE_PX = 24;
const ARROW_SIZE_PX = 24;
const ARROW_OFFSET_PX = -34;
const RING_RADIUS_PX = 21;
const RING_STROKE_PX = 3;
const LABEL_OFFSET_EM = 1.9;
const LABEL_SIZE_PX = 12;
const OFFLINE_OPACITY = 0.4;
const ONLINE_OPACITY = 1;
const HIDDEN_OPACITY = 0;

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

const ringOpacity: ExpressionSpecification = [
  "case",
  ["==", ["get", "status"], "OK"],
  HIDDEN_OPACITY,
  ONLINE_OPACITY,
];

export const VEHICLE_LAYERS: LayerSpecification[] = [
  {
    id: "vehicle-status-ring",
    type: "circle",
    source: VEHICLE_SOURCE_ID,
    paint: {
      "circle-radius": RING_RADIUS_PX,
      "circle-opacity": HIDDEN_OPACITY,
      "circle-stroke-width": RING_STROKE_PX,
      "circle-stroke-color": statusColor,
      "circle-stroke-opacity": ringOpacity,
    },
  },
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
      "icon-color": "#eeeeee",
      "icon-opacity": statusOpacity,
    },
  },
  {
    id: "vehicle-symbol",
    type: "symbol",
    source: VEHICLE_SOURCE_ID,
    layout: {
      "icon-image": ["concat", SIDC_IMAGE_PREFIX, ["get", "sidc"]],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
    paint: {
      "icon-opacity": statusOpacity,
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

function canvasToImageData(canvas: HTMLCanvasElement): ImageData {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context is not available");

  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

export function createArrowImage(pixelRatio: number): ImageData {
  const s = ARROW_SIZE_PX * pixelRatio;
  const canvas = document.createElement("canvas");
  canvas.width = s;
  canvas.height = s;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context is not available");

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

export function sidcFromImageId(imageId: string): string | null {
  return imageId.startsWith(SIDC_IMAGE_PREFIX) ? imageId.slice(SIDC_IMAGE_PREFIX.length) : null;
}

export function createSymbolImage(sidc: string, pixelRatio: number): ImageData | null {
  const symbol = new ms.Symbol(sidc, { size: SYMBOL_SIZE_PX * pixelRatio });

  if (!symbol.isValid()) return null;

  return canvasToImageData(symbol.asCanvas());
}