import { useNow } from "@/shared/hooks/useNow";
import { getLinkStatus } from "@/lib/status";
import { useVehicles } from "@/store/vehicles";

const MPS_TO_KPH = 3.6;

export function VehicleList() {
  const vehicles = useVehicles((s) => s.vehicles);
  const now = useNow();

  const list = Object.values(vehicles).sort((a, b) =>
    a.vehicleId.localeCompare(b.vehicleId)
  );

  if (list.length === 0) return <p>Waiting for telemetry...</p>;

  return (
    <table className="vehicle-table">
      <thead>
        <tr>
          <th>Vehicle</th>
          <th>Link</th>
          <th>Battery</th>
          <th>Speed</th>
          <th>Heading</th>
          <th>Last seen</th>
        </tr>
      </thead>
      <tbody>
        {list.map((v) => {
          const status = getLinkStatus(v.lastSeen, now);

          return (
            <tr key={v.vehicleId} data-status={status}>
              <td>{v.vehicleId}</td>
              <td>{status}</td>
              <td>{v.battery.toFixed(0)}%</td>
              <td>{(v.speedMps * MPS_TO_KPH).toFixed(1)} km/h</td>
              <td>{v.heading}°</td>
              <td>{(Math.max(0, now - v.lastSeen) / 1000).toFixed(1)}s ago</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  )
}