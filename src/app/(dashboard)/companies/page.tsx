import { getCompanies, getCurrentWorkspace } from "@/lib/data-service";
import { CompaniesView } from "./companies-view";

export const metadata = {
  title: "Companies & Accounts | Studios Workspace",
  description: "Track enterprise accounts, company details, and customer tiers",
};

export default async function CompaniesPage() {
  const companies = await getCompanies();
  const workspace = await getCurrentWorkspace();
  return <CompaniesView initialCompanies={companies} baseCurrency={workspace?.base_currency || "USD"} />;
}
