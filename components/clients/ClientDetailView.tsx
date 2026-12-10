"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Modal } from "@/components/ui/Modal";
import type { Client } from "@/lib/types";
import { getDocumentStatusBadge } from "@/lib/utils/status";

interface ClientDetailViewProps {
  client: Client;
  allClients: Client[];
}

export function ClientDetailView({ client, allClients }: ClientDetailViewProps) {
  const router = useRouter();
  const [selectedVehicleReg, setSelectedVehicleReg] = useState(
    client.vehicles[0]?.registrationNo ?? ""
  );
  const [addVehicleOpen, setAddVehicleOpen] = useState(false);

  const selectedVehicle = useMemo(
    () =>
      client.vehicles.find((v) => v.registrationNo === selectedVehicleReg) ??
      client.vehicles[0],
    [client.vehicles, selectedVehicleReg]
  );

  const stats = useMemo(() => {
    const totalDocs = client.vehicles.reduce((s, v) => s + v.docs.length, 0);
    const expiringSoon = client.vehicles.reduce(
      (s, v) =>
        s + v.docs.filter((d) => d.daysLeft >= 0 && d.daysLeft <= 15).length,
      0
    );
    const expired = client.vehicles.reduce(
      (s, v) => s + v.docs.filter((d) => d.daysLeft < 0).length,
      0
    );
    return { totalDocs, expiringSoon, expired };
  }, [client.vehicles]);

  const sortedDocs = useMemo(() => {
    if (!selectedVehicle) return [];
    return [...selectedVehicle.docs].sort((a, b) => a.daysLeft - b.daysLeft);
  }, [selectedVehicle]);

  const selectedVehicleUrgentCount = useMemo(() => {
    if (!selectedVehicle) return 0;
    return selectedVehicle.docs.filter((d) => d.daysLeft <= 15).length;
  }, [selectedVehicle]);

  function handleSaveVehicle(e: FormEvent) {
    e.preventDefault();
    // TODO: Wire up POST /api/vehicles
    setAddVehicleOpen(false);
  }

  return (
    <AppShell
      title={client.name}
      breadcrumbs={[
        { label: "Shree Ganesh RTO", href: "/dashboard" },
        { label: "Clients", href: "/clients" },
        { label: client.name },
      ]}
    >
      {/* Page Intro & Client Switcher */}
      <section
        aria-label="Client Header"
        className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-mono-md text-light-on-surface-variant bg-light-surface-container-lowest px-2.5 py-1 rounded border border-light-outline-variant/70">
            {client.code}
          </span>
          <h2 className="font-headline text-headline-lg text-light-on-surface">
            {client.name}
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
            {client.type}
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant/70 font-label text-label-sm text-light-on-surface">
            <span
              className="material-symbols-outlined text-[15px] text-light-primary"
              aria-hidden="true"
            >
              local_shipping
            </span>
            <span>
              {client.vehicles.length}{" "}
              {client.vehicles.length === 1 ? "Vehicle" : "Vehicles"}
            </span>
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 w-full lg:w-auto">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 min-w-0 w-full sm:w-auto">
            <label
              htmlFor="client-switcher"
              className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
            >
              Switch Client:
            </label>
            <select
              id="client-switcher"
              value={client.id}
              onChange={(e) => router.push(`/clients/${e.target.value}`)}
              className="w-full sm:w-auto min-w-0 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] font-body text-body-sm text-[var(--foreground)] h-9 pl-3 pr-8 focus:border-[var(--accent)] focus:ring-[var(--accent)]"
            >
              {allClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.vehicles.length}{" "}
                  {c.vehicles.length === 1 ? "Vehicle" : "Vehicles"})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setAddVehicleOpen(true)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-9 px-4 rounded-[8px] bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span className="font-label text-label-lg">Add Vehicle</span>
          </button>
        </div>
      </section>

      {/* Client Profile & Summary Row */}
      <section
        aria-label="Client Contact and Summary"
        className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch"
      >
        {/* Contact Details Card */}
        <article className="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-headline text-title-md text-light-on-surface">
              Client Information
            </h3>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
              <span
                className="w-1.5 h-1.5 rounded-full bg-success shrink-0"
                aria-hidden="true"
              />
              <span>Active Account</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex items-start gap-2.5">
              <span
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant mt-0.5 shrink-0"
                aria-hidden="true"
              >
                call
              </span>
              <div className="min-w-0">
                <p className="font-label text-label-sm text-light-on-surface-variant">
                  Phone Number
                </p>
                <p className="font-body text-body-md text-light-on-surface tabular-nums">
                  {client.phone}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <span
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant mt-0.5 shrink-0"
                aria-hidden="true"
              >
                mail
              </span>
              <div className="min-w-0">
                <p className="font-label text-label-sm text-light-on-surface-variant">
                  Email
                </p>
                <p className="font-body text-body-md text-light-on-surface truncate">
                  {client.email || "—"}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <span
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant mt-0.5 shrink-0"
                aria-hidden="true"
              >
                location_on
              </span>
              <div className="min-w-0">
                <p className="font-label text-label-sm text-light-on-surface-variant">
                  Address
                </p>
                <p className="font-body text-body-md text-light-on-surface">
                  {client.address}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-light-outline-variant/50 flex flex-wrap items-center justify-between gap-2">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {client.notes || "No notes recorded."}
            </p>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Onboarded: {client.onboardedAt}
            </span>
          </div>
        </article>

        {/* Fleet & Compliance KPIs */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5 grid grid-cols-2 gap-3 content-between">
          <div className="p-3 rounded bg-light-surface-container-low/60 border border-light-outline-variant/50">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Total Vehicles
            </p>
            <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-0.5">
              {client.vehicles.length}
            </p>
          </div>
          <div className="p-3 rounded bg-light-surface-container-low/60 border border-light-outline-variant/50">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Total Documents
            </p>
            <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-0.5">
              {stats.totalDocs}
            </p>
          </div>
          <div className="p-3 rounded bg-warning-container/40 border border-warning/30">
            <p className="font-label text-label-sm text-on-warning-container">
              Expiring Soon
            </p>
            <p className="font-headline text-headline-md text-warning tabular-nums mt-0.5">
              {stats.expiringSoon}
            </p>
          </div>
          <div className="p-3 rounded bg-light-error-container/40 border border-light-error/30">
            <p className="font-label text-label-sm text-light-on-error-container">
              Expired
            </p>
            <p className="font-headline text-headline-md text-light-error tabular-nums mt-0.5">
              {stats.expired}
            </p>
          </div>
        </article>
      </section>

      {/* Multi-Vehicle Selector & Per-Vehicle Documents */}
      <section
        aria-label="Client Vehicles and Documents"
        className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg flex flex-col"
      >
        <div className="p-4 sm:px-5 border-b border-light-outline-variant/60 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-title-md text-light-on-surface">
                Vehicles &amp; Per-Vehicle Documents
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Each vehicle maintains its own isolated document records. Select
                a truck below to inspect its documents.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant/60 font-label text-label-sm text-light-on-surface-variant">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                sort
              </span>
              <span>Documents Sorted: Expiry Soonest</span>
            </span>
          </div>

          {/* Vehicle Tabs / Cards Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {client.vehicles.map((veh) => {
              const isSelected = veh.registrationNo === selectedVehicle?.registrationNo;
              return (
                <button
                  key={veh.id}
                  type="button"
                  onClick={() => setSelectedVehicleReg(veh.registrationNo)}
                  className={`text-left p-3.5 rounded-lg border transition-colors duration-state-change ${
                    isSelected
                      ? "border-light-primary bg-light-primary-container/10 ring-1 ring-light-primary"
                      : "border-light-outline-variant/70 bg-light-surface-container-lowest hover:bg-light-surface-container-low/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-mono-md text-light-primary">
                      {veh.registrationNo}
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                      {veh.docs.length} Docs
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant truncate mt-1">
                    {veh.shortModel}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Vehicle Details Banner */}
        {selectedVehicle && (
          <>
            <div className="px-5 py-4 bg-light-surface-container-low/50 border-b border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    local_shipping
                  </span>
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-mono-md text-light-primary">
                      {selectedVehicle.registrationNo}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                        selectedVehicleUrgentCount > 0
                          ? "bg-warning-container text-on-warning-container"
                          : "bg-success-container text-on-success-container"
                      }`}
                    >
                      {selectedVehicleUrgentCount > 0
                        ? `${selectedVehicleUrgentCount} Expiring`
                        : "All Valid"}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                    {selectedVehicle.makeModel}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href={`/vehicles/${selectedVehicle.registrationNorm}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
                >
                  <span>Open Vehicle &amp; Docs</span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </div>
            </div>

            {/* Documents Table for Selected Vehicle */}
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[760px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant/60 bg-light-surface-container-low/40">
                    <th className="py-3 px-5 font-label text-label-md text-light-on-surface-variant">
                      Document Type
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                      Vehicle
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                      Document No.
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                      Expiry Date
                    </th>
                    <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                      Status
                    </th>
                    <th className="py-3 px-5 font-label text-label-md text-light-on-surface-variant text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/50 bg-light-surface-container-lowest">
                  {sortedDocs.map((doc) => {
                    const badge = getDocumentStatusBadge(doc.daysLeft);
                    return (
                      <tr
                        key={doc.id}
                        className="hover:bg-light-surface-container-low/40 transition-colors"
                      >
                        <td className="py-3.5 px-5 font-label text-label-md text-light-on-surface whitespace-nowrap">
                          {doc.type}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-mono-md text-light-on-surface-variant whitespace-nowrap">
                          {selectedVehicle.registrationNo}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-mono-md text-light-on-surface whitespace-nowrap">
                          {doc.docNo}
                        </td>
                        <td className="py-3.5 px-4 font-body text-body-sm text-light-on-surface tabular-nums whitespace-nowrap">
                          {doc.expiryDate}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <Link
                            href={`/documents/${doc.id}`}
                            className="font-label text-label-md text-light-primary hover:underline"
                          >
                            View / Renew
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3.5 border-t border-light-outline-variant/60 flex flex-wrap items-center justify-between gap-3 bg-light-surface-container-low/30">
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Showing {sortedDocs.length} documents for{" "}
                {selectedVehicle.registrationNo}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Documents are strictly isolated per vehicle.
              </p>
            </div>
          </>
        )}
      </section>

      {/* Add Vehicle Modal */}
      <Modal
        open={addVehicleOpen}
        onClose={() => setAddVehicleOpen(false)}
        titleId="client-add-veh-title"
      >
        <div className="px-6 py-4 border-b border-light-outline-variant/60 flex items-center justify-between">
          <h3
            id="client-add-veh-title"
            className="font-headline text-title-md text-light-on-surface"
          >
            Add Vehicle for {client.name}
          </h3>
          <button
            type="button"
            onClick={() => setAddVehicleOpen(false)}
            aria-label="Close modal"
            className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
        <form onSubmit={handleSaveVehicle} className="p-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="cv-reg"
              className="font-label text-label-md text-light-on-surface"
            >
              Registration Number
            </label>
            <input
              id="cv-reg"
              type="text"
              placeholder="MH-12-AB-9999"
              required
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="cv-model"
              className="font-label text-label-md text-light-on-surface"
            >
              Make &amp; Model
            </label>
            <input
              id="cv-model"
              type="text"
              placeholder="Tata Prima 5530.S"
              required
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
            />
          </div>
          <div className="pt-3 border-t border-light-outline-variant/60 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setAddVehicleOpen(false)}
              className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
            >
              Save Vehicle
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
