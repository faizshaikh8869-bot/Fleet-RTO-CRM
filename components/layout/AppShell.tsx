"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Modal } from "@/components/ui/Modal";
import { getSessionContext } from "@/lib/services/crm-service";
import { Sidebar } from "./Sidebar";
import { TopBar, type BreadcrumbItem } from "./TopBar";

interface AppShellProps {
  title: string;
  breadcrumbs?: BreadcrumbItem[];
  children: ReactNode;
  searchQuery?: string;
  onSearchChange?: (val: string) => void;
}

function initialsFromEmail(email: string): string {
  const parts = email
    .split("@")[0]
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "•";
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

export function AppShell({
  title,
  breadcrumbs,
  children,
  searchQuery,
  onSearchChange,
}: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [agencyName, setAgencyName] = useState("");
  const [rtoCode, setRtoCode] = useState("");
  const [rule30, setRule30] = useState(true);
  const [rule7, setRule7] = useState(true);
  const [rule1, setRule1] = useState(true);
  const [smsFallback, setSmsFallback] = useState(true);

  const [userEmail, setUserEmail] = useState("");
  const [userRole, setUserRole] = useState("");

  useEffect(() => {
    let cancelled = false;
    getSessionContext().then(({ user }) => {
      if (cancelled || !user) return;
      setUserEmail(user.email ?? "");
      setUserRole(user.role ?? "");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const userInitials = initialsFromEmail(userEmail);
  const userRoleLabel =
    userRole === "owner" ? "Agency Owner" : userRole === "staff" ? "Staff" : "";

  function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setSettingsSaved(true);
    setTimeout(() => {
      setSettingsSaved(false);
      setSettingsOpen(false);
    }, 800);
  }

  return (
    <div className="min-h-screen flex bg-[var(--background)] overflow-x-hidden">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onOpenSettings={() => setSettingsOpen(true)}
        userEmail={userEmail}
        userInitials={userInitials}
        userRoleLabel={userRoleLabel}
      />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          title={title}
          breadcrumbs={breadcrumbs}
          onOpenSidebar={() => setSidebarOpen(true)}
          onCloseSidebar={() => setSidebarOpen(false)}
          onOpenSettings={() => setSettingsOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          userInitials={userInitials}
          userName={userEmail}
          userRoleLabel={userRoleLabel}
        />
        <main className="flex-1 min-w-0 p-3.5 sm:p-6 max-w-[1440px] w-full mx-auto flex flex-col gap-5 sm:gap-6">
          {children}
        </main>
      </div>

      {/* Agency & Reminder Settings Modal */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        titleId="agency-settings-title"
      >
        <div className="px-6 py-4 border-b border-light-outline-variant/60 flex items-center justify-between">
          <h3
            id="agency-settings-title"
            className="font-headline text-title-md text-light-on-surface"
          >
            Agency &amp; Reminder Settings
          </h3>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            aria-label="Close settings"
            className="p-1 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <form onSubmit={handleSaveSettings} className="p-6 flex flex-col gap-4">
          {settingsSaved && (
            <div className="p-3 rounded bg-success-container text-on-success-container font-label text-label-md">
              Settings saved successfully.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label
                htmlFor="set-agency-name"
                className="font-label text-label-md text-light-on-surface"
              >
                Agency Name
              </label>
              <input
                id="set-agency-name"
                type="text"
                value={agencyName}
                placeholder="Agency name"
                onChange={(e) => setAgencyName(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="set-rto-code"
                className="font-label text-label-md text-light-on-surface"
              >
                RTO Zone
              </label>
              <input
                id="set-rto-code"
                type="text"
                value={rtoCode}
                placeholder="RTO zone"
                onChange={(e) => setRtoCode(e.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-mono-md text-light-on-surface"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant/60">
            <p className="font-label text-label-md text-light-on-surface">
              Automated Reminder Rules (days before expiry)
            </p>
            <div className="flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rule30}
                  onChange={(e) => setRule30(e.target.checked)}
                  className="rounded border-light-outline-variant text-light-primary"
                />
                <span className="font-body text-body-sm">30 Days</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rule7}
                  onChange={(e) => setRule7(e.target.checked)}
                  className="rounded border-light-outline-variant text-light-primary"
                />
                <span className="font-body text-body-sm">7 Days</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rule1}
                  onChange={(e) => setRule1(e.target.checked)}
                  className="rounded border-light-outline-variant text-light-primary"
                />
                <span className="font-body text-body-sm">1 Day</span>
              </label>
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={smsFallback}
              onChange={(e) => setSmsFallback(e.target.checked)}
              className="rounded border-light-outline-variant text-light-primary"
            />
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Retry via SMS automatically if WhatsApp delivery fails
            </span>
          </label>

          <div className="pt-3 border-t border-light-outline-variant/60 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg"
            >
              Save Settings
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
