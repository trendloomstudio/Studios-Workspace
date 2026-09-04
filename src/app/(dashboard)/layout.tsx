import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getCurrentWorkspace, getCurrentUser } from "@/lib/data-service";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const isConfigured = isSupabaseConfigured();
  const workspace = isConfigured ? await getCurrentWorkspace() : null;

  // In demo mode (no Supabase configured) keep showing the dashboard.
  // Once configured, users must have a workspace before accessing the app.
  if (isConfigured && !workspace) {
    redirect("/setup");
  }

  const user = isConfigured ? await getCurrentUser() : null;

  return (
    <DashboardShell
      workspaceName={workspace?.name || "My Workspace"}
      userName={user?.full_name || "Workspace Owner"}
    >
      {children}
    </DashboardShell>
  );
}
