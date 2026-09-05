import { getContacts, getCurrentWorkspace, getCompanies } from "@/lib/data-service";
import { ContactsView } from "./contacts-view";

export const metadata = {
  title: "Contacts Directory | Studios Workspace",
  description: "Manage client and stakeholder contact details",
};

export default async function ContactsPage() {
  const [contacts, workspace, companies] = await Promise.all([
    getContacts(),
    getCurrentWorkspace(),
    getCompanies(),
  ]);
  return (
    <ContactsView
      initialContacts={contacts}
      companies={companies}
      baseTimezone={workspace?.timezone || "UTC"}
    />
  );
}
