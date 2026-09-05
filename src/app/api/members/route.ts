import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceIdFromClient } from "@/lib/data-service";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET() {
  try {
    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);

    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 400 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Fetch workspace info (capacity, owner)
    const { data: workspace } = await supabase
      .from("workspaces")
      .select("id, name, owner_id, max_seats")
      .eq("id", workspaceId)
      .single();

    const ownerId = workspace?.owner_id;
    const maxSeats = workspace?.max_seats || 10;

    // Fetch members in workspace
    const { data: membersData, error: memErr } = await supabase
      .from("profiles")
      .select("id, full_name, email, role, status, avatar_url, created_at")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: true });

    if (memErr) {
      return NextResponse.json({ error: memErr.message }, { status: 500 });
    }

    // Fetch pending invitations in workspace
    const { data: invData, error: invErr } = await supabase
      .from("workspace_invitations")
      .select("id, email, role, status, created_at, expires_at")
      .eq("workspace_id", workspaceId)
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (invErr) {
      return NextResponse.json({ error: invErr.message }, { status: 500 });
    }

    const members = (membersData || []).map((m) => ({
      ...m,
      is_owner: m.id === ownerId,
    }));

    const invitations = invData || [];

    const activeSeats = members.filter((m) => m.status === "active").length;
    const pendingInvites = invitations.length;
    const availableSeats = Math.max(0, maxSeats - activeSeats - pendingInvites);

    const callerProfile = members.find((m) => m.id === user?.id);
    const currentUserRole = callerProfile?.role || "sales_rep";
    const isOwner = user?.id === ownerId;
    const isAdmin = isOwner || currentUserRole === "admin";

    return NextResponse.json({
      members,
      invitations,
      capacity: {
        active_seats: activeSeats,
        pending_invites: pendingInvites,
        max_seats: maxSeats,
        available_seats: availableSeats,
      },
      current_user: {
        id: user?.id,
        role: currentUserRole,
        is_owner: isOwner,
        is_admin: isAdmin,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, role, status } = body;

    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Valid member id is required" }, { status: 400 });
    }

    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);

    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 400 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Verify caller has admin permission
    const { data: workspace } = await supabase
      .from("workspaces")
      .select("owner_id")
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
        { error: "Forbidden: Only workspace administrators can manage team member roles and seats" },
        { status: 403 }
      );
    }

    // Verify target member belongs to this workspace
    const { data: targetProfile } = await supabase
      .from("profiles")
      .select("id, role, status, workspace_id")
      .eq("id", id)
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (!targetProfile) {
      return NextResponse.json(
        { error: "Member not found in your workspace" },
        { status: 404 }
      );
    }

    // Owner protection rule
    const isTargetOwner = id === workspace?.owner_id;
    if (isTargetOwner) {
      if (role && role !== "admin") {
        return NextResponse.json(
          { error: "Workspace owner role cannot be changed from admin" },
          { status: 400 }
        );
      }
      if (status && status !== "active") {
        return NextResponse.json(
          { error: "Workspace owner cannot be suspended or deactivated" },
          { status: 400 }
        );
      }
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (role) {
      const validRoles = ["admin", "manager", "sales_rep"];
      if (!validRoles.includes(role)) {
        return NextResponse.json({ error: "Invalid role value" }, { status: 400 });
      }
      updates.role = role;
    }

    if (status) {
      const validStatuses = ["active", "suspended", "inactive"];
      if (!validStatuses.includes(status)) {
        return NextResponse.json({ error: "Invalid status value" }, { status: 400 });
      }
      updates.status = status;
    }

    const { data: updatedMember, error: updateErr } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", id)
      .eq("workspace_id", workspaceId)
      .select("id, full_name, email, role, status, avatar_url, created_at")
      .single();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 400 });
    }

    return NextResponse.json({
      member: {
        ...updatedMember,
        is_owner: isTargetOwner,
      },
      message: "Member updated successfully",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const type = searchParams.get("type") || "member";

    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Valid target id is required" }, { status: 400 });
    }

    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);

    if (!workspaceId) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 400 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Verify caller is admin
    const { data: workspace } = await supabase
      .from("workspaces")
      .select("owner_id")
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
        { error: "Forbidden: Only workspace administrators can manage team member seats" },
        { status: 403 }
      );
    }

    if (type === "invitation") {
      // Revoke invitation
      const { data: invCheck } = await supabase
        .from("workspace_invitations")
        .select("id")
        .eq("id", id)
        .eq("workspace_id", workspaceId)
        .maybeSingle();

      if (!invCheck) {
        return NextResponse.json({ error: "Invitation not found in your workspace" }, { status: 404 });
      }

      const { error: delErr } = await supabase
        .from("workspace_invitations")
        .update({ status: "revoked" })
        .eq("id", id)
        .eq("workspace_id", workspaceId);

      if (delErr) {
        return NextResponse.json({ error: delErr.message }, { status: 400 });
      }

      return NextResponse.json({ message: "Invitation revoked successfully" });
    }

    // Member canonical deactivation
    if (id === workspace?.owner_id) {
      return NextResponse.json(
        { error: "Workspace owner cannot be deactivated or removed" },
        { status: 400 }
      );
    }

    const { data: memberCheck } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", id)
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (!memberCheck) {
      return NextResponse.json({ error: "Member not found in your workspace" }, { status: 404 });
    }

    // Status-based deactivation canonical model: retains historical CRM ownership
    const { error: deactErr } = await supabase
      .from("profiles")
      .update({ status: "inactive", updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("workspace_id", workspaceId);

    if (deactErr) {
      return NextResponse.json({ error: deactErr.message }, { status: 400 });
    }

    return NextResponse.json({
      message: "Member seat deactivated successfully. CRM historical ownership retained.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
