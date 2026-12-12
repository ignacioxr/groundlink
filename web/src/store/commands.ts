import { create } from "zustand";
import { resolveAck, resolveTimeout, type TrackedCommand } from "@/lib/commands";
import type { CommandAck } from "@/shared/types";

type CommandsStore = {
  byVehicle: Record<string, TrackedCommand>;
  track: (vehicleId: string, command: TrackedCommand) => void;
  receiveAck: (vehicleId: string, ack: CommandAck) => void;
  markTimedOut: (vehicleId: string, commandId: string) => void;
};

export const useCommands = create<CommandsStore>((set) => ({
  byVehicle: {},
  track: (vehicleId, command) =>
    set((state) => ({ byVehicle: { ...state.byVehicle, [vehicleId]: command } })),
  receiveAck: (vehicleId, ack) =>
    set((state) => update(state, vehicleId, resolveAck(state.byVehicle[vehicleId], ack))),
  markTimedOut: (vehicleId, commandId) =>
    set((state) => update(state, vehicleId, resolveTimeout(state.byVehicle[vehicleId], commandId))),
}));

function update(state: CommandsStore, vehicleId: string, next: TrackedCommand | undefined) {
  if (!next || next === state.byVehicle[vehicleId]) return state;

  return { byVehicle: { ...state.byVehicle, [vehicleId]: next } };
}