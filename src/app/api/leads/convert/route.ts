import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceIdFromClient } from "@/lib/data-service";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { lead_id, user_name } = body;

    if (!lead_id || !UUID_REGEX.test(lead_id)) {
      return NextResponse.json({ error: "Valid lead_id is required" }, { status: 400 });
    }

    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 400 });
    }

    // 1. Fetch Lead
    const { data: lead, error: leadErr } = await supabase
      .from("leads")
      .select("*, companies(name)")
      .eq("id", lead_id)
      .eq("workspace_id", workspaceId)
      .single();

    if (leadErr || !lead) {
      return NextResponse.json({ error: "Lead not found in your workspace" }, { status: 404 });
    }

    // 2. Database-level Idempotency Check: Verify if a Deal already exists for this Lead
    const { data: existingDealByLead } = await supabase
      .from("deals")
      .select("*, companies(name), contacts(first_name, last_name)")
      .eq("workspace_id", workspaceId)
      .eq("lead_id", lead_id)
      .maybeSingle();

    if (existingDealByLead) {
      const { data: existingConversion } = await supabase
        .from("activities")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("entity_type", "lead")
        .eq("entity_id", lead_id)
        .eq("type", "lead_converted")
        .maybeSingle();

      return NextResponse.json(
        {
          message: "Lead has already been converted to a Deal",
          already_converted: true,
          deal: {
            ...existingDealByLead,
            company_name: existingDealByLead.companies?.name || lead.company,
            contact_name: existingDealByLead.contacts
              ? `${existingDealByLead.contacts.first_name} ${existingDealByLead.contacts.last_name}`
              : undefined,
          },
          conversion_activity: existingConversion,
        },
        { status: 200 }
      );
    }

    // Secondary check: activities table
    const { data: existingConversion } = await supabase
      .from("activities")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("entity_type", "lead")
      .eq("entity_id", lead_id)
      .eq("type", "lead_converted")
      .maybeSingle();

    if (existingConversion) {
      return NextResponse.json(
        {
          message: "Lead has already been converted to a Deal",
          already_converted: true,
          conversion_activity: existingConversion,
        },
        { status: 200 }
      );
    }

    // 3. Ensure Company is resolved/created
    let companyId = lead.company_id;
    if (!companyId) {
      const compName = (lead.company || "").trim() || "Unassigned";
      const { data: existingComp } = await supabase
        .from("companies")
        .select("id")
        .eq("workspace_id", workspaceId)
        .ilike("name", compName)
        .maybeSingle();

      if (existingComp) {
        companyId = existingComp.id;
      } else {
        const { data: newComp } = await supabase
          .from("companies")
          .insert([
            {
              name: compName,
              workspace_id: workspaceId,
              industry: "Technology",
              tier: "Mid-Market",
              status: "active",
              annual_revenue: 0,
            },
          ])
          .select("id")
          .single();
        if (newComp) companyId = newComp.id;
      }

      if (companyId) {
        await supabase.from("leads").update({ company_id: companyId }).eq("id", lead_id);
      }
    }

    // 4. Create Deal in deals table with database-level lead_id foreign key & unique constraint
    const dealTitle = `${lead.first_name} ${lead.last_name} - ${lead.company}`;
    const dealAmount = Number(lead.estimated_value) || 0;
    const expectedClose = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];

    const { data: newDeal, error: dealCreateErr } = await supabase
      .from("deals")
      .insert([
        {
          title: dealTitle,
          amount: dealAmount,
          stage: "discovery",
          probability: 20,
          expected_close_date: expectedClose,
          company_id: companyId,
          contact_id: lead.prospect_contact_id || null, // Prospect Contact preserved
          assigned_to: lead.owner_id || null,           // Lead Owner preserved as Deal Owner
          workspace_id: workspaceId,
          lead_id: lead_id,                             // Invariant link with UNIQUE constraint
        },
      ])
      .select("*, companies(name), contacts(first_name, last_name)")
      .single();

    // If a concurrent request created the deal in a race condition, catch unique violation (23505)
    if (dealCreateErr) {
      if (
        dealCreateErr.code === "23505" ||
        dealCreateErr.message?.includes("deals_lead_id_unique_idx") ||
        dealCreateErr.message?.includes("duplicate key")
      ) {
        // Fetch the concurrently created deal
        const { data: winningDeal } = await supabase
          .from("deals")
          .select("*, companies(name), contacts(first_name, last_name)")
          .eq("workspace_id", workspaceId)
          .eq("lead_id", lead_id)
          .single();

        const formattedWinningDeal = winningDeal
          ? {
              ...winningDeal,
              company_name: winningDeal.companies?.name || lead.company,
              contact_name: winningDeal.contacts
                ? `${winningDeal.contacts.first_name} ${winningDeal.contacts.last_name}`
                : undefined,
            }
          : null;

        return NextResponse.json(
          {
            message: "Lead has already been converted to a Deal",
            already_converted: true,
            deal: formattedWinningDeal,
          },
          { status: 200 }
        );
      }

      return NextResponse.json(
        { error: dealCreateErr.message || "Failed to create deal from lead" },
        { status: 400 }
      );
    }

    // 5. Update Lead status to 'qualified'
    await supabase
      .from("leads")
      .update({ status: "qualified", updated_at: new Date().toISOString() })
      .eq("id", lead_id);

    const userName = user_name ? String(user_name).trim() : "System";

    // 6. Record conversion activity on Lead
    await supabase.from("activities").insert([
      {
        type: "lead_converted",
        title: "Lead Converted to Deal",
        description: `Lead converted to Deal "${newDeal.title}" with value ${dealAmount}. Deal ID: ${newDeal.id}`,
        user_name: userName,
        entity_type: "lead",
        entity_id: lead_id,
        workspace_id: workspaceId,
      },
    ]);

    // 7. Record conversion activity on Deal
    await supabase.from("activities").insert([
      {
        type: "lead_converted",
        title: "Deal Created from Lead",
        description: `Opportunity converted from Lead "${lead.first_name} ${lead.last_name}" (${lead.source}). Lead ID: ${lead.id}`,
        user_name: userName,
        entity_type: "deal",
        entity_id: newDeal.id,
        workspace_id: workspaceId,
      },
    ]);

    const formattedDeal = {
      ...newDeal,
      company_name: newDeal.companies?.name || lead.company,
      contact_name: newDeal.contacts
        ? `${newDeal.contacts.first_name} ${newDeal.contacts.last_name}`
        : undefined,
    };

    return NextResponse.json(
      {
        deal: formattedDeal,
        message: "Lead successfully converted to Deal",
        already_converted: false,
        source: "supabase",
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
