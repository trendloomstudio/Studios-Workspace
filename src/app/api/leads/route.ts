import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceIdFromClient } from "@/lib/data-service";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(val: unknown): val is string {
  return typeof val === "string" && UUID_REGEX.test(val);
}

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

    // 1. Validate Workspace Isolation for referenced entities
    let companyId: string | null = null;
    if (body.company_id) {
      if (!isValidUuid(body.company_id)) {
        return NextResponse.json({ error: "Invalid company_id format" }, { status: 400 });
      }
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
    }

    let prospectContactId: string | null = null;
    if (body.prospect_contact_id) {
      if (!isValidUuid(body.prospect_contact_id)) {
        return NextResponse.json({ error: "Invalid prospect_contact_id format" }, { status: 400 });
      }
      const { data: prospectCheck } = await supabase
        .from("contacts")
        .select("id, company_id")
        .eq("id", body.prospect_contact_id)
        .eq("workspace_id", workspaceId)
        .maybeSingle();

      if (!prospectCheck) {
        return NextResponse.json(
          { error: "Referenced prospect contact does not belong to your workspace" },
          { status: 403 }
        );
      }
      prospectContactId = body.prospect_contact_id;
      // Inherit company_id if not explicitly set
      if (!companyId && prospectCheck.company_id) {
        companyId = prospectCheck.company_id;
      }
    }

    let providerContactId: string | null = null;
    if (body.provider_contact_id) {
      if (!isValidUuid(body.provider_contact_id)) {
        return NextResponse.json({ error: "Invalid provider_contact_id format" }, { status: 400 });
      }
      const { data: providerCheck } = await supabase
        .from("contacts")
        .select("id")
        .eq("id", body.provider_contact_id)
        .eq("workspace_id", workspaceId)
        .maybeSingle();

      if (!providerCheck) {
        return NextResponse.json(
          { error: "Referenced lead provider contact does not belong to your workspace" },
          { status: 403 }
        );
      }
      providerContactId = body.provider_contact_id;
    }

    let ownerId: string | null = null;
    if (body.owner_id) {
      if (!isValidUuid(body.owner_id)) {
        return NextResponse.json({ error: "Invalid owner_id format" }, { status: 400 });
      }
      const { data: ownerCheck } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", body.owner_id)
        .eq("workspace_id", workspaceId)
        .maybeSingle();

      if (!ownerCheck) {
        return NextResponse.json(
          { error: "Referenced lead owner does not belong to your workspace" },
          { status: 403 }
        );
      }
      ownerId = body.owner_id;
    }

    // 2. Company name resolution/creation if company_id is still missing
    const companyName = (body.company || body.company_name || "").trim() || "Unassigned";
    if (!companyId && companyName && companyName !== "Unassigned") {
      const { data: existingComp } = await supabase
        .from("companies")
        .select("id")
        .eq("workspace_id", workspaceId)
        .ilike("name", companyName)
        .maybeSingle();

      if (existingComp) {
        companyId = existingComp.id;
      } else {
        const { data: newComp } = await supabase
          .from("companies")
          .insert([
            {
              name: companyName,
              workspace_id: workspaceId,
              industry: "Technology",
              tier: "Mid-Market",
              status: "prospect",
              annual_revenue: 0,
            },
          ])
          .select("id")
          .single();

        if (newComp) {
          companyId = newComp.id;
        }
      }
    }

    const leadPayload = {
      first_name: (body.first_name || "").trim(),
      last_name: (body.last_name || "").trim(),
      email: (body.email || "").trim(),
      phone: body.phone ? String(body.phone).trim() : null,
      company: companyName,
      title: body.title ? String(body.title).trim() : null,
      status: body.status || "new",
      source: body.source || "website",
      score: Math.min(100, Math.max(0, Number(body.score) || 50)),
      estimated_value: Math.max(0, Number(body.estimated_value) || 0),
      notes: body.notes ? String(body.notes).trim() : null,
      company_id: companyId,
      prospect_contact_id: prospectContactId,
      provider_contact_id: providerContactId,
      owner_id: ownerId,
      workspace_id: workspaceId,
    };

    const { data, error } = await supabase
      .from("leads")
      .insert([leadPayload])
      .select(`
        *,
        companies(name),
        prospect_contact:prospect_contact_id(first_name, last_name),
        provider_contact:provider_contact_id(first_name, last_name),
        owner:owner_id(full_name)
      `)
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Auto-log initial "Lead Created" activity
    await supabase.from("activities").insert([
      {
        type: "note",
        title: "Lead Created",
        description: `Lead created for ${data.first_name} ${data.last_name} (${companyName})`,
        user_name: body.creator_name || "System",
        entity_type: "lead",
        entity_id: data.id,
        workspace_id: workspaceId,
      },
    ]);

    const formattedLead = {
      ...data,
      company_name: data.companies?.name || data.company,
      prospect_contact_name: data.prospect_contact
        ? `${data.prospect_contact.first_name} ${data.prospect_contact.last_name}`
        : undefined,
      provider_contact_name: data.provider_contact
        ? `${data.provider_contact.first_name} ${data.provider_contact.last_name}`
        : undefined,
      owner_name: data.owner?.full_name,
    };

    return NextResponse.json({ lead: formattedLead, source: "supabase" }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, status, score, estimated_value, notes, user_name } = body;

    if (!id || !isValidUuid(id)) {
      return NextResponse.json({ error: "Valid Lead id is required" }, { status: 400 });
    }

    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 400 });
    }

    // Fetch existing lead to check workspace isolation and status progression
    const { data: existingLead, error: fetchErr } = await supabase
      .from("leads")
      .select("*")
      .eq("id", id)
      .eq("workspace_id", workspaceId)
      .single();

    if (fetchErr || !existingLead) {
      return NextResponse.json({ error: "Lead not found in your workspace" }, { status: 404 });
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    // Progression rule validation
    if (status && status !== existingLead.status) {
      const validStatuses = ["new", "contacted", "qualified", "lost"];
      if (!validStatuses.includes(status)) {
        return NextResponse.json({ error: "Invalid status value" }, { status: 400 });
      }

      // Disallow backward transition from qualified
      if (existingLead.status === "qualified" && (status === "new" || status === "contacted")) {
        return NextResponse.json(
          { error: "Cannot revert a Qualified lead back to New or Contacted" },
          { status: 400 }
        );
      }

      updates.status = status;

      // Log status transition activity
      await supabase.from("activities").insert([
        {
          type: "note",
          title: `Status Changed to ${status.toUpperCase()}`,
          description: `Lead status progressed from ${existingLead.status} to ${status}`,
          user_name: user_name || "System",
          entity_type: "lead",
          entity_id: id,
          workspace_id: workspaceId,
        },
      ]);
    }

    if (score !== undefined) {
      updates.score = Math.min(100, Math.max(0, Number(score) || 0));
    }
    if (estimated_value !== undefined) {
      updates.estimated_value = Math.max(0, Number(estimated_value) || 0);
    }
    if (notes !== undefined) {
      updates.notes = notes ? String(notes).trim() : null;
    }

    const { data, error } = await supabase
      .from("leads")
      .update(updates)
      .eq("id", id)
      .eq("workspace_id", workspaceId)
      .select(`
        *,
        companies(name),
        prospect_contact:prospect_contact_id(first_name, last_name),
        provider_contact:provider_contact_id(first_name, last_name),
        owner:owner_id(full_name)
      `)
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const formattedLead = {
      ...data,
      company_name: data.companies?.name || data.company,
      prospect_contact_name: data.prospect_contact
        ? `${data.prospect_contact.first_name} ${data.prospect_contact.last_name}`
        : undefined,
      provider_contact_name: data.provider_contact
        ? `${data.provider_contact.first_name} ${data.provider_contact.last_name}`
        : undefined,
      owner_name: data.owner?.full_name,
    };

    return NextResponse.json({ lead: formattedLead, source: "supabase" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
