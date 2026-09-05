-- ==============================================================================
-- Studios Workspace - Allow workspace members visibility into profiles in same workspace
-- Enables team member selection for Lead Owner, Task Assignee, etc.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.current_workspace_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT workspace_id FROM public.profiles WHERE id = auth.uid()
$$;

DROP POLICY IF EXISTS "select own profile" ON public.profiles;
DROP POLICY IF EXISTS "select workspace profiles" ON public.profiles;

CREATE POLICY "select workspace profiles" ON public.profiles
    FOR SELECT TO authenticated
    USING (id = auth.uid() OR (workspace_id IS NOT NULL AND workspace_id = public.current_workspace_id()));
