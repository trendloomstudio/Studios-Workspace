import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceIdFromClient } from "@/lib/data-service";

export async function GET() {
  try {
    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) {
      return NextResponse.json({ leads: [], source: "supabase" });
    }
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

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const leads = (data || []).map((l: Record<string, unknown> & {
      companies?: { name: string };
      prospect_contact?: { first_name: string; last_name: string };
      provider_contact?: { first_name: string; last_name: string };
      owner?: { full_name: string };
    }) => ({
      ...l,
      company_name: l.companies?.name || l.company || "Unassigned",
      prospect_contact_name: l.prospect_contact
        ? `${l.prospect_contact.first_name} ${l.prospect_contact.last_name}`
        : undefined,
      provider_contact_name: l.provider_contact
        ? `${l.provider_contact.first_name} ${l.provider_contact.last_name}`
        : undefined,
      owner_name: l.owner?.full_name,
    }));

    return NextResponse.json({ leads, source: "supabase" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 400 });
    }

    const { company_name: _company_name, prospect_contact_name: _prospect_contact_name, provider_contact_name: _provider_contact_name, owner_name: _owner_name, created_at: _created_at, updated_at: _updated_at, id: _id, ...columns } = body;

    const { data, error } = await supabase
      .from("leads")
      .insert([{ ...columns, workspace_id: workspaceId }])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ lead: data, source: "supabase" }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
