import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceIdFromClient } from "@/lib/data-service";
import { getCountryDefaults, getDefaultTimezoneForCountry } from "@/lib/currency";

export async function GET() {
  try {
    const supabase = await createClient();
    const workspaceId = await getWorkspaceIdFromClient(supabase);

    if (!workspaceId) {
      return NextResponse.json({ settings: null, source: "supabase" });
    }

    const { data, error } = await supabase
      .from("workspaces")
      .select("name, base_currency, fiscal_year_start, timezone, country")
      .eq("id", workspaceId)
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      settings: {
        workspace_name: data?.name || "My Workspace",
        base_currency: data?.base_currency,
        fiscal_year_start: data?.fiscal_year_start,
        timezone: data?.timezone,
        country: data?.country,
      },
      source: "supabase",
    });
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

    const fieldValues: Record<string, string | null> = {
      name: body.workspace_name,
      base_currency: body.base_currency,
      fiscal_year_start: body.fiscal_year_start,
      timezone: body.timezone,
      updated_at: new Date().toISOString(),
    };

    // When the country changes and no explicit fiscal year / currency / timezone
    // was given, derive the country's defaults so they stay consistent with
    // the selection.
    if (body.country != null) {
      const defaults = getCountryDefaults(body.country);
      fieldValues.country = body.country;
      if (defaults) {
        if (!body.fiscal_year_start) {
          fieldValues.fiscal_year_start = defaults.fiscalYearLabel;
        }
        if (!body.base_currency) {
          fieldValues.base_currency = defaults.currency;
        }
        if (!body.timezone) {
          fieldValues.timezone = getDefaultTimezoneForCountry(body.country);
        }
      }
    }

    const { data, error } = await supabase
      .from("workspaces")
      .update(fieldValues)
      .eq("id", workspaceId)
      .select("name, base_currency, fiscal_year_start, timezone, country")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      {
        settings: {
          workspace_name: data?.name,
          base_currency: data?.base_currency,
          fiscal_year_start: data?.fiscal_year_start,
          timezone: data?.timezone,
          country: data?.country,
        },
        source: "supabase",
      }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
