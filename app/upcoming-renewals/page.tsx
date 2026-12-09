import { UpcomingRenewalsView } from "@/components/renewals/UpcomingRenewalsView";
import { getRenewalBoardCards } from "@/lib/services/crm-service";

export default async function UpcomingRenewalsPage() {
  const cards = await getRenewalBoardCards();
  return <UpcomingRenewalsView cards={cards} />;
}
