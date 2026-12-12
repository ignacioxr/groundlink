import { canSendCommand } from "@/lib/commands";
import type { LinkStatus } from "@/lib/status";
import { sendCommand } from "@/mqtt/client";
import { COMMAND_TYPES } from "@/shared/types";
import { useCommands } from "@/store/commands";

type Props = {
  vehicleId: string;
  link: LinkStatus;
};

export function VehicleCommands({ vehicleId, link }: Props) {
  const command = useCommands((s) => s.byVehicle[vehicleId]);

  return (
    <div className="vehicle-commands">
      {COMMAND_TYPES.map((type) => (
        <button
          key={type}
          type="button"
          disabled={!canSendCommand(type, link, command)}
          onClick={() => sendCommand(vehicleId, type)}
        >
          {type}
        </button>
      ))}
      {command && (
        <span className="command-state" data-state={command.state}>
          {command.type} {command.state}
          {command.reason && ` (${command.reason})`}
        </span>
      )}
    </div>
  );
}
