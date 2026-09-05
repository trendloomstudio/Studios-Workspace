import { Suspense } from "react";
import { InviteView } from "./invite-view";

export const metadata = {
  title: "Workspace Invitation | Studios Workspace",
  description: "Accept your invitation to join Studios Workspace CRM",
};

export default function InvitePage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">Loading invitation...</div>}>
      <InviteView />
    </Suspense>
  );
}
