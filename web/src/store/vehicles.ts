import { create } from "zustand";
import type { Telemetry, VehicleStatusMessage } from "@/shared/types";

export type VehicleState = Telemetry & { lastSeen: number };

type VehiclesStore = {
  vehicles: Record<string, VehicleState>;
  connections: Record<string, VehicleStatusMessage>;
  upsertMany: (batch: Telemetry[]) => void;  
  setConnection: (status: VehicleStatusMessage) => void;
}

export const useVehicles = create<VehiclesStore>((set) => ({
  vehicles: {},
  connections: {},
  upsertMany: (batch) =>
    set((state) => {
      const next = { ...state.vehicles };
      const now = Date.now();

      for (const t of batch) {
        next[t.vehicleId] = { ...t, lastSeen: now };
      }

      return { vehicles: next }
    }),
  setConnection: (status) =>
    set((state) => ({
      connections: { ...state.connections, [status.vehicleId]: status}
    }))
}))