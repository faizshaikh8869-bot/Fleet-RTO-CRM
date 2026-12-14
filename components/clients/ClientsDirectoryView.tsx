"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { KpiCard } from "@/components/ui/KpiCard";
import { Modal } from "@/components/ui/Modal";
import type { Client } from "@/lib/types";

interface ClientsDirectoryViewProps {
  clients: Client[];
}

export function ClientsDirectoryView({ clients }: ClientsDirectoryViewProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [fleetFilter, setFleetFilter] = useState("all");
  const [addVehicleOpen, setAddVehicleOpen] = useState(false);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      const matchSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.phone.replace(/\s+/g, "").includes(q);
      const matchType = typeFilter === "all" || c.type === typeFilter;
      const vCount = c.vehicles.length;
      const matchFleet =
        fleetFilter === "all" ||
        (fleetFilter === "single" && vCount === 1) ||
        (fleetFilter === "multi" && vCount >= 2);
      return matchSearch && matchType && matchFleet;
    });
  }, [clients, search, typeFilter, fleetFilter]);

  function handleSaveVehicle(e: FormEvent) {
    e.preventDefault();
    // TODO: Wire up POST /api/vehicles
    setAddVehicleOpen(false);
  }

  return (
    <AppShell title="Clients" searchQuery={search} onSearchChange={setSearch}>
      {/* Page Intro & Primary Action */}
      <section
        aria-label="Clients Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h2 className="font-headline text-headline-lg text-light-on-surface">
            Clients
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage your customers and their vehicles.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAddVehicleOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span
              className="material-symbols-outlined text-[18px] text-light-primary"
              aria-hidden="true"
            >
              local_shipping
            </span>
            <span className="font-label text-label-lg">Add Vehicle</span>
          </button>

          <Link
            href="/clients/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              person_add
            </span>
            <span className="font-label text-label-lg">Add Client</span>
          </Link>
        </div>
      </section>

      {/* Summary Cards (3 Cards) */}
      <section
        aria-label="Client Summary"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch"
      >
        <KpiCard
          label="Total Clients"
          icon="groups"
          value="148"
          subtitle="Registered agency customers"
        />
        <KpiCard
          label="Active Clients"
          icon="verified_user"
          iconBoxClassName="bg-success-container text-on-success-container"
          value="141"
          subtitle="Accounts with active fleets"
        />
        <KpiCard
          label="Multi-Vehicle Clients"
          icon="hub"
          value="42"
          subtitle="Clients owning 2+ trucks"
        />
      </section>

      {/* Search, Filters & Client Cards */}
      <section
        aria-label="Client Directory"
        className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg flex flex-col"
      >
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
              placeholder="Search by name, phone number, or client ID..."
              aria-label="Search clients by name, phone number, or client ID"
              className="w-full pl-9 pr-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant/70 font-body text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-type"
                className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
              >
                Type:
              </label>
              <select
                id="filter-type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded border border-light-outline-variant/70 bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-light-primary"
              >
                <option value="all">All Types</option>
                <option value="Individual">Individual</option>
                <option value="Business">Business</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-vehicles"
                className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap"
              >
                Fleet:
              </label>
              <select
                id="filter-vehicles"
                value={fleetFilter}
                onChange={(e) => setFleetFilter(e.target.value)}
                className="rounded border border-light-outline-variant/70 bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface py-1.5 pl-3 pr-8 focus:border-light-primary focus:ring-light-primary"
              >
                <option value="all">Any Vehicle Count</option>
                <option value="single">1 Vehicle</option>
                <option value="multi">2+ Vehicles</option>
              </select>
            </div>
          </div>
        </div>

        {/* Client Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 p-4 sm:p-5">
          {filteredClients.length === 0 ? (
            <div className="col-span-full py-10 text-center text-light-on-surface-variant font-body text-body-md">
              No clients match the current filter.
            </div>
          ) : (
            filteredClients.map((client) => {
              const docCount = client.vehicles.reduce(
                (sum, v) => sum + v.docs.length,
                0
              );
              return (
                <button
                  key={client.id}
                  type="button"
                  onClick={() => router.push(`/clients/${client.id}`)}
                  className="text-left bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5 flex flex-col justify-between gap-4 hover:border-light-primary hover:bg-light-surface-container-low/40 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                >
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div className="min-w-0">
                      <span className="font-mono text-mono-md text-light-on-surface-variant">
                        {client.code}
                      </span>
                      <h3 className="font-headline text-title-md text-light-on-surface mt-0.5 truncate">
                        {client.name}
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {client.type} • {client.city}
                      </p>
                    </div>
                    <span
                      role="status"
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container whitespace-nowrap shrink-0"
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-success shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-label text-label-sm">Active</span>
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 text-light-on-surface">
                      <span
                        className="material-symbols-outlined text-[16px] text-light-on-surface-variant shrink-0"
                        aria-hidden="true"
                      >
                        call
                      </span>
                      <span className="font-body text-body-sm tabular-nums">
                        {client.phone}
                      </span>
                    </div>
                    {client.email && (
                      <div className="flex items-center gap-2 text-light-on-surface-variant">
                        <span
                          className="material-symbols-outlined text-[16px] shrink-0"
                          aria-hidden="true"
                        >
                          mail
                        </span>
                        <span className="font-body text-body-sm truncate">
                          {client.email}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-light-outline-variant/50 flex items-center justify-between gap-2 w-full">
                    <span className="inline-flex items-center gap-1.5 font-label text-label-md text-light-on-surface tabular-nums">
                      <span
                        className="material-symbols-outlined text-[16px] text-light-primary"
                        aria-hidden="true"
                      >
                        local_shipping
                      </span>
                      <span>
                        {client.vehicles.length}{" "}
                        {client.vehicles.length === 1 ? "Truck" : "Trucks"} •{" "}
                        {docCount} Docs
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-label text-label-md text-light-primary">
                      <span>Open Details</span>
                      <span
                        className="material-symbols-outlined text-[16px]"
                        aria-hidden="true"
                      >
                        arrow_forward
                      </span>
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Quick Add Vehicle Modal */}
      <Modal
        open={addVehicleOpen}
        onClose={() => setAddVehicleOpen(false)}
        titleId="modal-add-vehicle-title"
      >
        <div className="px-6 py-4 border-b border-light-outline-variant/60 flex items-center justify-between">
          <h3
            id="modal-add-vehicle-title"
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
                htmlFor="modal-veh-reg"
                className="font-label text-label-md text-light-on-surface"
              >
                Registration Number
              </label>
              <input
                id="modal-veh-reg"
                type="text"
                placeholder="Registration number"
                required
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="modal-veh-owner"
                className="font-label text-label-md text-light-on-surface"
              >
                Client / Owner
              </label>
              <select
                id="modal-veh-owner"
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
                htmlFor="modal-veh-model"
                className="font-label text-label-md text-light-on-surface"
              >
                Make &amp; Model
              </label>
              <input
                id="modal-veh-model"
                type="text"
                placeholder="Make and model"
                required
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="modal-veh-class"
                className="font-label text-label-md text-light-on-surface"
              >
                Vehicle Class
              </label>
              <input
                id="modal-veh-class"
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
