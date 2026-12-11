import { create } from "zustand";
import type { Telemetry } from "@/shared/types";

export type VehicleState = Telemetry & { lastSeen: number };

type VehiclesStore = {
  vehicles: Record<string, VehicleState>;
  upsertMany: (batch: Telemetry[]) => void;  
}

export const useVehicles = create<VehiclesStore>((set) => ({
  vehicles: {},
  upsertMany: (batch) =>
    set((state) => {
      const next = { ...state.vehicles };
      const now = Date.now();

      for (const t of batch) {
        next[t.vehicleId] = { ...t, lastSeen: now };
      }

      return { vehicles: next }
    })
}))