import { VehicleCommands } from "@/components/VehicleCommands";
import { useNow } from "@/shared/hooks/useNow";
import { getLinkStatus } from "@/lib/status";
import { useVehicles } from "@/store/vehicles";

const MPS_TO_KPH = 3.6;
const EMPTY = "-";

export function VehicleList() {
  const vehicles = useVehicles((s) => s.vehicles);
  const connections = useVehicles((s) => s.connections);
  const now = useNow();

  const ids = [...new Set([...Object.keys(vehicles), ...Object.keys(connections)])].sort();

  if (ids.length === 0) return <p>Waiting for telemetry...</p>;

  return (
    <table className="vehicle-table">
      <thead>
        <tr>
          <th>Vehicle</th>
          <th>Link</th>
          <th>Mode</th>
          <th>Battery</th>
          <th>Speed</th>
          <th>Heading</th>
          <th>Last seen</th>
          <th>Commands</th>
        </tr>
      </thead>
      <tbody>
        {ids.map((id) => {
          const v = vehicles[id];
          const connection = connections[id];
          const status = getLinkStatus({ connection: connection?.state, lastSeen: v?.lastSeen, now });

          return (
            <tr key={id} data-status={status}>
              <td>{id}</td>
              <td>
                {status}
                {status === "OFFLINE" && connection && ` (${connection.reason})`}
              </td>
              <td>{v ? v.mode : EMPTY}</td>
              <td>{v ? `${v.battery.toFixed(0)}%` : EMPTY}</td>
              <td>{v ? `${(v.speedMps * MPS_TO_KPH).toFixed(1)} km/h` : EMPTY}</td>
              <td>{v ? `${v.heading}°` : EMPTY}</td>
              <td>{v ? `${(Math.max(0, now - v.lastSeen) / 1000).toFixed(1)}s ago` : EMPTY}</td>
              <td>
                <VehicleCommands vehicleId={id} link={status} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
