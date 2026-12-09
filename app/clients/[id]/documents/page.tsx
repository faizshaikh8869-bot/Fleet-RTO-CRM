import { notFound } from "next/navigation";
import { DocumentDetailView } from "@/components/documents/DocumentDetailView";
import {
  getAllDocumentsFlat,
  getClientById,
} from "@/lib/services/crm-service";

interface ClientDocumentsPageProps {
  params: Promise<{ id: string }>;
}

export default async function ClientDocumentsPage({
  params,
}: ClientDocumentsPageProps) {
  const { id } = await params;
  const [client, allDocs] = await Promise.all([
    getClientById(id),
    getAllDocumentsFlat(),
  ]);

  if (!client || client.vehicles.length === 0 || client.vehicles[0].docs.length === 0) {
    notFound();
  }

  const vehicle = client.vehicles[0];
  const doc = vehicle.docs[0];

  return (
    <DocumentDetailView
      doc={doc}
      vehicle={vehicle}
      client={client}
      allDocs={allDocs}
    />
  );
}
