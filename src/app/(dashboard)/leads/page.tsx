import {
  getLeads,
  getCurrentWorkspace,
  getContacts,
  getCompanies,
  getWorkspaceMembers,
  getCurrentUser,
  getTasks,
} from "@/lib/data-service";
import { LeadsView } from "./leads-view";

export const metadata = {
  title: "Leads Management | Studios Workspace",
  description: "Manage and qualify inbound and outbound B2B leads",
};

export default async function LeadsPage() {
  const [leads, workspace, contacts, companies, members, currentUser, tasks] =
    await Promise.all([
      getLeads(),
      getCurrentWorkspace(),
      getContacts(),
      getCompanies(),
      getWorkspaceMembers(),
      getCurrentUser(),
      getTasks(),
    ]);

  return (
    <LeadsView
      initialLeads={leads}
      contacts={contacts}
      companies={companies}
      members={members}
      initialTasks={tasks}
      currentUser={currentUser}
      baseCurrency={workspace?.base_currency || "USD"}
      baseTimezone={workspace?.timezone || "UTC"}
    />
  );
}
