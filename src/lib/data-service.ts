import { createClient as createServerClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Lead, Deal, Contact, Company, Task, Activity, DashboardMetrics, Workspace, WorkspaceMember } from "@/types/crm";
import { isSupabaseConfigured } from "./supabase/config";
export { isSupabaseConfigured };

export type { Workspace };

export async function getWorkspaceIdFromClient(supabase: SupabaseClient): Promise<string | null> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.id) {
      const { data } = await supabase
        .from("profiles")
        .select("workspace_id")
        .eq("id", user.id)
        .maybeSingle();
      if (data?.workspace_id) return data.workspace_id;
    }
    const { data } = await supabase
      .from("profiles")
      .select("workspace_id")
      .limit(1);
    return data?.[0]?.workspace_id || null;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<{ id: string; full_name: string; email: string } | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    return {
      id: user.id,
      full_name: (user.user_metadata?.full_name as string) || user.email || "",
      email: user.email || "",
    };
  } catch {
    return null;
  }
}

export async function getCurrentWorkspace(): Promise<Workspace | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.id) return null;

    const { data: profile } = await supabase
      .from("profiles")
      .select("workspace_id")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile?.workspace_id) return null;

    const { data } = await supabase
      .from("workspaces")
      .select("*")
      .eq("id", profile.workspace_id)
      .maybeSingle();

    return (data as Workspace) || null;
  } catch {
    return null;
  }
}

export async function hasWorkspace(): Promise<boolean> {
  return Boolean(await getCurrentWorkspace());
}

export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  const emptyMetrics: DashboardMetrics = {
    total_revenue: 0,
    pipeline_value: 0,
    active_deals_count: 0,
    win_rate: 0,
    active_leads_count: 0,
    pending_tasks_count: 0,
    deals_by_stage: {
      discovery: { count: 0, total_amount: 0 },
      proposal: { count: 0, total_amount: 0 },
      negotiation: { count: 0, total_amount: 0 },
      won: { count: 0, total_amount: 0 },
      lost: { count: 0, total_amount: 0 },
    },
    monthly_revenue_history: [
      { month: "Nov", won: 0, pipeline: 0 },
      { month: "Dec", won: 0, pipeline: 0 },
      { month: "Jan", won: 0, pipeline: 0 },
      { month: "Feb", won: 0, pipeline: 0 },
      { month: "Mar", won: 0, pipeline: 0 },
    ],
    recent_activities: [],
  };

  if (!isSupabaseConfigured()) {
    return emptyMetrics;
  }

  try {
    const supabase = await createServerClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) return emptyMetrics;
    const [{ count: leadCount }, { count: dealCount }, { data: deals }, { count: taskCount }] =
      await Promise.all([
        supabase.from("leads").select("*", { count: "exact", head: true }).eq("workspace_id", workspaceId),
        supabase.from("deals").select("*", { count: "exact", head: true }).eq("workspace_id", workspaceId),
        supabase.from("deals").select("stage, amount").eq("workspace_id", workspaceId),
        supabase.from("tasks").select("*", { count: "exact", head: true }).eq("status", "pending").eq("workspace_id", workspaceId),
      ]);

    const dealsByStage = {
      discovery: { count: 0, total_amount: 0 },
      proposal: { count: 0, total_amount: 0 },
      negotiation: { count: 0, total_amount: 0 },
      won: { count: 0, total_amount: 0 },
      lost: { count: 0, total_amount: 0 },
    };

    let totalRevenue = 0;
    let pipelineValue = 0;

    deals?.forEach((deal: { stage: keyof typeof dealsByStage; amount: number }) => {
      const amount = Number(deal.amount) || 0;
      if (dealsByStage[deal.stage]) {
        dealsByStage[deal.stage].count += 1;
        dealsByStage[deal.stage].total_amount += amount;
      }
      if (deal.stage === "won") {
        totalRevenue += amount;
      } else if (deal.stage !== "lost") {
        pipelineValue += amount;
      }
    });

    const { data: activities } = await supabase
      .from("activities")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(5);

    return {
      total_revenue: totalRevenue,
      pipeline_value: pipelineValue,
      active_deals_count: dealCount || 0,
      win_rate: deals?.length ? Math.round(((dealsByStage.won.count) / deals.length) * 100) : 0,
      active_leads_count: leadCount || 0,
      pending_tasks_count: taskCount || 0,
      deals_by_stage: dealsByStage,
      monthly_revenue_history: emptyMetrics.monthly_revenue_history,
      recent_activities: (activities as Activity[]) || [],
    };
  } catch (err) {
    console.warn("Error fetching dashboard metrics from Supabase:", err);
    return emptyMetrics;
  }
}

