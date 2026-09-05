import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceIdFromClient } from "@/lib/data-service";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, role = "sales_rep" } = body;

    if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
      return NextResponse.json({ error: "Valid email address is required" }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const validRoles = ["admin", "manager", "sales_rep"];
    if (!validRoles.includes(role)) {
      return NextResponse.json({ error: "Invalid role specified" }, { status: 400 });
    }

    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);

    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 400 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Verify caller is admin or workspace owner
    const { data: workspace } = await supabase
      .from("workspaces")
      .select("id, name, owner_id, max_seats")
      .eq("id", workspaceId)
      .single();

    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user?.id)
      .single();

    const isOwner = user?.id === workspace?.owner_id;
    const isAdmin = isOwner || callerProfile?.role === "admin";

    if (!isAdmin) {
      return NextResponse.json(
        { error: "Forbidden: Only workspace administrators can invite team members" },
        { status: 403 }
      );
    }

    // Capacity Check
    const maxSeats = workspace?.max_seats || 10;
    const [{ count: activeCount }, { count: pendingCount }] = await Promise.all([
      supabase
        .from("profiles")
        .select("*", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .eq("status", "active"),
      supabase
        .from("workspace_invitations")
        .select("*", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .eq("status", "pending")
        .gt("expires_at", new Date().toISOString()),
    ]);

    const activeSeats = activeCount || 0;
    const pendingInvites = pendingCount || 0;

    if (activeSeats + pendingInvites >= maxSeats) {
      return NextResponse.json(
        {
          error: `Workspace seat limit reached (${activeSeats} active + ${pendingInvites} pending of ${maxSeats} max seats). Upgrade capacity to invite more colleagues.`,
        },
        { status: 400 }
      );
    }

    // Check if email already belongs to an active member in this workspace
    const { data: existingMember } = await supabase
      .from("profiles")
      .select("id, status")
      .eq("workspace_id", workspaceId)
      .ilike("email", cleanEmail)
      .maybeSingle();

    if (existingMember && existingMember.status === "active") {
      return NextResponse.json(
        { error: "A team member with this email address already occupies an active seat in your workspace" },
        { status: 400 }
      );
    }

    // Check if pending invitation already exists
    const { data: existingInvite } = await supabase
      .from("workspace_invitations")
      .select("id, expires_at")
      .eq("workspace_id", workspaceId)
      .eq("status", "pending")
      .ilike("email", cleanEmail)
      .maybeSingle();

    if (existingInvite && new Date(existingInvite.expires_at) > new Date()) {
      return NextResponse.json(
        { error: "A pending invitation has already been sent to this email address" },
        { status: 400 }
      );
    }

    // Generate cryptographically secure random 32-byte token
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

    const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();

    const { data: newInvite, error: insertErr } = await supabase
      .from("workspace_invitations")
      .insert([
        {
          workspace_id: workspaceId,
          email: cleanEmail,
          role,
          status: "pending",
          invited_by: user?.id || null,
          token_hash: tokenHash,
          expires_at: expiresAt,
        },
      ])
      .select("id, email, role, status, created_at, expires_at")
      .single();

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 400 });
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const inviteUrl = `${appUrl}/invite?token=${rawToken}`;

    return NextResponse.json(
      {
        message: "Invitation issued successfully",
        invitation: newInvite,
        invite_url: inviteUrl,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
