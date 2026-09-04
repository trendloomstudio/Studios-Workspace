-- ==============================================================================
-- Studios Workspace - Country-aware fiscal year & base currency
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Add a country column to workspaces. The country drives the default
--    fiscal-year convention and base currency, while remaining independent
--    per workspace. base_currency / fiscal_year_start can still be overridden.
-- ------------------------------------------------------------------------------
ALTER TABLE public.workspaces
    ADD COLUMN IF NOT EXISTS country TEXT;

-- Drop the earlier 4-arg create_workspace overload so the country-aware
-- version below is the single, unambiguous implementation.
DROP FUNCTION IF EXISTS public.create_workspace(text, text, text, text);

-- ------------------------------------------------------------------------------
-- 2. Update create_workspace to accept an optional country. When supplied, it
--    derives the country's standard fiscal-year and base-currency defaults.
--    Explicit currency/fiscal overrides still win.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_workspace(
    p_name TEXT,
    p_industry TEXT DEFAULT NULL,
    p_base_currency TEXT DEFAULT NULL,
    p_timezone TEXT DEFAULT NULL,
    p_country TEXT DEFAULT NULL,
    p_fiscal_year_start TEXT DEFAULT NULL
)
RETURNS public.workspaces
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_ws public.workspaces;
    v_currency TEXT;
    v_fiscal TEXT;
    v_timezone TEXT;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Timezone default derived from country (overridable by explicit p_timezone).
    v_timezone := COALESCE(NULLIF(TRIM(p_timezone), ''), 'UTC');
    IF NULLIF(TRIM(p_timezone), '') IS NULL THEN
        IF NULLIF(TRIM(p_country), '') = 'IN' THEN
            v_timezone := 'Asia/Kolkata';
        ELSIF NULLIF(TRIM(p_country), '') = 'US' THEN
            v_timezone := 'America/New_York';
        ELSIF NULLIF(TRIM(p_country), '') = 'GB' THEN
            v_timezone := 'Europe/London';
        ELSIF NULLIF(TRIM(p_country), '') = 'AE' THEN
            v_timezone := 'Asia/Dubai';
        ELSIF NULLIF(TRIM(p_country), '') = 'SG' THEN
            v_timezone := 'Asia/Singapore';
        ELSIF NULLIF(TRIM(p_country), '') = 'AU' THEN
            v_timezone := 'Australia/Sydney';
        ELSIF NULLIF(TRIM(p_country), '') = 'NZ' THEN
            v_timezone := 'Pacific/Auckland';
        ELSIF NULLIF(TRIM(p_country), '') = 'CA' THEN
            v_timezone := 'America/Toronto';
        ELSIF NULLIF(TRIM(p_country), '') = 'JP' THEN
            v_timezone := 'Asia/Tokyo';
        ELSIF NULLIF(TRIM(p_country), '') = 'DE' THEN
            v_timezone := 'Europe/Berlin';
        ELSIF NULLIF(TRIM(p_country), '') = 'FR' THEN
            v_timezone := 'Europe/Paris';
        ELSIF NULLIF(TRIM(p_country), '') = 'NL' THEN
            v_timezone := 'Europe/Amsterdam';
        ELSIF NULLIF(TRIM(p_country), '') = 'ES' THEN
            v_timezone := 'Europe/Madrid';
        ELSIF NULLIF(TRIM(p_country), '') = 'IT' THEN
            v_timezone := 'Europe/Rome';
        ELSIF NULLIF(TRIM(p_country), '') = 'BR' THEN
            v_timezone := 'America/Sao_Paulo';
        ELSIF NULLIF(TRIM(p_country), '') = 'MX' THEN
            v_timezone := 'America/Mexico_City';
        ELSIF NULLIF(TRIM(p_country), '') = 'CN' THEN
            v_timezone := 'Asia/Shanghai';
        ELSIF NULLIF(TRIM(p_country), '') = 'HK' THEN
            v_timezone := 'Asia/Hong_Kong';
        ELSIF NULLIF(TRIM(p_country), '') = 'SE' THEN
            v_timezone := 'Europe/Stockholm';
        ELSIF NULLIF(TRIM(p_country), '') = 'NO' THEN
            v_timezone := 'Europe/Oslo';
        ELSIF NULLIF(TRIM(p_country), '') = 'DK' THEN
            v_timezone := 'Europe/Copenhagen';
        ELSIF NULLIF(TRIM(p_country), '') = 'CH' THEN
            v_timezone := 'Europe/Zurich';
        ELSIF NULLIF(TRIM(p_country), '') = 'SA' THEN
            v_timezone := 'Asia/Riyadh';
        END IF;
    END IF;

    -- Country-based defaults (applied only when the caller doesn't override).
    IF COALESCE(NULLIF(TRIM(p_base_currency), ''), NULLIF(TRIM(p_country), '')) IS NOT NULL THEN
        IF NULLIF(TRIM(p_country), '') = 'US' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'USD');
        ELSIF NULLIF(TRIM(p_country), '') = 'IN' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'INR');
        ELSIF NULLIF(TRIM(p_country), '') = 'GB' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'GBP');
        ELSIF NULLIF(TRIM(p_country), '') = 'AE' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'AED');
        ELSIF NULLIF(TRIM(p_country), '') = 'SG' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'SGD');
        ELSIF NULLIF(TRIM(p_country), '') = 'AU' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'AUD');
        ELSIF NULLIF(TRIM(p_country), '') = 'NZ' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'NZD');
        ELSIF NULLIF(TRIM(p_country), '') = 'CA' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'CAD');
        ELSIF NULLIF(TRIM(p_country), '') = 'JP' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'JPY');
        ELSIF NULLIF(TRIM(p_country), '') = 'DE' OR NULLIF(TRIM(p_country), '') = 'FR'
           OR NULLIF(TRIM(p_country), '') = 'NL' OR NULLIF(TRIM(p_country), '') = 'ES'
           OR NULLIF(TRIM(p_country), '') = 'IT' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'EUR');
        ELSIF NULLIF(TRIM(p_country), '') = 'BR' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'BRL');
        ELSIF NULLIF(TRIM(p_country), '') = 'MX' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'MXN');
        ELSIF NULLIF(TRIM(p_country), '') = 'CN' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'CNY');
        ELSIF NULLIF(TRIM(p_country), '') = 'HK' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'HKD');
        ELSIF NULLIF(TRIM(p_country), '') = 'SE' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'SEK');
        ELSIF NULLIF(TRIM(p_country), '') = 'NO' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'NOK');
        ELSIF NULLIF(TRIM(p_country), '') = 'DK' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'DKK');
        ELSIF NULLIF(TRIM(p_country), '') = 'CH' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'CHF');
        ELSIF NULLIF(TRIM(p_country), '') = 'SA' THEN
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'SAR');
        ELSE
            v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'USD');
        END IF;
    ELSE
        v_currency := COALESCE(NULLIF(TRIM(p_base_currency), ''), 'USD');
    END IF;

    -- Fiscal-year default derived from country (overridable).
    v_fiscal := NULLIF(TRIM(p_fiscal_year_start), '');
    IF v_fiscal IS NULL THEN
        IF NULLIF(TRIM(p_country), '') = 'IN' OR NULLIF(TRIM(p_country), '') = 'JP'
           OR NULLIF(TRIM(p_country), '') = 'NZ' OR NULLIF(TRIM(p_country), '') = 'HK' THEN
            v_fiscal := 'April 1';
        ELSIF NULLIF(TRIM(p_country), '') = 'GB' THEN
            v_fiscal := 'April 6';
        ELSIF NULLIF(TRIM(p_country), '') = 'AU' THEN
            v_fiscal := 'July 1';
        ELSE
            v_fiscal := 'January 1';
        END IF;
    END IF;

    -- Idempotent: return existing workspace if the user already has one
    SELECT * INTO v_ws
    FROM public.workspaces
    WHERE owner_id = v_uid
    LIMIT 1;

    IF v_ws.id IS NOT NULL THEN
        UPDATE public.profiles SET workspace_id = v_ws.id WHERE id = v_uid;
        RETURN v_ws;
    END IF;

    INSERT INTO public.workspaces (owner_id, name, industry, base_currency, timezone, country, fiscal_year_start)
    VALUES (v_uid, COALESCE(NULLIF(TRIM(p_name), ''), 'My Workspace'), NULLIF(TRIM(p_industry), ''), v_currency, v_timezone, NULLIF(TRIM(p_country), ''), v_fiscal)
    RETURNING * INTO v_ws;

    UPDATE public.profiles SET workspace_id = v_ws.id WHERE id = v_uid;

    RETURN v_ws;
END;
$$;
