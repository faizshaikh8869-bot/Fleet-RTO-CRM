import { notFound } from "next/navigation";
import { DocumentDetailView } from "@/components/documents/DocumentDetailView";
import { getAllDocumentsFlat, getDocumentById } from "@/lib/services/crm-service";

interface DocumentPageProps {
  params: Promise<{ id: string }>;
}

export default async function DocumentDetailPage({
  params,
}: DocumentPageProps) {
  const { id } = await params;
  const [found, allDocs] = await Promise.all([
    getDocumentById(decodeURIComponent(id)),
    getAllDocumentsFlat(),
  ]);

  if (!found) {
    notFound();
  }

  return (
    <DocumentDetailView
      doc={found.doc}
      vehicle={found.vehicle}
      client={found.client}
      allDocs={allDocs}
    />
  );
}
