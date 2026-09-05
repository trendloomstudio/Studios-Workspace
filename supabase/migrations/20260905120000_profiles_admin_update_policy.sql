-- ==============================================================================
-- Studios Workspace - Workspace Admin Profiles Update Policy
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.is_workspace_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.workspaces w
        WHERE w.id = current_workspace_id()
          AND (
              w.owner_id = auth.uid()
              OR EXISTS (
                  SELECT 1 FROM public.profiles p
                  WHERE p.id = auth.uid()
                    AND p.workspace_id = w.id
                    AND p.role = 'admin'
              )
          )
    );
$$;

DROP POLICY IF EXISTS "admin update workspace profiles" ON public.profiles;
CREATE POLICY "admin update workspace profiles" ON public.profiles
    FOR UPDATE TO authenticated
    USING (
        workspace_id IS NOT NULL
        AND workspace_id = current_workspace_id()
        AND public.is_workspace_admin()
    )
    WITH CHECK (
        workspace_id IS NOT NULL
        AND workspace_id = current_workspace_id()
    );
