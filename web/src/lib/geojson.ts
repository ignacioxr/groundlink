import type { Feature, FeatureCollection, Point } from "geojson";
import { getLinkStatus, type LinkStatus } from "@/lib/status";
import { UGV_SIDC } from "@/lib/symbology";
import type { VehicleStatusMessage } from "@/shared/types";
import type { VehicleState } from "@/store/vehicles";

export type VehicleFeatureProps = {
  vehicleId: string;
  sidc: string;
  heading: number;
  status: LinkStatus;
};

export type VehicleFeatureCollection = FeatureCollection<Point, VehicleFeatureProps>;

type FeatureInput = {
  vehicles: Record<string, VehicleState>;
  connections: Record<string, VehicleStatusMessage>;
  now: number;
};

export function toVehicleFeatures({ vehicles, connections, now }: FeatureInput): VehicleFeatureCollection {
  const features: Feature<Point, VehicleFeatureProps>[] = Object.values(vehicles).map((v) => ({
    type: "Feature",
    id: v.vehicleId,
    geometry: { type: "Point", coordinates: [v.lon, v.lat] },
    properties: {
      vehicleId: v.vehicleId,
      sidc: UGV_SIDC,
      heading: v.heading,
      status: getLinkStatus({
        connection: connections[v.vehicleId]?.state,
        lastSeen: v.lastSeen,
        now,
      }),
    },
  }));

  return { type: "FeatureCollection", features };
}