import { getDeals, getCurrentWorkspace } from "@/lib/data-service";
import { DealsView } from "./deals-view";

export const metadata = {
  title: "Deal Pipeline Kanban | Studios Workspace",
  description: "Manage sales opportunities and track pipeline velocity",
};

export default async function DealsPage() {
  const deals = await getDeals();
  const workspace = await getCurrentWorkspace();
  return <DealsView initialDeals={deals} baseCurrency={workspace?.base_currency || "USD"} />;
}
