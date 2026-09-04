-- ==============================================================================
-- Studios Workspace - Add Organization Settings Table
-- ==============================================================================

-- 1. Create organization_settings table (singleton - one row per workspace)
CREATE TABLE IF NOT EXISTS public.organization_settings (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    workspace_name TEXT NOT NULL DEFAULT 'Studios Workspace',
    base_currency TEXT NOT NULL DEFAULT 'USD',
    fiscal_year_start TEXT NOT NULL DEFAULT 'January 1',
    timezone TEXT NOT NULL DEFAULT 'UTC',
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT TIMEZONE('utc', NOW()) NOT NULL
);

-- 2. Enable RLS
ALTER TABLE public.organization_settings ENABLE ROW LEVEL SECURITY;

-- 3. Create policies
DO $$ BEGIN
    DROP POLICY IF EXISTS "Allow authenticated read on organization_settings" ON public.organization_settings;
    CREATE POLICY "Allow authenticated read on organization_settings" ON public.organization_settings FOR SELECT TO authenticated USING (true);
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Allow authenticated insert on organization_settings" ON public.organization_settings;
    CREATE POLICY "Allow authenticated insert on organization_settings" ON public.organization_settings FOR INSERT TO authenticated WITH CHECK (true);
EXCEPTION WHEN others THEN null; END $$;

DO $$ BEGIN
    DROP POLICY IF EXISTS "Allow authenticated update on organization_settings" ON public.organization_settings;
    CREATE POLICY "Allow authenticated update on organization_settings" ON public.organization_settings FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
EXCEPTION WHEN others THEN null; END $$;

-- 4. Also allow anon read access (for demo mode)
DO $$ BEGIN
    DROP POLICY IF EXISTS "Allow anon read organization_settings" ON public.organization_settings;
    CREATE POLICY "Allow anon read organization_settings" ON public.organization_settings FOR SELECT TO anon USING (true);
EXCEPTION WHEN others THEN null; END $$;

-- 5. Seed default row if none exists
INSERT INTO public.organization_settings (workspace_name, base_currency, fiscal_year_start, timezone)
SELECT 'Studios Workspace', 'USD', 'January 1', 'UTC'
WHERE NOT EXISTS (SELECT 1 FROM public.organization_settings);