export async function getLeads(): Promise<Lead[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const supabase = await createServerClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) return [];
    const { data, error } = await supabase
      .from("leads")
      .select(`
        *,
        companies(name),
        prospect_contact:prospect_contact_id(first_name, last_name),
        provider_contact:provider_contact_id(first_name, last_name),
        owner:owner_id(full_name)
      `)
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (error || !data) {
      return [];
    }
    return (data as Array<Lead & {
      companies?: { name: string };
      prospect_contact?: { first_name: string; last_name: string };
      provider_contact?: { first_name: string; last_name: string };
      owner?: { full_name: string };
    }>).map((l) => ({
      ...l,
      company_name: l.companies?.name || l.company || "Unassigned",
      prospect_contact_name: l.prospect_contact
        ? `${l.prospect_contact.first_name} ${l.prospect_contact.last_name}`
        : undefined,
      provider_contact_name: l.provider_contact
        ? `${l.provider_contact.first_name} ${l.provider_contact.last_name}`
        : undefined,
      owner_name: l.owner?.full_name,
    })) as Lead[];
  } catch {
    return [];
  }
}

export async function getWorkspaceMembers(): Promise<WorkspaceMember[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const supabase = await createServerClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) return [];

    const [{ data: ws }, { data: profiles, error }] = await Promise.all([
      supabase.from("workspaces").select("owner_id").eq("id", workspaceId).maybeSingle(),
      supabase
        .from("profiles")
        .select("id, full_name, email, role, status, avatar_url, created_at")
        .eq("workspace_id", workspaceId)
        .order("full_name", { ascending: true }),
    ]);

    if (error || !profiles) {
      return [];
    }

    const ownerId = ws?.owner_id;
    return profiles.map(p => ({
      ...p,
      is_owner: p.id === ownerId,
    })) as WorkspaceMember[];
  } catch {
    return [];
  }
}

export async function getDeals(): Promise<Deal[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const supabase = await createServerClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) return [];
    const { data, error } = await supabase
      .from("deals")
      .select("*, companies(name), contacts(first_name, last_name)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (error || !data) {
      return [];
    }

    return (data as Array<Deal & { companies?: { name: string }; contacts?: { first_name: string; last_name: string } }>).map((d) => ({
      ...d,
      company_name: d.companies?.name || "Unassigned",
      contact_name: d.contacts ? `${d.contacts.first_name} ${d.contacts.last_name}` : undefined,
    })) as Deal[];
  } catch {
    return [];
  }
}

export async function getContacts(): Promise<Contact[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const supabase = await createServerClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) return [];
    const { data, error } = await supabase
      .from("contacts")
      .select("*, companies(name)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (error || !data) {
      return [];
    }

    return (data as Array<Contact & { companies?: { name: string } }>).map((c) => ({
      ...c,
      company_name: c.companies?.name,
    })) as Contact[];
  } catch {
    return [];
  }
}

export async function getCompanies(): Promise<Company[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const supabase = await createServerClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) return [];
    const { data, error } = await supabase
      .from("companies")
      .select("*, contacts(count), deals(count)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (error || !data) {
      return [];
    }

    return (data as Array<Company & { contacts?: { count: number }[]; deals?: { count: number }[] }>).map((c) => ({
      ...c,
      contact_count: c.contacts?.[0]?.count || 0,
      deal_count: c.deals?.[0]?.count || 0,
    })) as Company[];
  } catch {
    return [];
  }
}

export async function getTasks(): Promise<Task[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }

  try {
    const supabase = await createServerClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) return [];
    const { data, error } = await supabase
      .from("tasks")
      .select("*, assignee:assigned_to(full_name)")
      .eq("workspace_id", workspaceId)
      .order("due_date", { ascending: true });

    if (error || !data) {
      return [];
    }

    const tasks = data as Array<Task & { assignee?: { full_name: string } }>;

    let leadMap = new Map<string, string>();
    try {
      const dueTypeIds = [
        ...new Set(tasks.filter((t) => t.related_to_type === "lead" && t.related_to_id).map((t) => t.related_to_id)),
      ];
      if (dueTypeIds.length > 0) {
        const { data: leads } = await supabase
          .from("leads")
          .select("id, first_name, last_name")
          .in("id", dueTypeIds);
        leadMap = new Map(
          (leads || []).map((l) => [l.id, `${l.first_name} ${l.last_name}`])
        );
      }
    } catch {
      leadMap = new Map();
    }

    return tasks.map((t) => ({
      ...t,
      assignee_name: t.assignee?.full_name,
      related_to_title:
        t.related_to_type === "lead" && t.related_to_id
          ? leadMap.get(t.related_to_id) || t.related_to_title || undefined
          : t.related_to_title,
    })) as Task[];
  } catch {
    return [];
  }
}
