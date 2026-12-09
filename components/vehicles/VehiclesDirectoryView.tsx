"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Modal } from "@/components/ui/Modal";
import type { Client, Vehicle } from "@/lib/types";
import { getDocumentStatusBadge } from "@/lib/utils/status";

interface VehiclesDirectoryViewProps {
  vehicles: Vehicle[];
  clients: Client[];
}

export function VehiclesDirectoryView({
  vehicles,
  clients,
}: VehiclesDirectoryViewProps) {
  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>(vehicles);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [addVehicleOpen, setAddVehicleOpen] = useState(false);

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehiclesList.filter((v) => {
      const matchSearch =
        !q ||
        v.registrationNo.toLowerCase().includes(q) ||
        v.clientName.toLowerCase().includes(q) ||
        v.shortModel.toLowerCase().includes(q);

      const minDays =
        v.docs.length > 0
          ? Math.min(...v.docs.map((d) => d.daysLeft))
          : 999;

      const derivedStatus =
        minDays < 0 ? "expired" : minDays <= 30 ? "expiring" : "valid";

      const matchStatus =
        statusFilter === "all" || derivedStatus === statusFilter;

      const matchType =
        typeFilter === "all" || v.clientType === typeFilter;

      return matchSearch && matchStatus && matchType;
    });
  }, [vehiclesList, search, statusFilter, typeFilter]);

  function handleSaveVehicle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const reg = String(form.get("reg") || "").trim().toUpperCase();
    const clientId = String(form.get("ownerId") || clients[0]?.id || "CL-1001");
    const owner = clients.find((c) => c.id === clientId) ?? clients[0];
    const model = String(form.get("model") || "Tata Prima 5530.S");
    const vehicleClass = String(form.get("vehicleClass") || "10-Wheeler HGV");
    const norm = reg.replace(/[^a-zA-Z0-9]/g, "");

    if (reg && owner) {
      const newVeh: Vehicle = {
        id: `veh-${Date.now()}`,
        clientId: owner.id,
        clientName: owner.name,
        clientType: owner.type,
        clientPhone: owner.phone,
        clientAddress: owner.address,
        registrationNo: reg,
        registrationNorm: norm,
        makeModel: `${model} • 2026 • ${vehicleClass}`,
        shortModel: model,
        year: 2026,
        vehicleClass,
        chassisNo: "MAT-NEW-PENDING",
        engineNo: "ENG-NEW-PENDING",
        gvw: "35,000 kg",
        registeringRto: "Pune RTO (MH-12)",
        fuelEmission: "Diesel • BS-VI",
        isActive: true,
        docs: [],
      };
      setVehiclesList((prev) => [newVeh, ...prev]);
    }
    setAddVehicleOpen(false);
  }

  return (
    <AppShell title="Vehicles" searchQuery={search} onSearchChange={setSearch}>
      {/* Page Intro & Primary Action */}
      <section
        aria-label="Vehicles Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h2 className="font-headline text-headline-lg text-light-on-surface">
            Vehicles
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Track registered commercial trucks, owner links, and per-vehicle
            compliance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAddVehicleOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span className="font-label text-label-lg">Add Vehicle</span>
          </button>
        </div>
      </section>

      {/* Search, Filters & Vehicles Table */}
      <section
        aria-label="Vehicle Directory"
        className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg flex flex-col"
      >
        {/* Filter Bar */}
        <div className="p-4 sm:px-5 border-b border-light-outline-variant/60 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <span
              className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by registration no, owner, or model..."
              aria-label="Search vehicles"
              className="w-full pl-9 pr-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant/70 font-body text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label
                htmlFor="veh-filter-status"
                className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
              >
                Status:
              </label>
              <select
                id="veh-filter-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded border border-light-outline-variant/70 bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-light-primary"
              >
                <option value="all">All Statuses</option>
                <option value="expired">Expired</option>
                <option value="expiring">Expiring Soon</option>
                <option value="valid">Compliant</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="veh-filter-type"
                className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
              >
                Owner:
              </label>
              <select
                id="veh-filter-type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded border border-light-outline-variant/70 bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-light-primary"
              >
                <option value="all">All Clients</option>
                <option value="Individual">Individual</option>
                <option value="Business">Business</option>
              </select>
            </div>
          </div>
        </div>

        {/* Vehicles Table */}
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[920px] text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant/60 bg-light-surface-container-low/50">
                <th className="py-3 px-5 font-label text-label-md text-light-on-surface-variant">
                  Vehicle
                </th>
                <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                  Owner / Client
                </th>
                <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                  Docs
                </th>
                <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                  Next Expiry
                </th>
                <th className="py-3 px-4 font-label text-label-md text-light-on-surface-variant">
                  Status
                </th>
                <th className="py-3 px-5 font-label text-label-md text-light-on-surface-variant text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/50">
              {filteredVehicles.map((veh) => {
                const nextDoc = [...veh.docs].sort(
                  (a, b) => a.daysLeft - b.daysLeft
                )[0];
                const badge = nextDoc
                  ? getDocumentStatusBadge(nextDoc.daysLeft)
                  : {
                      label: "No Docs",
                      className:
                        "bg-pending-container text-on-pending-container",
                    };

                return (
                  <tr
                    key={veh.id}
                    className="hover:bg-light-surface-container-low/40"
                  >
                    <td className="py-3.5 px-5">
                      <Link
                        href={`/vehicles/${veh.registrationNorm}`}
                        className="font-mono text-mono-md text-light-primary hover:underline"
                      >
                        {veh.registrationNo}
                      </Link>
                      <p className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {veh.shortModel} • {veh.vehicleClass}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/clients/${veh.clientId}`}
                        className="font-label text-label-md text-light-on-surface hover:text-light-primary hover:underline whitespace-nowrap"
                      >
                        {veh.clientName}
                      </Link>
                      <p className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {veh.clientId} • {veh.clientType}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-label text-label-md text-light-on-surface tabular-nums whitespace-nowrap">
                      {veh.docs.length} Docs
                    </td>
                    <td className="py-3.5 px-4 font-body text-body-sm text-light-on-surface tabular-nums whitespace-nowrap">
                      {nextDoc
                        ? `${nextDoc.type.split(" ")[0]} • ${nextDoc.expiryDate}`
                        : "—"}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <Link
                        href={`/vehicles/${veh.registrationNorm}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md whitespace-nowrap"
                      >
                        Open Docs
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 border-t border-light-outline-variant/60 flex items-center justify-between gap-4">
          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            Showing {filteredVehicles.length} of {vehiclesList.length} vehicles
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled
              className="px-3 py-1.5 rounded border border-light-outline-variant/60 bg-light-surface-container-low text-light-on-surface-variant font-label text-label-md cursor-not-allowed"
            >
              Previous
            </button>
            <button
              type="button"
              className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-md"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {/* Add Vehicle Modal */}
      <Modal
        open={addVehicleOpen}
        onClose={() => setAddVehicleOpen(false)}
        titleId="modal-add-veh-title"
      >
        <div className="px-6 py-4 border-b border-light-outline-variant/60 flex items-center justify-between">
          <h3
            id="modal-add-veh-title"
            className="font-headline text-title-md text-light-on-surface"
          >
            Add New Vehicle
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="veh-reg"
                className="font-label text-label-md text-light-on-surface"
              >
                Registration Number
              </label>
              <input
                id="veh-reg"
                name="reg"
                type="text"
                placeholder="MH-12-AB-1234"
                required
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="veh-owner"
                className="font-label text-label-md text-light-on-surface"
              >
                Client / Owner
              </label>
              <select
                id="veh-owner"
                name="ownerId"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="veh-model"
                className="font-label text-label-md text-light-on-surface"
              >
                Make &amp; Model
              </label>
              <input
                id="veh-model"
                name="model"
                type="text"
                placeholder="Tata Prima 5530.S"
                required
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="veh-class"
                className="font-label text-label-md text-light-on-surface"
              >
                Vehicle Class
              </label>
              <input
                id="veh-class"
                name="vehicleClass"
                type="text"
                placeholder="10-Wheeler HGV"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>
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
