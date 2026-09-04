import { getContacts, getCurrentWorkspace } from "@/lib/data-service";
import { ContactsView } from "./contacts-view";

export const metadata = {
  title: "Contacts Directory | Studios Workspace",
  description: "Manage client and stakeholder contact details",
};

export default async function ContactsPage() {
  const contacts = await getContacts();
  const workspace = await getCurrentWorkspace();
  return <ContactsView initialContacts={contacts} baseTimezone={workspace?.timezone || "UTC"} />;
}
