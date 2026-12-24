export const topics = {
  telemetry: (id: string) => `vehicles/${id}/telemetry`,
  status: (id: string) => `vehicles/${id}/status`,
  commands: (id: string) => `vehicles/${id}/commands`,
  commandAck: (id: string) => `vehicles/${id}/commands/ack`,
} as const;

export const VEHICLE_MODES = ["AUTONOMOUS", "MANUAL", "IDLE"] as const;
export type VehicleMode = (typeof VEHICLE_MODES)[number];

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

export const REJECT_REASONS = ["invalid-command", "battery-depleted", "command-expired"] as const;
export type RejectReason = (typeof REJECT_REASONS)[number];

export type CommandAck = {
  commandId: string;
  vehicleId: string;
  status: AckStatus;
  reason?: RejectReason;
};