import { notFound } from "next/navigation";
import { ClientDetailView } from "@/components/clients/ClientDetailView";
import { getClientById, getClients } from "@/lib/services/crm-service";

interface ClientDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ClientDetailPage({
  params,
}: ClientDetailPageProps) {
  const { id } = await params;
  const [client, allClients] = await Promise.all([
    getClientById(id),
    getClients(),
  ]);

  if (!client) {
    notFound();
  }

  return <ClientDetailView client={client} allClients={allClients} />;
}
