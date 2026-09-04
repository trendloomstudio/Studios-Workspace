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
    const { related_to_title: _related_to_title, assignee_name: _assignee_name, created_at: _created_at, updated_at: _updated_at, id: _id, ...columns } = body;
    const { data, error } = await supabase
      .from("tasks")
      .insert([{ ...columns, workspace_id: workspaceId }])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ task: data, source: "supabase" }, { status: 201 });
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
