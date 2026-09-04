-- ==============================================================================
-- Studios Workspace - Enforce one workspace per user + atomic creation
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Enforce a single workspace per owner at the database level.
-- A user can never own more than one workspace, even if the API is bypassed.
-- ------------------------------------------------------------------------------
DELETE FROM public.workspaces a
USING public.workspaces b
WHERE a.id <> b.id AND a.owner_id = b.owner_id AND a.created_at > b.created_at;

CREATE UNIQUE INDEX IF NOT EXISTS workspaces_owner_id_unique ON public.workspaces (owner_id);

-- ------------------------------------------------------------------------------
-- 2. Atomic workspace creation for the invoking user.
-- SECURITY INVOKER so RLS (the caller's own policies) governs each statement.
-- Creates the workspace and links the profile's workspace_id in one transaction,
-- so a failure never leaves the profile in a half-configured state. Idempotent:
-- if the user already has a workspace it returns it instead of creating a new one.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_workspace(
    p_name TEXT,
    p_industry TEXT DEFAULT NULL,
    p_base_currency TEXT DEFAULT 'USD',
    p_timezone TEXT DEFAULT 'UTC'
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
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Idempotent: return existing workspace if the user already has one
    SELECT * INTO v_ws
    FROM public.workspaces
    WHERE owner_id = v_uid
    LIMIT 1;

    IF v_ws.id IS NOT NULL THEN
        -- Make sure profile is linked even if a previous create was interrupted
        UPDATE public.profiles SET workspace_id = v_ws.id WHERE id = v_uid;
        RETURN v_ws;
    END IF;

    INSERT INTO public.workspaces (owner_id, name, industry, base_currency, timezone)
    VALUES (v_uid, COALESCE(NULLIF(TRIM(p_name), ''), 'My Workspace'), NULLIF(TRIM(p_industry), ''), COALESCE(NULLIF(p_base_currency, ''), 'USD'), COALESCE(NULLIF(p_timezone, ''), 'UTC'))
    RETURNING * INTO v_ws;

    UPDATE public.profiles SET workspace_id = v_ws.id WHERE id = v_uid;

    RETURN v_ws;
END;
$$;
