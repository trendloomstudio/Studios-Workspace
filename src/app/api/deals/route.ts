import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceIdFromClient } from "@/lib/data-service";

export async function GET() {
  try {
    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) {
      return NextResponse.json({ deals: [], source: "supabase" });
    }
    const { data, error } = await supabase
      .from("deals")
      .select("*, companies(name), contacts(first_name, last_name)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const deals = (data || []).map(
      (
        d: Record<string, unknown> & {
          companies?: { name: string };
          contacts?: { first_name: string; last_name: string };
        }
      ) => ({
        ...d,
        company_name: d.companies?.name,
        contact_name: d.contacts
          ? `${d.contacts.first_name} ${d.contacts.last_name}`
          : undefined,
      })
    );

    return NextResponse.json({ deals, source: "supabase" });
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
    const isCompanyUuid =
      typeof body.company_id === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.company_id);

    if (isCompanyUuid) {
      const { data: compCheck } = await supabase
        .from("companies")
        .select("id")
        .eq("id", body.company_id)
        .eq("workspace_id", workspaceId)
        .maybeSingle();

      if (!compCheck) {
        return NextResponse.json(
          { error: "Company does not belong to your workspace" },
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

    let contactId: string | null = null;
    const isContactUuid =
      typeof body.contact_id === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.contact_id);
    if (isContactUuid) {
      const { data: contactCheck } = await supabase
        .from("contacts")
        .select("id")
        .eq("id", body.contact_id)
        .eq("workspace_id", workspaceId)
        .maybeSingle();

      if (!contactCheck) {
        return NextResponse.json(
          { error: "Contact does not belong to your workspace" },
          { status: 403 }
        );
      }
      contactId = body.contact_id;
    }

    let assignedTo: string | null = null;
    if (body.assigned_to) {
      const { data: profileCheck } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", body.assigned_to)
        .eq("workspace_id", workspaceId)
        .maybeSingle();

      if (!profileCheck) {
        return NextResponse.json(
          { error: "Assigned user does not belong to your workspace" },
          { status: 403 }
        );
      }
      assignedTo = body.assigned_to;
    }

    const dealPayload = {
      title: body.title,
      amount: Number(body.amount) || 0,
      stage: body.stage || "discovery",
      probability: Number(body.probability) || 20,
      expected_close_date: body.expected_close_date || new Date().toISOString().split("T")[0],
      company_id: companyId,
      contact_id: contactId,
      assigned_to: assignedTo,
      workspace_id: workspaceId,
    };

    const { data, error } = await supabase
      .from("deals")
      .insert([dealPayload])
      .select("*, companies(name), contacts(first_name, last_name)")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const formattedDeal = {
      ...data,
      company_name: data.companies?.name || body.company_name || undefined,
      contact_name: data.contacts
        ? `${data.contacts.first_name} ${data.contacts.last_name}`
        : body.contact_name || undefined,
    };

    return NextResponse.json({ deal: formattedDeal, source: "supabase" }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;
    if (!id) {
      return NextResponse.json({ error: "Deal id is required" }, { status: 400 });
    }
    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 400 });
    }

    const {
      company_name: _c,
      contact_name: _cn,
      created_at: _cr,
      updated_at: _u,
      ...validUpdates
    } = updates;

    const { data, error } = await supabase
      .from("deals")
      .update({ ...validUpdates, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("workspace_id", workspaceId)
      .select("*, companies(name), contacts(first_name, last_name)")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const formattedDeal = {
      ...data,
      company_name: data.companies?.name,
      contact_name: data.contacts
        ? `${data.contacts.first_name} ${data.contacts.last_name}`
        : undefined,
    };

    return NextResponse.json({ deal: formattedDeal, source: "supabase" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
