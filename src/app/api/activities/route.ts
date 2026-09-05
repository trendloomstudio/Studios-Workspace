import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceIdFromClient } from "@/lib/data-service";

const VALID_ACTIVITY_TYPES = [
  "call",
  "email",
  "meeting",
  "note",
  "deal_stage_changed",
  "lead_converted",
];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const entityType = searchParams.get("entity_type");
    const entityId = searchParams.get("entity_id");

    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) {
      return NextResponse.json({ activities: [], source: "supabase" });
    }

    let query = supabase
      .from("activities")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (entityType && entityId) {
      const isUuid =
        typeof entityId === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entityId);

      if (!isUuid) {
        return NextResponse.json({ error: "Invalid entity_id" }, { status: 400 });
      }

      query = query.eq("entity_type", entityType).eq("entity_id", entityId);
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ activities: data || [], source: "supabase" });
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

    const { type, title, description, entity_type, entity_id, user_name } = body;

    if (!type || !VALID_ACTIVITY_TYPES.includes(type)) {
      return NextResponse.json(
        { error: `Invalid activity type. Must be one of: ${VALID_ACTIVITY_TYPES.join(", ")}` },
        { status: 400 }
      );
    }

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "Activity title is required" }, { status: 400 });
    }

    // Workspace isolation check for referenced entity
    if (entity_id && entity_type) {
      const isUuid =
        typeof entity_id === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entity_id);

      if (!isUuid) {
        return NextResponse.json({ error: "Invalid entity_id format" }, { status: 400 });
      }

      const targetTable = entity_type === "lead" ? "leads" : entity_type === "deal" ? "deals" : null;
      if (targetTable) {
        const { data: entityCheck, error: entityErr } = await supabase
          .from(targetTable)
          .select("id")
          .eq("id", entity_id)
          .eq("workspace_id", workspaceId)
          .maybeSingle();

        if (entityErr || !entityCheck) {
          return NextResponse.json(
            { error: `Entity not found or does not belong to your workspace` },
            { status: 403 }
          );
        }
      }
    }

    const { data, error } = await supabase
      .from("activities")
      .insert([
        {
          type,
          title: title.trim(),
          description: description ? String(description).trim() : null,
          user_name: user_name ? String(user_name).trim() : "System",
          entity_type: entity_type || null,
          entity_id: entity_id || null,
          workspace_id: workspaceId,
        },
      ])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ activity: data, source: "supabase" }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
