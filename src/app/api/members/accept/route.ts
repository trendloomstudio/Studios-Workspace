import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { token } = body;

    if (!token || typeof token !== "string" || !token.trim()) {
      return NextResponse.json({ error: "Invitation token is required" }, { status: 400 });
    }

    const cleanToken = token.trim();
    const tokenHash = crypto.createHash("sha256").update(cleanToken).digest("hex");

    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to accept a workspace invitation. Please sign in or register first." },
        { status: 401 }
      );
    }

    // Call atomic PostgreSQL procedure
    const { data, error } = await supabase.rpc("accept_workspace_invitation", {
      p_token_hash: tokenHash,
    });

    if (error) {
      // Map error messages appropriately
      const msg = error.message || "Failed to accept invitation";
      const status = msg.includes("Authentication")
        ? 401
        : msg.includes("matched") || msg.includes("authenticated as")
        ? 403
        : 400;

      return NextResponse.json({ error: msg }, { status });
    }

    return NextResponse.json({
      message: "Workspace invitation accepted successfully. You are now an active team member.",
      result: data,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
