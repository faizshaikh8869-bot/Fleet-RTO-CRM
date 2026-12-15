import { AppShell } from "@/components/layout/AppShell";
import { getSessionContext } from "@/lib/services/crm-service";
import { ProfileView } from "@/components/users/ProfileView";

export default async function ProfilePage() {
  const { tenant, user } = await getSessionContext();

  if (!user || !tenant) {
    return (
      <AppShell title="Profile Not Found">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Unable to load your profile. Please sign in again.
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="My Profile"
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "My Profile" },
      ]}
    >
      <ProfileView user={user} tenant={tenant} />
    </AppShell>
  );
}
