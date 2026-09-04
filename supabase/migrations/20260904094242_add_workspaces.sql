-- ==============================================================================
-- Studios Workspace - Add Workspaces (multi-tenant data isolation)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Workspaces table (one workspace per owning user)
-- Holds both the workspace profile and its settings (currency, timezone, etc.)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workspaces (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    industry TEXT,
    base_currency TEXT NOT NULL DEFAULT 'USD',
    fiscal_year_start TEXT NOT NULL DEFAULT 'January 1',
    timezone TEXT NOT NULL DEFAULT 'UTC',
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- Owner lookup index
CREATE INDEX IF NOT EXISTS workspaces_owner_id_idx ON public.workspaces (owner_id);

-- ------------------------------------------------------------------------------
-- 2. Associate every tenant-owned record with its workspace
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL;

ALTER TABLE public.companies  ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE;
ALTER TABLE public.contacts   ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE;
ALTER TABLE public.leads      ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE;
ALTER TABLE public.deals      ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE;
ALTER TABLE public.tasks      ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE;
ALTER TABLE public.activities ADD COLUMN IF NOT EXISTS workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE;

-- Index FK columns for fast tenant-scoped lookups and cascades
CREATE INDEX IF NOT EXISTS companies_workspace_id_idx  ON public.companies  (workspace_id);
CREATE INDEX IF NOT EXISTS contacts_workspace_id_idx   ON public.contacts   (workspace_id);
CREATE INDEX IF NOT EXISTS leads_workspace_id_idx      ON public.leads      (workspace_id);
CREATE INDEX IF NOT EXISTS deals_workspace_id_idx      ON public.deals      (workspace_id);
CREATE INDEX IF NOT EXISTS tasks_workspace_id_idx      ON public.tasks      (workspace_id);
CREATE INDEX IF NOT EXISTS activities_workspace_id_idx ON public.activities (workspace_id);
CREATE INDEX IF NOT EXISTS profiles_workspace_id_idx   ON public.profiles   (workspace_id);

-- ------------------------------------------------------------------------------
-- 3. Helper: the workspace id of the currently authenticated user
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_workspace_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
    SELECT workspace_id FROM public.profiles WHERE id = auth.uid()
$$;

-- ------------------------------------------------------------------------------
-- 4. Enable RLS on workspaces and drop the legacy permissive policies
-- ------------------------------------------------------------------------------
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;

-- Drop the legacy open-access policies on all tenant tables
DROP POLICY IF EXISTS "Allow authenticated access to companies"  ON public.companies;
DROP POLICY IF EXISTS "Allow anon read companies"                ON public.companies;
DROP POLICY IF EXISTS "Allow authenticated access to contacts"   ON public.contacts;
DROP POLICY IF EXISTS "Allow anon read contacts"                 ON public.contacts;
DROP POLICY IF EXISTS "Allow authenticated access to leads"      ON public.leads;
DROP POLICY IF EXISTS "Allow anon read leads"                    ON public.leads;
DROP POLICY IF EXISTS "Allow authenticated access to deals"      ON public.deals;
DROP POLICY IF EXISTS "Allow anon read deals"                    ON public.deals;
DROP POLICY IF EXISTS "Allow authenticated access to tasks"      ON public.tasks;
DROP POLICY IF EXISTS "Allow anon read tasks"                    ON public.tasks;
DROP POLICY IF EXISTS "Allow authenticated access to activities" ON public.activities;
DROP POLICY IF EXISTS "Allow anon read activities"               ON public.activities;
DROP POLICY IF EXISTS "Allow authenticated read on profiles"     ON public.profiles;

-- Drop any organization_settings table/policies if it was ever created (not deployed to remote)
DROP TABLE IF EXISTS public.organization_settings;

-- ------------------------------------------------------------------------------
-- 5. Workspace-scoped RLS policies
-- ------------------------------------------------------------------------------
-- Workspaces: an owner manages their own workspace
CREATE POLICY "select own workspace" ON public.workspaces
    FOR SELECT TO authenticated
    USING (owner_id = auth.uid() OR id = public.current_workspace_id());

CREATE POLICY "insert own workspace" ON public.workspaces
    FOR INSERT TO authenticated
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "update own workspace" ON public.workspaces
    FOR UPDATE TO authenticated
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "delete own workspace" ON public.workspaces
    FOR DELETE TO authenticated
    USING (owner_id = auth.uid());

-- Profiles: a user manages their own profile
CREATE POLICY "select own profile" ON public.profiles
    FOR SELECT TO authenticated
    USING (id = auth.uid());

CREATE POLICY "update own profile" ON public.profiles
    FOR UPDATE TO authenticated
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- CRM tables: scope access to the user's workspace
CREATE POLICY "tenant access companies" ON public.companies
    FOR ALL TO authenticated
    USING (workspace_id = public.current_workspace_id())
    WITH CHECK (workspace_id = public.current_workspace_id());

CREATE POLICY "tenant access contacts" ON public.contacts
    FOR ALL TO authenticated
    USING (workspace_id = public.current_workspace_id())
    WITH CHECK (workspace_id = public.current_workspace_id());

CREATE POLICY "tenant access leads" ON public.leads
    FOR ALL TO authenticated
    USING (workspace_id = public.current_workspace_id())
    WITH CHECK (workspace_id = public.current_workspace_id());

CREATE POLICY "tenant access deals" ON public.deals
    FOR ALL TO authenticated
    USING (workspace_id = public.current_workspace_id())
    WITH CHECK (workspace_id = public.current_workspace_id());

CREATE POLICY "tenant access tasks" ON public.tasks
    FOR ALL TO authenticated
    USING (workspace_id = public.current_workspace_id())
    WITH CHECK (workspace_id = public.current_workspace_id());

CREATE POLICY "tenant access activities" ON public.activities
    FOR ALL TO authenticated
    USING (workspace_id = public.current_workspace_id())
    WITH CHECK (workspace_id = public.current_workspace_id());
