"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Modal } from "@/components/ui/Modal";
import type { ClientDocument, Vehicle } from "@/lib/types";
import { getDocumentStatusBadge } from "@/lib/utils/status";

interface VehicleProfileViewProps {
  vehicle: Vehicle;
  allVehicles: Vehicle[];
}

export function VehicleProfileView({
  vehicle,
  allVehicles,
}: VehicleProfileViewProps) {
  const router = useRouter();
  const [docs, setDocs] = useState<ClientDocument[]>(vehicle.docs);
  const [selectedDoc, setSelectedDoc] = useState<ClientDocument | null>(null);
  const [addDocOpen, setAddDocOpen] = useState(false);

  const urgentCount = docs.filter((d) => d.daysLeft <= 15).length;
  const nextDueDoc = [...docs].sort((a, b) => a.daysLeft - b.daysLeft)[0];

  function handleRemoveDoc(docId: string) {
    // TODO: Wire up DELETE /api/documents/[id]
    setDocs((prev) => prev.filter((d) => d.id !== docId));
    setSelectedDoc(null);
  }

  function handleAddDoc(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const type = String(form.get("docType") || "PUC Certificate");
    const docNo = String(form.get("docNo") || "DOC-NEW");
    const issueDate = String(form.get("issueDate") || "09 Dec 2026");
    const expiryDate = String(form.get("expiryDate") || "09 Dec 2027");
    const newDoc: ClientDocument = {
      id: `${docNo}-${Date.now()}`,
      type,
      docNo,
      issueDate,
      expiryDate,
      daysLeft: 365,
      status: "active",
      authority: vehicle.registeringRto,
      validityPeriod: "1 Year",
    };
    // TODO: Wire up POST /api/vehicles/[id]/documents
    setDocs((prev) => [...prev, newDoc]);
    setAddDocOpen(false);
  }

  return (
    <AppShell
      title={vehicle.registrationNo}
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Vehicles", href: "/vehicles" },
        { label: vehicle.registrationNo },
      ]}
    >
      {/* Top Vehicle Bar & Switcher */}
      <section
        aria-label="Vehicle Header"
        className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-mono-md text-light-primary bg-light-surface-container-lowest px-3 py-1 rounded border border-light-outline-variant/70">
            {vehicle.registrationNo}
          </span>
          <h2 className="font-headline text-headline-lg text-light-on-surface">
            {vehicle.shortModel}
          </h2>
          <span
            className={`px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${
              urgentCount > 0
                ? "bg-warning-container text-on-warning-container"
                : "bg-success-container text-on-success-container"
            }`}
          >
            {urgentCount > 0 ? `${urgentCount} Expiring Soon` : "All Valid"}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 w-full lg:w-auto">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 min-w-0 w-full sm:w-auto">
            <label
              htmlFor="veh-switcher"
              className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
            >
              Switch Truck:
            </label>
            <select
              id="veh-switcher"
              value={vehicle.registrationNorm}
              onChange={(e) => router.push(`/vehicles/${e.target.value}`)}
              className="w-full sm:w-auto min-w-0 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] font-body text-body-sm text-[var(--foreground)] h-9 pl-3 pr-8 focus:border-[var(--accent)] focus:ring-[var(--accent)]"
            >
              {allVehicles.map((v) => (
                <option key={v.id} value={v.registrationNorm}>
                  {v.registrationNo} ({v.clientName})
                </option>
              ))}
            </select>
          </div>
          {nextDueDoc && (
            <Link
              href={`/documents/${nextDueDoc.id}`}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-9 px-4 rounded-[8px] bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] transition-colors duration-state-change ease-state-change whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                autorenew
              </span>
              <span className="font-label text-label-lg">Renew Next Due</span>
            </Link>
          )}
        </div>
      </section>

      {/* Vehicle Hero Profile */}
      <section
        aria-label="Vehicle Photo and Specifications"
        className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch"
      >
        {/* Left (5 cols): Vehicle Photo Card */}
        <article className="xl:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-4 flex flex-col justify-between gap-3">
          <div className="relative overflow-hidden rounded-lg border border-light-outline-variant/60 bg-light-surface-container-low min-h-[210px] flex flex-col items-center justify-center gap-2 p-6 text-light-on-surface-variant">
            <span className="material-symbols-outlined text-[48px] text-light-primary/60" aria-hidden="true">
              local_shipping
            </span>
            <p className="font-mono text-mono-md text-light-on-surface">
              {vehicle.registrationNo}
            </p>
            <p className="font-body text-body-sm">
              {vehicle.shortModel}{vehicle.year ? ` • ${vehicle.year}` : ""}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <div>
              <p className="font-label text-label-md text-light-on-surface">
                Verified Fleet Photo
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Captured during {vehicle.registeringRto} inspection
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant/60 font-mono text-mono-md text-light-on-surface">
              {vehicle.registrationNo.slice(0, 5)}
            </span>
          </div>
        </article>

        {/* Right (7 cols): Owner Link + RTO Technical Specifications */}
        <article className="xl:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5 flex flex-col justify-between gap-5">
          <div className="p-4 rounded-lg bg-light-surface-container-low/70 border border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center font-label text-label-md shrink-0">
                {vehicle.clientName
                  .split(" ")
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join("")}
              </span>
              <div className="min-w-0">
                <p className="font-label text-label-sm text-light-on-surface-variant">
                  Registered Owner / Client
                </p>
                <p className="font-headline text-title-md text-light-on-surface truncate">
                  {vehicle.clientName} ({vehicle.clientId})
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {vehicle.clientPhone} • {vehicle.clientAddress}
                </p>
              </div>
            </div>
            <Link
              href={`/clients/${vehicle.clientId}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md text-light-primary shrink-0 whitespace-nowrap"
            >
              <span>Open Client Profile</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <div className="p-3 rounded bg-light-surface-container-low/50 border border-light-outline-variant/50">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Chassis Number
              </p>
              <p className="font-mono text-mono-md text-light-on-surface mt-1 truncate">
                {vehicle.chassisNo}
              </p>
            </div>
            <div className="p-3 rounded bg-light-surface-container-low/50 border border-light-outline-variant/50">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Engine Number
              </p>
              <p className="font-mono text-mono-md text-light-on-surface mt-1 truncate">
                {vehicle.engineNo}
              </p>
            </div>
            <div className="p-3 rounded bg-light-surface-container-low/50 border border-light-outline-variant/50">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Vehicle Class
              </p>
              <p className="font-body text-body-sm text-light-on-surface mt-1">
                {vehicle.vehicleClass}
              </p>
            </div>
            <div className="p-3 rounded bg-light-surface-container-low/50 border border-light-outline-variant/50">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                GVW / Capacity
              </p>
              <p className="font-body text-body-sm text-light-on-surface tabular-nums mt-1">
                {vehicle.gvw}
              </p>
            </div>
            <div className="p-3 rounded bg-light-surface-container-low/50 border border-light-outline-variant/50">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Registering RTO
              </p>
              <p className="font-body text-body-sm text-light-on-surface mt-1">
                {vehicle.registeringRto}
              </p>
            </div>
            <div className="p-3 rounded bg-light-surface-container-low/50 border border-light-outline-variant/50">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Fuel &amp; Emission
              </p>
              <p className="font-body text-body-sm text-light-on-surface mt-1">
                {vehicle.fuelEmission}
              </p>
            </div>
          </div>
        </article>
      </section>

      {/* Isolated Vehicle Documents + Activity Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section
          aria-label="Vehicle Documents"
          className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg flex flex-col"
        >
          <div className="p-4 sm:px-5 border-b border-light-outline-variant/60 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-headline text-title-md text-light-on-surface">
                  Vehicle Documents
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-light-surface-container-low border border-light-outline-variant/60 font-label text-label-sm text-light-on-surface-variant tabular-nums">
                  {docs.length} Docs
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Click any document card to view its scan, validity, and full
                details
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddDocOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                add
              </span>
              <span>Add Document</span>
            </button>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {docs.map((doc) => {
              const badge = getDocumentStatusBadge(doc.daysLeft);
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setSelectedDoc(doc)}
                  className="text-left p-4 rounded-lg border border-light-outline-variant/70 bg-light-surface-container-lowest hover:border-light-primary hover:bg-light-surface-container-low/40 transition-colors duration-state-change flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div className="min-w-0">
                      <h4 className="font-headline text-title-md text-light-on-surface truncate">
                        {doc.type}
                      </h4>
                      <p className="font-mono text-mono-md text-light-on-surface-variant mt-0.5">
                        {doc.docNo}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-light-outline-variant/50 flex items-center justify-between gap-2 w-full text-body-sm text-light-on-surface-variant">
                    <span className="tabular-nums">
                      Expires: {doc.expiryDate}
                    </span>
                    <span className="font-label text-label-md text-light-primary">
                      Inspect →
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section
          aria-label="RTO Activity Log"
          className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5 flex flex-col gap-4"
        >
          <h3 className="font-headline text-title-md text-light-on-surface">
            RTO &amp; Renewal Log
          </h3>
          <ul className="flex flex-col gap-3.5">
            {(
              vehicle.activityLog ?? [
                {
                  id: "default-1",
                  title: "Truck Registered in CRM",
                  subtitle: `Active under ${vehicle.clientName}`,
                  tone: "primary" as const,
                },
              ]
            ).map((item) => (
              <li key={item.id} className="flex items-start gap-3">
                <span
                  className={`w-2 h-2 rounded-full mt-2 shrink-0 ${
                    item.tone === "error"
                      ? "bg-light-error"
                      : item.tone === "success"
                      ? "bg-success"
                      : "bg-light-primary"
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <p className="font-label text-label-md text-light-on-surface">
                    {item.title}
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    {item.subtitle}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Document Detail Modal */}
      <Modal
        open={Boolean(selectedDoc)}
        onClose={() => setSelectedDoc(null)}
        titleId="modal-doc-title"
        maxWidthClass="max-w-2xl"
      >
        {selectedDoc && (
          <>
            <div className="px-5 py-4 border-b border-light-outline-variant/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    description
                  </span>
                </span>
                <div className="min-w-0">
                  <h3
                    id="modal-doc-title"
                    className="font-headline text-title-md text-light-on-surface truncate"
                  >
                    {selectedDoc.type}
                  </h3>
                  <p className="font-mono text-mono-md text-light-on-surface-variant">
                    {vehicle.registrationNo}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${
                    getDocumentStatusBadge(selectedDoc.daysLeft).className
                  }`}
                >
                  {getDocumentStatusBadge(selectedDoc.daysLeft).label}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedDoc(null)}
                  className="p-1.5 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
                  aria-label="Close document modal"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-5 flex flex-col gap-2">
                <div className="rounded-lg border border-light-outline-variant/70 bg-light-surface-container-low h-56 flex flex-col items-center justify-center gap-2 text-light-on-surface-variant">
                  <span className="material-symbols-outlined text-[40px]" aria-hidden="true">
                    picture_as_pdf
                  </span>
                  <span className="font-mono text-mono-md">
                    {selectedDoc.docNo}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant text-center">
                  Verified Scanned Copy
                </p>
              </div>

              <div className="md:col-span-7 flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded bg-light-surface-container-low/60 border border-light-outline-variant/50">
                    <p className="font-label text-label-sm text-light-on-surface-variant">
                      Document Number
                    </p>
                    <p className="font-mono text-mono-md text-light-on-surface mt-1 truncate">
                      {selectedDoc.docNo}
                    </p>
                  </div>
                  <div className="p-3 rounded bg-light-surface-container-low/60 border border-light-outline-variant/50">
                    <p className="font-label text-label-sm text-light-on-surface-variant">
                      Issued Date
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface tabular-nums mt-1">
                      {selectedDoc.issueDate}
                    </p>
                  </div>
                  <div className="p-3 rounded bg-light-surface-container-low/60 border border-light-outline-variant/50">
                    <p className="font-label text-label-sm text-light-on-surface-variant">
                      Valid Until (Validity)
                    </p>
                    <p className="font-label text-label-md text-light-on-surface tabular-nums mt-1">
                      {selectedDoc.expiryDate}
                    </p>
                  </div>
                  <div className="p-3 rounded bg-light-surface-container-low/60 border border-light-outline-variant/50">
                    <p className="font-label text-label-sm text-light-on-surface-variant">
                      Validity Period
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface mt-1">
                      {selectedDoc.validityPeriod}
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded bg-light-surface-container-low/60 border border-light-outline-variant/50">
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Issuing Authority
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface mt-1">
                    {selectedDoc.authority}
                  </p>
                </div>

                <div className="p-3 rounded bg-light-surface-container-low/60 border border-light-outline-variant/50">
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    Verification &amp; Notes
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface mt-1">
                    {selectedDoc.notes ??
                      "Digitally verified against Vahan 4.0 portal."}
                  </p>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-light-outline-variant/60 bg-light-surface-container-low/40 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleRemoveDoc(selectedDoc.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-error/40 bg-light-error-container/40 text-light-on-error-container hover:bg-light-error-container font-label text-label-md transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  delete
                </span>
                <span>Remove Document</span>
              </button>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedDoc(null)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md text-light-on-surface"
                >
                  Close
                </button>
                <Link
                  href={`/documents/${selectedDoc.id}`}
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md"
                >
                  Renew Document
                </Link>
              </div>
            </div>
          </>
        )}
      </Modal>

      {/* Add Document Modal */}
      <Modal
        open={addDocOpen}
        onClose={() => setAddDocOpen(false)}
        titleId="add-doc-modal-title"
      >
        <div className="px-6 py-4 border-b border-light-outline-variant/60 flex items-center justify-between">
          <h3
            id="add-doc-modal-title"
            className="font-headline text-title-md text-light-on-surface"
          >
            Add Document for {vehicle.registrationNo}
          </h3>
          <button
            type="button"
            onClick={() => setAddDocOpen(false)}
            aria-label="Close modal"
            className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
        <form onSubmit={handleAddDoc} className="p-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="add-doc-type"
              className="font-label text-label-md text-light-on-surface"
            >
              Document Type
            </label>
            <select
              id="add-doc-type"
              name="docType"
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
            >
              <option>PUC Certificate</option>
              <option>Insurance</option>
              <option>Fitness Certificate</option>
              <option>Goods Carriage Permit</option>
              <option>Road Tax</option>
              <option>Registration Certificate (RC)</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="add-doc-no"
              className="font-label text-label-md text-light-on-surface"
            >
              Document Number
            </label>
            <input
              id="add-doc-no"
              name="docNo"
              type="text"
              required
              placeholder="Document number"
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="add-doc-issue"
                className="font-label text-label-md text-light-on-surface"
              >
                Issue Date
              </label>
              <input
                id="add-doc-issue"
                name="issueDate"
                type="date"
                required
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="add-doc-expiry"
                className="font-label text-label-md text-light-on-surface"
              >
                Expiry Date
              </label>
              <input
                id="add-doc-expiry"
                name="expiryDate"
                type="date"
                required
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>
          </div>
          <div className="pt-3 border-t border-light-outline-variant/60 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setAddDocOpen(false)}
              className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
            >
              Save Document
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
