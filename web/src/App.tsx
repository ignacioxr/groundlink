import { VehicleList } from "@/components/VehicleList";
import { VehicleMap } from "@/components/VehicleMap";

export default function App() {
  return (
    <main className="main-container">
      <h1>Groundlink</h1>
      <VehicleMap />
      <VehicleList />
    </main>
  );
}