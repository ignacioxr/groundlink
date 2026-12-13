const env = import.meta.env;

function num(name: keyof ImportMetaEnv, fallback: number): number {
  const raw = env[name];

  if (raw === undefined || raw === "") return fallback;

  const value = Number(raw);

  if (!Number.isFinite(value)) {
    throw new Error(`Invalid env ${name}: "${raw}" is not a number`);
  }

  return value;
}

export const config = {
  mqttUrl: env.VITE_MQTT_URL ?? "ws://localhost:9001",
  map: {
    styleUrl: env.VITE_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/dark",
    center: {
      lat: num("VITE_MAP_CENTER_LAT", 47.6062),
      lon: num("VITE_MAP_CENTER_LON", -122.3321),
    },
    zoom: num("VITE_MAP_ZOOM", 15),
  },
} as const;