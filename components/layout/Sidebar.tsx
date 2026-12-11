"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CURRENT_TENANT, CURRENT_USER } from "@/lib/mock-data";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
  reminderCount?: number;
}

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: "dashboard",
  },
  {
    href: "/upcoming-renewals",
    label: "Alert System",
    icon: "notifications_active",
  },
  {
    href: "/alerts",
    label: "Document Alerts",
    icon: "campaign",
  },
  {
    href: "/clients",
    label: "Clients",
    icon: "groups",
  },
  {
    href: "/vehicles",
    label: "Vehicles",
    icon: "directions_bus",
  },
  {
    href: "/renewal-reminders",
    label: "Renewal Reminder",
    icon: "notification_important",
    hasBadge: true,
  },
];

export function Sidebar({
  open,
  onClose,
  onOpenSettings,
  reminderCount = 18,
}: SidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-light-scrim/40 z-30 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        id="app-sidebar"
        aria-label="Primary Navigation"
        className={`fixed inset-y-0 left-0 z-40 w-[260px] shrink-0 min-h-screen bg-light-surface-container-lowest border-r border-light-outline-variant/70 flex flex-col justify-between transform lg:translate-x-0 lg:static transition-transform duration-surface-enter ease-surface-enter ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col">
          {/* App Logo & Name */}
          <div className="h-16 px-5 flex items-center justify-between border-b border-light-outline-variant/60">
            <Link
              href="/dashboard"
              className="flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
            >
              <span className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  local_shipping
                </span>
              </span>
              <div className="flex flex-col">
                <span className="font-headline text-title-md text-light-on-surface leading-tight">
                  TruckTracker
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  RTO &amp; Fleet CRM
                </span>
              </div>
            </Link>
            <button
              type="button"
              className="lg:hidden p-1.5 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              aria-label="Close navigation"
              onClick={onClose}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          {/* Primary Navigation */}
          <nav className="p-3 flex flex-col gap-1" aria-label="Main Menu">
            {NAV_ITEMS.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] transition-colors duration-state-change ease-state-change ${
                    isActive
                      ? "bg-[var(--accent-subtle)] text-[var(--accent)] font-semibold"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      className="material-symbols-outlined text-[20px] shrink-0"
                      style={
                        isActive ? { fontVariationSettings: "'FILL' 1" } : undefined
                      }
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="font-label text-label-lg whitespace-nowrap">
                      {item.label}
                    </span>
                  </span>

                  {item.hasBadge && (
                    <span
                      role="status"
                      className="inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded-full bg-light-error-container text-light-on-error-container tabular-nums"
                    >
                      <span className="font-label text-label-sm">
                        {reminderCount}
                      </span>
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Agency Profile, Logged-in User, Settings & Logout */}
        <div className="p-3 border-t border-light-outline-variant/60 flex flex-col gap-2 bg-light-surface-container-low/50">
          <div className="px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant/60">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-sm bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  domain
                </span>
              </span>
              <div className="min-w-0">
                <p className="font-label text-label-md text-light-on-surface truncate">
                  {CURRENT_TENANT.name}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                  {CURRENT_TENANT.zone} • {CURRENT_TENANT.rtoCode}
                </p>
              </div>
            </div>
          </div>

          <div className="px-3 py-1.5 flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0 font-label text-label-md">
              {CURRENT_USER.initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-label text-label-md text-light-on-surface truncate">
                {CURRENT_USER.name}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                {CURRENT_USER.title}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-lowest hover:text-light-on-surface border border-transparent hover:border-light-outline-variant/60 transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                settings
              </span>
              <span className="font-label text-label-md">Settings</span>
            </button>
            <Link
              href="/login"
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded text-light-on-surface-variant hover:bg-light-error-container/60 hover:text-light-on-error-container transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                logout
              </span>
              <span className="font-label text-label-md">Logout</span>
            </Link>
          </div>
        </div>
      </aside>
    </>
  );
}
