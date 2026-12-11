import type { Metadata } from "next";
import { AlertsView } from "@/components/alerts/AlertsView";
import { getDocumentAlerts } from "@/lib/services/crm-service";

export const metadata: Metadata = {
  title: "Document alerts — TruckTracker",
  description:
    "Send expiring vehicle document alerts to clients by SMS, WhatsApp or email.",
};

export default async function AlertsPage() {
  const alerts = await getDocumentAlerts();
  return <AlertsView initialAlerts={alerts} />;
}
