import { VehiclesDirectoryView } from "@/components/vehicles/VehiclesDirectoryView";
import { getClients, getVehicles } from "@/lib/services/crm-service";

export default async function VehiclesPage() {
  const [vehicles, clients] = await Promise.all([getVehicles(), getClients()]);
  return <VehiclesDirectoryView vehicles={vehicles} clients={clients} />;
}
