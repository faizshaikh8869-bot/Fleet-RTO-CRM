import { ClientsDirectoryView } from "@/components/clients/ClientsDirectoryView";
import { getClients } from "@/lib/services/crm-service";

export default async function ClientsPage() {
  const clients = await getClients();
  return <ClientsDirectoryView clients={clients} />;
}
