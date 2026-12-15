"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getClients } from "@/lib/services/crm-service";
import type { Client } from "@/lib/types";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface TopBarProps {
  title: string;
  breadcrumbs?: BreadcrumbItem[];
  onOpenSidebar: () => void;
  onCloseSidebar: () => void;
  onOpenSettings: () => void;
  searchQuery?: string;
  onSearchChange?: (val: string) => void;
  userInitials?: string;
  userName?: string;
  userRoleLabel?: string;
}

export function TopBar({
  title,
  breadcrumbs,
  onOpenSidebar,
  onCloseSidebar,
  onOpenSettings,
  searchQuery,
  onSearchChange,
  userInitials = "•",
  userName = "",
  userRoleLabel = "",
}: TopBarProps) {
  const router = useRouter();
  const [localSearch, setLocalSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [clients, setClients] = useState<Client[]>([]);

  useEffect(() => {
    let cancelled = false;
    getClients().then((c) => {
      if (!cancelled) setClients(c);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const effectiveSearch = searchQuery ?? localSearch;

  const handleSearchInput = (val: string) => {
    if (onSearchChange) {
      onSearchChange(val);
    } else {
      setLocalSearch(val);
    }
  };

  const quickResults = useMemo(() => {
    const q = effectiveSearch.trim().toLowerCase();
    if (!q || onSearchChange) return [];

    const matches: {
      id: string;
      label: string;
      sub: string;
      href: string;
      icon: string;
    }[] = [];

    for (const c of clients) {
      if (
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.phone.replace(/\s+/g, "").includes(q)
      ) {
        matches.push({
          id: `c-${c.id}`,
          label: c.name,
          sub: `${c.code} • ${c.vehicles.length} Vehicles`,
          href: `/clients/${c.id}`,
          icon: "person",
        });
      }
      for (const v of c.vehicles) {
        if (
          v.registrationNo.toLowerCase().includes(q) ||
          v.registrationNorm.toLowerCase().includes(q) ||
          v.shortModel.toLowerCase().includes(q)
        ) {
          matches.push({
            id: `v-${v.id}`,
            label: v.registrationNo,
            sub: `${v.shortModel} • ${c.name}`,
            href: `/vehicles/${v.registrationNorm}`,
            icon: "local_shipping",
          });
        }
        for (const d of v.docs) {
          if (
            d.docNo.toLowerCase().includes(q) ||
            d.type.toLowerCase().includes(q)
          ) {
            matches.push({
              id: `d-${d.id}`,
              label: `${d.type} (${d.docNo})`,
              sub: `${v.registrationNo} • Exp ${d.expiryDate}`,
              href: `/documents/${d.id}`,
              icon: "description",
            });
          }
        }
      }
    }
    return matches.slice(0, 6);
  }, [effectiveSearch, onSearchChange, clients]);

  const crumbs = breadcrumbs ?? [
    { label: "Dashboard", href: "/dashboard" },
    { label: title },
  ];

  return (
    <header className="sticky top-0 z-20 bg-[var(--surface)] border-b border-[var(--border)]">
      <div className="h-16 px-3.5 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            className="lg:hidden p-2 -ml-1.5 rounded-[8px] text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
            aria-label="Open navigation"
            onClick={onOpenSidebar}
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              menu
            </span>
          </button>
          <div className="flex flex-col min-w-0">
            <nav
              aria-label="Breadcrumb"
              className="hidden sm:flex items-center gap-1.5 text-[var(--muted-foreground)]"
            >
              {crumbs.map((crumb, idx) => {
                const isLast = idx === crumbs.length - 1;
                return (
                  <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5 truncate">
                    {idx > 0 && (
                      <span
                        className="material-symbols-outlined text-[14px]"
                        aria-hidden="true"
                      >
                        chevron_right
                      </span>
                    )}
                    {crumb.href && !isLast ? (
                      <Link
                        href={crumb.href}
                        className="font-label text-label-sm hover:text-[var(--foreground)] hover:underline truncate"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span
                        className={`font-label text-label-sm truncate ${
                          isLast ? "text-[var(--foreground)]" : ""
                        }`}
                      >
                        {crumb.label}
                      </span>
                    )}
                  </span>
                );
              })}
            </nav>
            <h1 className="font-headline text-headline-md text-[var(--foreground)] leading-tight truncate">
              {title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((o) => !o)}
            aria-label="Toggle search"
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-[8px] bg-[var(--surface)] text-[var(--muted-foreground)] border border-[var(--border)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {mobileSearchOpen ? "close" : "search"}
            </span>
          </button>
        {/* Global Search with Quick Jump */}
        <div className="hidden md:flex items-center relative w-72">
          <span
            className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={effectiveSearch}
            onChange={(e) => handleSearchInput(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            placeholder="Search client, vehicle number, doc..."
            aria-label="Global search"
            className="w-full pl-9 pr-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant/70 font-body text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          />

          {searchFocused && quickResults.length > 0 && (
            <div className="animate-popover absolute top-full left-0 right-0 mt-1.5 bg-[var(--surface)] border border-[var(--border)] rounded-[14px] shadow-[var(--shadow-border-elevated)] overflow-hidden z-40">
              {quickResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onMouseDown={() => {
                    setLocalSearch("");
                    router.push(item.href);
                  }}
                  className="w-full px-3 py-2.5 text-left flex items-center gap-2.5 hover:bg-light-surface-container-low border-b border-light-outline-variant/40 last:border-b-0"
                >
                  <span
                    className="material-symbols-outlined text-[16px] text-light-primary shrink-0"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="font-label text-label-md text-light-on-surface truncate">
                      {item.label}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                      {item.sub}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <Link
          href="/renewal-reminders"
          aria-label="Notifications"
          className="relative inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            notifications
          </span>
          <span
            role="status"
            aria-label="Unread notifications"
            className="absolute top-2 right-2 inline-block w-2 h-2 rounded-full bg-light-error"
          />
        </Link>

        {/* User Profile Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setProfileMenuOpen((o) => !o)}
            aria-expanded={profileMenuOpen}
            className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded border border-light-outline-variant/70 bg-light-surface-container-lowest hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            <span className="w-7 h-7 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-sm">
              {userInitials}
            </span>
            <span className="hidden sm:inline font-label text-label-md text-light-on-surface">
              {userName || "Account"}
            </span>
            <span
              className="material-symbols-outlined text-[16px] text-light-on-surface-variant"
              aria-hidden="true"
            >
              expand_more
            </span>
          </button>

          {profileMenuOpen && (
            <div className="animate-popover absolute right-0 mt-1.5 w-56 bg-[var(--surface)] border border-[var(--border)] rounded-[14px] shadow-[var(--shadow-border-elevated)] overflow-hidden z-40">
              <div className="px-3.5 py-2.5 border-b border-[var(--border)] bg-[var(--muted)]">
                <p className="font-label text-label-md text-[var(--foreground)] truncate">
                  {userName || "Signed-in user"}
                </p>
                <p className="font-body text-body-sm text-[var(--muted-foreground)] truncate">
                  {userRoleLabel || "Agency account"}
                </p>
              </div>
              <Link
                href="/profile"
                onMouseDown={() => {
                  setProfileMenuOpen(false);
                  setMobileSearchOpen(false);
                  onCloseSidebar();
                  router.push("/profile");
                }}
                className="w-full px-3.5 py-2 text-left flex items-center gap-2 font-body text-body-sm text-[var(--foreground)] hover:bg-[var(--muted)]"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  person
                </span>
                <span>My Profile</span>
              </Link>
              <button
                type="button"
                onMouseDown={() => {
                  setProfileMenuOpen(false);
                  onOpenSettings();
                }}
                className="w-full px-3.5 py-2 text-left flex items-center gap-2 font-body text-body-sm text-[var(--foreground)] hover:bg-[var(--muted)] border-t border-[var(--border-soft)]"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  settings
                </span>
                <span>Agency Settings</span>
              </button>
              <Link
                href="/login"
                onMouseDown={() => router.push("/login")}
                className="w-full px-3.5 py-2 text-left flex items-center gap-2 font-body text-body-sm text-[var(--danger)] hover:bg-[var(--danger-subtle)] border-t border-[var(--border-soft)]"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  logout
                </span>
                <span>Sign Out</span>
              </Link>
            </div>
          )}
        </div>
      </div>
      </div>

      {/* Collapsible Mobile Search Bar */}
      {mobileSearchOpen && (
        <div className="md:hidden px-3.5 pb-3 border-t border-[var(--border-soft)] pt-2.5 bg-[var(--surface)]">
          <div className="relative">
            <span
              className="material-symbols-outlined text-[18px] text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={effectiveSearch}
              onChange={(e) => handleSearchInput(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Search client, vehicle number, doc..."
              aria-label="Mobile global search"
              className="w-full h-9 pl-9 pr-3 rounded-[8px] bg-[var(--muted)] border border-[var(--border)] font-body text-body-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:bg-[var(--surface)] focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] focus:outline-none"
            />
            {searchFocused && quickResults.length > 0 && (
              <div className="animate-popover absolute top-full left-0 right-0 mt-1.5 bg-[var(--surface)] border border-[var(--border)] rounded-[14px] shadow-[var(--shadow-border-elevated)] overflow-hidden z-40">
                {quickResults.map((item) => (
                  <button
                    key={`mob-${item.id}`}
                    type="button"
                    onMouseDown={() => {
                      setLocalSearch("");
                      setMobileSearchOpen(false);
                      router.push(item.href);
                    }}
                    className="w-full px-3 py-2.5 text-left flex items-center gap-2.5 hover:bg-[var(--muted)] border-b border-[var(--border-soft)] last:border-b-0"
                  >
                    <span
                      className="material-symbols-outlined text-[16px] text-[var(--accent)] shrink-0"
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="font-label text-label-md text-[var(--foreground)] truncate">
                        {item.label}
                      </p>
                      <p className="font-body text-body-sm text-[var(--muted-foreground)] truncate">
                        {item.sub}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
