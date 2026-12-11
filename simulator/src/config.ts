function num(name: string, fallback: number): number {
  const raw = process.env[name];

  if(raw === undefined || raw === "") return fallback;

  const value = Number(raw);

  if(!Number.isFinite(value)) {
    throw new Error(`Invalid env ${name}: "${raw}" is not a number`);
  }

  return value;
}

export const config = {
  brokerUrl: process.env.BROKER_URL ?? "mqtt://localhost:1883",
  publishHz: num("PUBLISH_HZ", 5),
  vehicleCount: num("VEHICLE_COUNT", 3),
  origin: {
    lat: num("ORIGIN_LAT", 47.6062),
    lon: num("ORIGIN_LON", -122.3321)
  },
  keepaliveSec: num("MQTT_KEEPALIVE_SEC", 5),
} as const;