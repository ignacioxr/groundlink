export const config = {
  mqttUrl: import.meta.env.VITE_MQTT_URL ?? "ws://localhost:9001",
} as const;