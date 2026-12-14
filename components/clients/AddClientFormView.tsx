"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { ApiError, createClient } from "@/lib/services/crm-service";

interface DocUploadSlot {
  id: string;
  docType: string;
  docNo: string;
  issuedDate: string;
  attachedFileName?: string;
}

const DOC_TYPES = [
  "Registration Certificate (RC)",
  "Insurance",
  "PUC Certificate",
  "Fitness Certificate",
  "Goods Carriage Permit",
  "Road Tax",
  "Owner Aadhaar / PAN (KYC)",
];

export function AddClientFormView() {
  const [savedClientId, setSavedClientId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [docSlots, setDocSlots] = useState<DocUploadSlot[]>([
    {
      id: "slot-1",
      docType: "Registration Certificate (RC)",
      docNo: "",
      issuedDate: "",
    },
    {
      id: "slot-2",
      docType: "Insurance",
      docNo: "",
      issuedDate: "",
    },
  ]);

  function addDocSlot() {
    setDocSlots((prev) => [
      ...prev,
      {
        id: `slot-${Date.now()}`,
        docType: "PUC Certificate",
        docNo: "",
        issuedDate: "",
      },
    ]);
  }

  function removeDocSlot(id: string) {
    setDocSlots((prev) => prev.filter((s) => s.id !== id));
  }

  function updateDocSlot(id: string, patch: Partial<DocUploadSlot>) {
    setDocSlots((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await createClient({
        name: formData.get("name"),
        type: formData.get("type"),
        phone: formData.get("phone"),
        email: formData.get("email"),
        address: formData.get("address"),
        notes: formData.get("notes"),
        documents: docSlots,
      });
      setSavedClientId(res.id);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : "Could not save the client. Please try again."
      );
    } finally {
      setSubmitting(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <AppShell
      title="Add Client"
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Clients", href: "/clients" },
        { label: "Add Client" },
      ]}
    >
      {/* Page Intro */}
      <section
        aria-label="Add Client Intro"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h2 className="font-headline text-headline-lg text-light-on-surface">
            Onboard Client &amp; Documents
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Upload the client&apos;s particular vehicle and KYC documents first,
            then confirm owner and truck details.
          </p>
        </div>
        <Link
          href="/clients"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md text-light-on-surface shrink-0"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Clients</span>
        </Link>
      </section>

      {savedClientId && (
        <div
          className="p-4 rounded-lg bg-success-container text-on-success-container border border-success/30 flex flex-wrap items-center justify-between gap-3"
          role="status"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              check_circle
            </span>
            <p className="font-label text-label-md">
              Client profile and uploaded documents saved successfully.
            </p>
          </div>
          <Link href={`/clients/${savedClientId}`} className="font-label text-label-md underline">
            Open Client Details
          </Link>
        </div>
      )}

      {submitError && (
        <div
          className="p-4 rounded-lg bg-light-error-container text-light-on-error-container border border-light-error/30 flex items-center gap-2.5"
          role="alert"
        >
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
            error
          </span>
          <p className="font-label text-label-md">{submitError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {/* STEP 1: Upload Particular Documents */}
        <section
          aria-label="Step 1: Upload Particular Documents"
          className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5 sm:p-6 flex flex-col gap-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline-variant/60 pb-4">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md shrink-0">
                1
              </span>
              <div>
                <h3 className="font-headline text-title-md text-light-on-surface">
                  Upload Particular Documents First
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Attach RC, Insurance, PUC, Fitness, Permit, Road Tax, or Owner
                  KYC before filling details.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={addDocSlot}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-md text-light-on-surface"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                add
              </span>
              <span>Add Document Row</span>
            </button>
          </div>

          {/* Upload Dropzone */}
          <div className="rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-low/60 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="w-11 h-11 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant/70 text-light-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  cloud_upload
                </span>
              </span>
              <div>
                <p className="font-label text-label-lg text-light-on-surface">
                  Drop scanned PDFs or photos here
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Supports PDF, JPG, PNG up to 10 MB per document
                </p>
              </div>
            </div>
            <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors duration-state-change">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                upload_file
              </span>
              <span>Browse Files</span>
              <input
                type="file"
                multiple
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length === 0) return;
                  setDocSlots((prev) => [
                    ...prev,
                    ...files.map((file, idx) => ({
                      id: `slot-drop-${Date.now()}-${idx}`,
                      docType: "PUC Certificate",
                      docNo: "",
                      issuedDate: "",
                      attachedFileName: file.name,
                    })),
                  ]);
                }}
              />
            </label>
          </div>

          {/* Particular Document Rows */}
          <div className="flex flex-col gap-3">
            {docSlots.map((slot, index) => (
              <div
                key={slot.id}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-lg border border-light-outline-variant/60 bg-light-surface-container-low/40 items-end"
              >
                <div className="md:col-span-3 flex flex-col gap-1">
                  <label className="font-label text-label-sm text-light-on-surface-variant">
                    Document Type
                  </label>
                  <select
                    value={slot.docType}
                    onChange={(e) =>
                      updateDocSlot(slot.id, { docType: e.target.value })
                    }
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                  >
                    {DOC_TYPES.map((dt) => (
                      <option key={dt} value={dt}>
                        {dt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3 flex flex-col gap-1">
                  <label className="font-label text-label-sm text-light-on-surface-variant">
                    Document Number
                  </label>
                  <input
                    type="text"
                    value={slot.docNo}
                    onChange={(e) =>
                      updateDocSlot(slot.id, { docNo: e.target.value })
                    }
                    placeholder="Document number"
                    required={index === 0}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                  />
                </div>

                <div className="md:col-span-3 flex flex-col gap-1">
                  <label className="font-label text-label-sm text-light-on-surface-variant">
                    Issued Date
                  </label>
                  <input
                    type="date"
                    value={slot.issuedDate}
                    onChange={(e) =>
                      updateDocSlot(slot.id, { issuedDate: e.target.value })
                    }
                    required={index === 0}
                    className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                  />
                </div>

                <div className="md:col-span-3 flex items-center justify-between gap-2">
                  {slot.attachedFileName ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap">
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        check_circle
                      </span>
                      <span>{slot.attachedFileName}</span>
                    </span>
                  ) : (
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-sm text-light-on-surface whitespace-nowrap">
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        attach_file
                      </span>
                      <span>Attach File</span>
                      <input
                        type="file"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            updateDocSlot(slot.id, {
                              attachedFileName: file.name,
                            });
                          }
                        }}
                      />
                    </label>
                  )}

                  <button
                    type="button"
                    onClick={() => removeDocSlot(slot.id)}
                    className="p-1.5 rounded text-light-on-surface-variant hover:bg-light-error-container/60 hover:text-light-on-error-container"
                    aria-label="Remove document row"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      delete
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* STEP 2 & STEP 3: Client Details + Vehicle Assignment */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Step 2: Client Details (7 cols) */}
          <section
            aria-label="Step 2: Client Details"
            className="xl:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5 sm:p-6 flex flex-col gap-4"
          >
            <div className="flex items-center gap-3 border-b border-light-outline-variant/60 pb-4">
              <span className="w-8 h-8 rounded bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center font-label text-label-md shrink-0">
                2
              </span>
              <div>
                <h3 className="font-headline text-title-md text-light-on-surface">
                  Client Details
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Owner or transport business contact information
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="c-name"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Full Name / Business Name
                </label>
                <input
                  id="c-name"
                  name="name"
                  type="text"
                  placeholder="Full name / business name"
                  required
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="c-type"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Customer Type
                </label>
                <select
                  id="c-type"
                  name="type"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                >
                  <option>Individual</option>
                  <option>Business</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="c-phone"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Phone Number (WhatsApp)
                </label>
                <input
                  id="c-phone"
                  name="phone"
                  type="tel"
                  placeholder="Phone number"
                  required
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="c-email"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Email (Optional)
                </label>
                <input
                  id="c-email"
                  name="email"
                  type="email"
                  placeholder="Email address"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="c-address"
                className="font-label text-label-md text-light-on-surface"
              >
                Address
              </label>
              <input
                id="c-address"
                name="address"
                type="text"
                placeholder="Address"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="c-notes"
                className="font-label text-label-md text-light-on-surface"
              >
                Reminder &amp; Billing Notes
              </label>
              <input
                id="c-notes"
                name="notes"
                type="text"
                placeholder="e.g. Prefers WhatsApp reminders 7 days before expiry"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>
          </section>

          {/* Step 3: Client Vehicle's Details (5 cols) */}
          <section
            aria-label="Step 3: Client Vehicle's Details"
            className="xl:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5 sm:p-6 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-light-outline-variant/60 pb-4">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center font-label text-label-md shrink-0">
                  3
                </span>
                <div>
                  <h3 className="font-headline text-title-md text-light-on-surface">
                    Client Vehicle&apos;s Details
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    RTO registration &amp; technical details for this truck
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="v-reg"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Registration Number
                </label>
                <input
                  id="v-reg"
                  name="reg"
                  type="text"
                  placeholder="Registration number"
                  required
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="v-rto"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Registering RTO
                </label>
                <input
                  id="v-rto"
                  name="rto"
                  type="text"
                  placeholder="Registering RTO"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="v-model"
                className="font-label text-label-md text-light-on-surface"
              >
                Make &amp; Model
              </label>
              <input
                id="v-model"
                name="model"
                type="text"
                placeholder="Make and model"
                required
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="v-class"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Vehicle Class
                </label>
                <input
                  id="v-class"
                  name="vehicleClass"
                  type="text"
                  placeholder="Vehicle class"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="v-year"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Model Year
                </label>
                <input
                  id="v-year"
                  name="year"
                  type="number"
                  placeholder="2023"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-light-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="v-chassis"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Chassis Number
                </label>
                <input
                  id="v-chassis"
                  name="chassis"
                  type="text"
                  placeholder="Chassis number"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="v-engine"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Engine Number
                </label>
                <input
                  id="v-engine"
                  name="engine"
                  type="text"
                  placeholder="Engine number"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="v-gvw"
                  className="font-label text-label-md text-light-on-surface"
                >
                  GVW / Capacity
                </label>
                <input
                  id="v-gvw"
                  name="gvw"
                  type="text"
                  placeholder="GVW / capacity"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="v-fuel"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Fuel &amp; Emission
                </label>
                <select
                  id="v-fuel"
                  name="fuel"
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
                >
                  <option>Diesel • BS-VI</option>
                  <option>Diesel • BS-IV</option>
                  <option>CNG • BS-VI</option>
                  <option>Electric</option>
                </select>
              </div>
            </div>
          </section>
        </div>

        {/* Form Action Footer */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Uploaded documents are isolated to the assigned vehicle and client.
          </p>
          <div className="w-full sm:w-auto flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3">
            <Link
              href="/clients"
              className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg text-center whitespace-nowrap"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              aria-busy={submitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change whitespace-nowrap disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                person_add
              </span>
              <span className="font-label text-label-lg whitespace-nowrap">
                {submitting ? "Saving…" : "Save Client & Documents"}
              </span>
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
}
