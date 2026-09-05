import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceIdFromClient } from "@/lib/data-service";

export async function GET() {
  try {
    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) {
      return NextResponse.json({ tasks: [], source: "supabase" });
    }
    const { data, error } = await supabase
      .from("tasks")
      .select("*, assignee:assigned_to(full_name)")
      .eq("workspace_id", workspaceId)
      .order("due_date", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const tasks = (data || []).map((t: Record<string, unknown> & { assignee?: { full_name: string } }) => ({
      ...t,
      assignee_name: t.assignee?.full_name,
    }));

    return NextResponse.json({ tasks, source: "supabase" });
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

    const {
      related_to_title: _related_to_title,
      assignee_name: _assignee_name,
      created_at: _created_at,
      updated_at: _updated_at,
      id: _id,
      ...columns
    } = body;

    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    // Workspace isolation check for Task Assignee (assigned_to)
    let assignedTo: string | null = null;
    if (columns.assigned_to) {
      if (!UUID_REGEX.test(columns.assigned_to)) {
        return NextResponse.json({ error: "Invalid assigned_to UUID format" }, { status: 400 });
      }
      const { data: assigneeCheck } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", columns.assigned_to)
        .eq("workspace_id", workspaceId)
        .maybeSingle();

      if (!assigneeCheck) {
        return NextResponse.json(
          { error: "Task assignee does not belong to your workspace" },
          { status: 403 }
        );
      }
      assignedTo = columns.assigned_to;
    }

    // Workspace isolation check for related entity (e.g. Lead)
    let relatedToId: string | null = null;
    let relatedToType = columns.related_to_type || null;
    if (columns.related_to_id) {
      if (!UUID_REGEX.test(columns.related_to_id)) {
        return NextResponse.json({ error: "Invalid related_to_id UUID format" }, { status: 400 });
      }
      const targetTable =
        relatedToType === "lead"
          ? "leads"
          : relatedToType === "deal"
          ? "deals"
          : relatedToType === "company"
          ? "companies"
          : relatedToType === "contact"
          ? "contacts"
          : null;

      if (targetTable) {
        const { data: relCheck } = await supabase
          .from(targetTable)
          .select("id")
          .eq("id", columns.related_to_id)
          .eq("workspace_id", workspaceId)
          .maybeSingle();

        if (!relCheck) {
          return NextResponse.json(
            { error: `Referenced ${relatedToType} does not belong to your workspace` },
            { status: 403 }
          );
        }
      }
      relatedToId = columns.related_to_id;
    }

    // Default due_date if missing because due_date is NOT NULL in schema
    const dueDate = columns.due_date || new Date(Date.now() + 7 * 86400000).toISOString();

    const { data, error } = await supabase
      .from("tasks")
      .insert([
        {
          ...columns,
          due_date: dueDate,
          assigned_to: assignedTo,
          related_to_id: relatedToId,
          related_to_type: relatedToType,
          workspace_id: workspaceId,
        },
      ])
      .select("*, assignee:assigned_to(full_name)")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const task = {
      ...data,
      assignee_name: data.assignee?.full_name,
    };

    return NextResponse.json({ task, source: "supabase" }, { status: 201 });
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
      return NextResponse.json({ error: "Task id is required" }, { status: 400 });
    }
    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);
    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 400 });
    }
    const { related_to_title: _related_to_title, assignee_name: _assignee_name, created_at: _created_at, updated_at: _updated_at, ...columns } = updates;

    if (columns.assigned_to) {
      const { data: assigneeCheck } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", columns.assigned_to)
        .eq("workspace_id", workspaceId)
        .maybeSingle();

      if (!assigneeCheck) {
        return NextResponse.json(
          { error: "Task assignee does not belong to your workspace" },
          { status: 403 }
        );
      }
    }

    if (columns.related_to_id && columns.related_to_type) {
      const targetTable =
        columns.related_to_type === "lead"
          ? "leads"
          : columns.related_to_type === "deal"
          ? "deals"
          : columns.related_to_type === "company"
          ? "companies"
          : columns.related_to_type === "contact"
          ? "contacts"
          : null;

      if (targetTable) {
        const { data: relCheck } = await supabase
          .from(targetTable)
          .select("id")
          .eq("id", columns.related_to_id)
          .eq("workspace_id", workspaceId)
          .maybeSingle();

        if (!relCheck) {
          return NextResponse.json(
            { error: `Referenced ${columns.related_to_type} does not belong to your workspace` },
            { status: 403 }
          );
        }
      }
    }

    const { data, error } = await supabase
      .from("tasks")
      .update({ ...columns, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("workspace_id", workspaceId)
      .select("*, assignee:assigned_to(full_name)")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (!data) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    const task = {
      ...data,
      assignee_name: (data as unknown as { assignee?: { full_name: string } }).assignee?.full_name,
    };
    return NextResponse.json({ task, source: "supabase" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
