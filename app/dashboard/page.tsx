import { DashboardView } from "@/components/dashboard/DashboardView";
import {
  getDashboardData,
  getDocumentAlerts,
} from "@/lib/services/crm-service";

export default async function DashboardPage() {
  const [data, alerts] = await Promise.all([
    getDashboardData(),
    getDocumentAlerts(),
  ]);
  return <DashboardView summary={data.summary} alerts={alerts} />;
}
