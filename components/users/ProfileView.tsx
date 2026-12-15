import { AppShell } from "@/components/layout/AppShell";
import type { AgentUser, TenantInfo } from "@/lib/types";

interface ProfileViewProps {
  user: AgentUser;
  tenant: TenantInfo;
}

function roleLabel(role: AgentUser["role"]): string {
  if (role === "owner") return "Agency Owner";
  if (role === "staff") return "Staff";
  return role;
}

function tenantStatusLabel(status: TenantInfo["status"]): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function ProfileView({ user, tenant }: ProfileViewProps) {
  return (
    <AppShell
      title="My Profile"
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "My Profile" },
      ]}
    >
      {/* Profile Header */}
      <section
        aria-label="Profile Header"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <span className="w-14 h-14 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[32px]" aria-hidden="true">
              {user.initials}
            </span>
          </span>
          <div>
            <h2 className="font-headline text-headline-lg text-light-on-surface">
              {user.name}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {user.email}
            </p>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
              {roleLabel(user.role)}
            </span>
          </div>
        </div>
      </section>

      {/* Account Details */}
      <section
        aria-label="Account Details"
        className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch"
      >
        <article className="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5">
          <h3 className="font-headline text-title-md text-light-on-surface mb-4">
            Account Details
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Full Name
              </p>
              <p className="font-body text-body-md text-light-on-surface">
                {user.name}
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Email
              </p>
              <p className="font-body text-body-md text-light-on-surface tabular-nums">
                {user.email}
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Role
              </p>
              <p className="font-body text-body-md text-light-on-surface">
                {roleLabel(user.role)}
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Title
              </p>
              <p className="font-body text-body-md text-light-on-surface">
                {user.title}
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                User ID
              </p>
              <p className="font-mono text-mono-md text-light-on-surface-variant">
                {user.id}
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Initials
              </p>
              <p className="font-body text-body-md text-light-on-surface">
                {user.initials}
              </p>
            </div>
          </div>
        </article>
      </section>

      {/* Tenant / Agency Details */}
      <section
        aria-label="Tenant (Agency) Details"
        className="bg-light-surface-container-lowest border border-light-outline-variant/70 rounded-lg p-5 flex flex-col"
      >
        <div
          className="flex items-center justify-between gap-2 border-b border-light-outline-variant/60 pb-4"
        >
          <h3 className="font-headline text-title-md text-light-on-surface">
            Agency / Tenant
          </h3>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
              tenant.status === "active"
                ? "bg-success-container text-on-success-container"
                : tenant.status === "suspended"
                  ? "bg-light-error-container text-light-on-error-container"
                  : "bg-warning-container text-on-warning-container"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                tenant.status === "active"
                  ? "bg-success"
                  : tenant.status === "suspended"
                    ? "bg-light-error"
                    : "bg-warning"
              }`}
              aria-hidden="true"
            />
            <span>{tenantStatusLabel(tenant.status)}</span>
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Agency Name
            </p>
            <p className="font-body text-body-md text-light-on-surface">
              {tenant.name}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Zone
            </p>
            <p className="font-body text-body-md text-light-on-surface">
              {tenant.zone}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              RTO Code
            </p>
            <p className="font-mono text-mono-md text-light-on-surface tabular-nums uppercase">
              {tenant.rtoCode}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Timezone
            </p>
            <p className="font-body text-body-md text-light-on-surface">
              {tenant.timezone}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Tenant ID
            </p>
            <p className="font-mono text-mono-md text-light-on-surface-variant">
              {tenant.id}
            </p>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
