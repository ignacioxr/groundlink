interface ImportMetaEnv {
  readonly VITE_MQTT_URL?: string;
  readonly VITE_MAP_STYLE_URL?: string;
  readonly VITE_MAP_CENTER_LAT?: string;
  readonly VITE_MAP_CENTER_LON?: string;
  readonly VITE_MAP_ZOOM?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}