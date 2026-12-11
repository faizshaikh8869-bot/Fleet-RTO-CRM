import { DashboardView } from "@/components/dashboard/DashboardView";
import { getDashboardData } from "@/lib/services/crm-service";

export default async function DashboardPage() {
  const data = await getDashboardData();
  return <DashboardView workingDays={data.workingDays} />;
}
