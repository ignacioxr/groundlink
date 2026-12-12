export const VEHICLE_MODES = ["AUTONOMOUS", "MANUAL", "IDLE"] as const;
export type VehicleMode = (typeof VEHICLE_MODES)[number];

export type Telemetry = {
  vehicleId: string;
  ts: number;
  lat: number;
  lon: number;
  hae: number;
  heading: number;
  speedMps: number;
  battery: number;
  gpsDenied: boolean;
  mode: VehicleMode;
};

export const CONNECTION_STATES = ["ONLINE", "OFFLINE"] as const;
export type ConnectionState = (typeof CONNECTION_STATES)[number];

export const CONNECTION_REASONS = ["connected", "shutdown", "connection-lost"] as const;
export type ConnectionReason = (typeof CONNECTION_REASONS)[number];

export type VehicleStatusMessage = {
  vehicleId: string;
  state: ConnectionState;
  reason: ConnectionReason;
};

export const COMMAND_TYPES = ["HALT", "RESUME"] as const;
export type CommandType = (typeof COMMAND_TYPES)[number];

export type VehicleCommand = {
  commandId: string;
  type: CommandType;
  issuedAt: number;
};

export const ACK_STATUSES = ["ACCEPTED", "REJECTED"] as const;
export type AckStatus = (typeof ACK_STATUSES)[number];

export type CommandAck = {
  commandId: string;
  vehicleId: string;
  status: AckStatus;
  reason?: string;
};

export const COMMAND_STATES = ["PENDING", ...ACK_STATUSES, "TIMEOUT"] as const;
export type CommandState = (typeof COMMAND_STATES)[number];