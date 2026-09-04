import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ workspace: null }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("workspace_id")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile?.workspace_id) {
      return NextResponse.json({ workspace: null });
    }

    const { data: workspace } = await supabase
      .from("workspaces")
      .select("*")
      .eq("id", profile.workspace_id)
      .maybeSingle();

    return NextResponse.json({ workspace });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message, workspace: null }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const supabase = await createClient();

    const { data: workspace, error } = await supabase.rpc("create_workspace", {
      p_name: body.name,
      p_industry: body.industry || null,
      p_base_currency: body.base_currency || null,
      p_timezone: body.timezone || null,
      p_country: body.country || null,
      p_fiscal_year_start: body.fiscal_year_start || null,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message || "Failed to create workspace" },
        { status: 400 }
      );
    }

    return NextResponse.json({ workspace }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
