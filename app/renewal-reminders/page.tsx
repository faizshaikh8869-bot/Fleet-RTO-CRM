import { RenewalRemindersView } from "@/components/renewals/RenewalRemindersView";
import { getReminderQueue } from "@/lib/services/crm-service";

export default async function RenewalRemindersPage() {
  const queue = await getReminderQueue();
  return <RenewalRemindersView initialQueue={queue} />;
}
