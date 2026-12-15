import { useEffect, useMemo, useRef, useState } from "react";
import {
  type GeoJSONSource,
  MapLibreMap,
  NavigationControl,
  ScaleControl,
  setWorkerUrl,
} from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import { config } from "@/config";
import {
  ARROW_IMAGE_ID,
  createArrowImage,
  createSymbolImage,
  sidcFromImageId,
  VEHICLE_LAYERS,
  VEHICLE_SOURCE_ID,
} from "@/components/mapStyle";
import { toVehicleFeatures, type VehicleFeatureCollection } from "@/lib/geojson";
import { useNow } from "@/shared/hooks/useNow";
import { useVehicles } from "@/store/vehicles";

setWorkerUrl(maplibreWorkerUrl);

const EMPTY_COLLECTION: VehicleFeatureCollection = { type: "FeatureCollection", features: [] };

export function VehicleMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [ready, setReady] = useState(false);

  const vehicles = useVehicles((s) => s.vehicles);
  const connections = useVehicles((s) => s.connections);
  const now = useNow();

  const features = useMemo(
    () => toVehicleFeatures({ vehicles, connections, now }),
    [vehicles, connections, now],
  );

  useEffect(() => {
    if (!containerRef.current) return;

    const pixelRatio = window.devicePixelRatio;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: config.map.styleUrl,
      center: [config.map.center.lon, config.map.center.lat],
      zoom: config.map.zoom,
    });

    map.addControl(new NavigationControl(), "top-right");
    map.addControl(new ScaleControl({ unit: "metric" }), "bottom-left");

    map.setMissingStyleImageResolver((id) => {
      const sidc = sidcFromImageId(id);
      if (!sidc || map.hasImage(id)) return;

      const image = createSymbolImage(sidc, pixelRatio);
      if (image) map.addImage(id, image, { pixelRatio });
    });

    map.on("load", () => {
      map.addImage(ARROW_IMAGE_ID, createArrowImage(pixelRatio), { sdf: true, pixelRatio });
      map.addSource(VEHICLE_SOURCE_ID, { type: "geojson", data: EMPTY_COLLECTION });

      for (const layer of VEHICLE_LAYERS) map.addLayer(layer);
      setReady(true);
    });

    mapRef.current = map;

    return () => {
      setReady(false);

      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;

    mapRef.current?.getSource<GeoJSONSource>(VEHICLE_SOURCE_ID)?.setData(features);
  }, [ready, features]);

  return <div ref={containerRef} className="vehicle-map" />;
}