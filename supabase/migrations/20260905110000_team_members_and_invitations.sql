-- ==============================================================================
-- Studios Workspace - Team Members, Seats & Atomic Invitation Acceptance
-- ==============================================================================

-- 1. Explicit Seat Capacity on Workspaces
ALTER TABLE public.workspaces
    ADD COLUMN IF NOT EXISTS max_seats INT NOT NULL DEFAULT 10;

-- 2. Profiles Status Column
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'inactive'));

CREATE INDEX IF NOT EXISTS profiles_status_idx ON public.profiles (status);

-- 3. Absolute Owner Protection Trigger
CREATE OR REPLACE FUNCTION public.protect_workspace_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.workspaces 
        WHERE id = OLD.workspace_id AND owner_id = OLD.id
    ) THEN
        IF NEW.role IS DISTINCT FROM 'admin' THEN
            RAISE EXCEPTION 'Workspace owner role cannot be changed from admin';
        END IF;
        IF NEW.status IS DISTINCT FROM 'active' THEN
            RAISE EXCEPTION 'Workspace owner cannot be suspended or deactivated';
        END IF;
        IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id THEN
            RAISE EXCEPTION 'Workspace owner cannot be detached from their workspace';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_workspace_owner ON public.profiles;
CREATE TRIGGER trg_protect_workspace_owner
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_workspace_owner();

-- 4. Workspace Invitations Table
CREATE TABLE IF NOT EXISTS public.workspace_invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role user_role NOT NULL DEFAULT 'sales_rep',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
    invited_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    token_hash TEXT UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL,
    expires_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW() + INTERVAL '7 days') NOT NULL
);

-- Index for fast lookup by workspace & token
CREATE INDEX IF NOT EXISTS workspace_invitations_workspace_id_idx ON public.workspace_invitations (workspace_id);
CREATE INDEX IF NOT EXISTS workspace_invitations_token_hash_idx ON public.workspace_invitations (token_hash);

-- Allow only one pending invitation per email per workspace
CREATE UNIQUE INDEX IF NOT EXISTS workspace_invitations_active_email_idx
    ON public.workspace_invitations (workspace_id, lower(email))
    WHERE status = 'pending';

-- 5. Row-Level Security on workspace_invitations
ALTER TABLE public.workspace_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant access workspace_invitations" ON public.workspace_invitations;
CREATE POLICY "tenant access workspace_invitations" ON public.workspace_invitations
    FOR ALL TO authenticated
    USING (workspace_id = public.current_workspace_id())
    WITH CHECK (workspace_id = public.current_workspace_id());

-- 6. Atomic Invitation Acceptance Function
CREATE OR REPLACE FUNCTION public.accept_workspace_invitation(p_token_hash TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_user_email TEXT;
    v_inv RECORD;
    v_existing_profile RECORD;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required to accept invitation';
    END IF;

    -- Fetch caller's email
    SELECT email, workspace_id, status INTO v_existing_profile 
    FROM public.profiles 
    WHERE id = v_uid;

    IF v_existing_profile.email IS NULL THEN
        RAISE EXCEPTION 'Caller profile not found';
    END IF;

    v_user_email := lower(trim(v_existing_profile.email));

    -- Lock the invitation row for update to prevent concurrent race conditions
    SELECT * INTO v_inv
    FROM public.workspace_invitations
    WHERE token_hash = p_token_hash
    FOR UPDATE;

    IF v_inv.id IS NULL THEN
        RAISE EXCEPTION 'Invitation not found';
    END IF;

    IF v_inv.status <> 'pending' THEN
        RAISE EXCEPTION 'Invitation is no longer pending (status: %)', v_inv.status;
    END IF;

    IF v_inv.expires_at <= NOW() THEN
        UPDATE public.workspace_invitations SET status = 'expired' WHERE id = v_inv.id;
        RAISE EXCEPTION 'Invitation has expired';
    END IF;

    -- Verify authenticated user email matches invitation email
    IF lower(trim(v_inv.email)) <> v_user_email THEN
        RAISE EXCEPTION 'Invitation was issued for % but authenticated as %', v_inv.email, v_user_email;
    END IF;

    -- Prevent moving an already-established user from another workspace
    IF v_existing_profile.workspace_id IS NOT NULL AND v_existing_profile.workspace_id <> v_inv.workspace_id THEN
        RAISE EXCEPTION 'User already belongs to an established workspace';
    END IF;

    -- Atomically assign user to workspace and role
    UPDATE public.profiles
    SET 
        workspace_id = v_inv.workspace_id,
        role = v_inv.role,
        status = 'active',
        updated_at = NOW()
    WHERE id = v_uid;

    -- Atomically mark invitation accepted
    UPDATE public.workspace_invitations
    SET 
        status = 'accepted'
    WHERE id = v_inv.id;

    RETURN jsonb_build_object(
        'success', true,
        'workspace_id', v_inv.workspace_id,
        'role', v_inv.role,
        'invitation_id', v_inv.id
    );
END;
$$;
