export const topics = {
  telemetry: (id: string) => `vehicles/${id}/telemetry`,
  status: (id: string) => `vehicles/${id}/status`
} as const;

export const CONNECTION_STATES = ["ONLINE", "OFFLINE"] as const;
export type ConnectionState = (typeof CONNECTION_STATES)[number];

export const CONNECTION_REASONS = ["connected", "shutdown", "connection-lost"] as const;
export type ConnectionReason = (typeof CONNECTION_REASONS)[number];

export type VehicleStatusMessage = {
  vehicleId: string;
  state: ConnectionState;
  reason: ConnectionReason;
};
