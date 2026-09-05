import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceIdFromClient } from "@/lib/data-service";

export async function GET() {
  try {
    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) {
      return NextResponse.json({ contacts: [], source: "supabase" });
    }
    const { data, error } = await supabase
      .from("contacts")
      .select("*, companies(name)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const contacts = (data || []).map((c: Record<string, unknown> & { companies?: { name: string } }) => ({
      ...c,
      company_name: c.companies?.name,
    }));

    return NextResponse.json({ contacts, source: "supabase" });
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

    let companyId: string | null = null;
    const isUuid =
      typeof body.company_id === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.company_id);

    if (isUuid) {
      const { data: compCheck } = await supabase
        .from("companies")
        .select("id")
        .eq("id", body.company_id)
        .eq("workspace_id", workspaceId)
        .maybeSingle();

      if (!compCheck) {
        return NextResponse.json(
          { error: "Referenced company does not belong to your workspace" },
          { status: 403 }
        );
      }
      companyId = body.company_id;
    } else if (body.company_name && typeof body.company_name === "string" && body.company_name.trim()) {
      const trimmedName = body.company_name.trim();
      const { data: existingCompany } = await supabase
        .from("companies")
        .select("id")
        .eq("workspace_id", workspaceId)
        .ilike("name", trimmedName)
        .maybeSingle();

      if (existingCompany?.id) {
        companyId = existingCompany.id;
      } else {
        const { data: newCompany, error: compErr } = await supabase
          .from("companies")
          .insert([
            {
              name: trimmedName,
              workspace_id: workspaceId,
              industry: "General",
              tier: "Mid-Market",
              status: "active",
              annual_revenue: 0,
            },
          ])
          .select("id")
          .single();

        if (!compErr && newCompany?.id) {
          companyId = newCompany.id;
        }
      }
    }

    const contactPayload = {
      first_name: body.first_name,
      last_name: body.last_name,
      email: body.email,
      phone: body.phone || null,
      title: body.title,
      company_id: companyId,
      is_primary: Boolean(body.is_primary),
      status: body.status || "active",
      last_contacted_at: body.last_contacted_at || new Date().toISOString(),
      workspace_id: workspaceId,
    };

    const { data, error } = await supabase
      .from("contacts")
      .insert([contactPayload])
      .select("*, companies(name)")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const formattedContact = {
      ...data,
      company_name: data.companies?.name || body.company_name || undefined,
    };

    return NextResponse.json({ contact: formattedContact, source: "supabase" }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
