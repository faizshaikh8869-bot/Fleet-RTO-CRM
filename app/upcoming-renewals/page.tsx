import { UpcomingRenewalsView } from "@/components/renewals/UpcomingRenewalsView";
import { getDocumentAlerts } from "@/lib/services/crm-service";

export default async function UpcomingRenewalsPage() {
  const alerts = await getDocumentAlerts();
  return <UpcomingRenewalsView initialAlerts={alerts} />;
}
