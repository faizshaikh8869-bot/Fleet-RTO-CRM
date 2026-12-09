import { notFound } from "next/navigation";
import { VehicleProfileView } from "@/components/vehicles/VehicleProfileView";
import { getVehicleByReg, getVehicles } from "@/lib/services/crm-service";

interface VehicleProfilePageProps {
  params: Promise<{ id: string }>;
}

export default async function VehicleProfilePage({
  params,
}: VehicleProfilePageProps) {
  const { id } = await params;
  const [vehicle, allVehicles] = await Promise.all([
    getVehicleByReg(decodeURIComponent(id)),
    getVehicles(),
  ]);

  if (!vehicle) {
    notFound();
  }

  return <VehicleProfileView vehicle={vehicle} allVehicles={allVehicles} />;
}
