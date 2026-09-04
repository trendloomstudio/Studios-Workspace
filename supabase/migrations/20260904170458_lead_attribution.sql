-- ==============================================================================
-- Studios Workspace - Lead Management & Attribution Flow
-- Separates lead provider, prospect, owner, and assignee as distinct roles.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Expand lead_source to cover the supported lead origins.
--    Each new lead can come from a distinct source including an external
--    person (freelancer/partner/etc.) that is stored as a Contact.
-- ------------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'social_media' AND enumtypid = 'lead_source'::regtype) THEN
        ALTER TYPE public.lead_source ADD VALUE IF NOT EXISTS 'social_media';
    END IF;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'freelancer' AND enumtypid = 'lead_source'::regtype) THEN
        ALTER TYPE public.lead_source ADD VALUE IF NOT EXISTS 'freelancer';
    END IF;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'existing_customer' AND enumtypid = 'lead_source'::regtype) THEN
        ALTER TYPE public.lead_source ADD VALUE IF NOT EXISTS 'existing_customer';
    END IF;
END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'partner' AND enumtypid = 'lead_source'::regtype) THEN
        ALTER TYPE public.lead_source ADD VALUE IF NOT EXISTS 'partner';
    END IF;
END;
$$;

-- ------------------------------------------------------------------------------
-- 2. Add attribution/relationship columns to leads.
--    - company_id:          the prospect's Workspace company
--    - prospect_contact_id: the Contact we are selling to
--    - provider_contact_id: the Contact (freelancer/partner/etc.) who gave us the lead
--    - owner_id:            the Workspace user responsible for handling the lead
--    Distinct roles are kept as separate columns and never merged.
-- ------------------------------------------------------------------------------
ALTER TABLE public.leads
    ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS prospect_contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS provider_contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Index the attribution FK columns for fast joins and lookups.
CREATE INDEX IF NOT EXISTS leads_company_id_idx          ON public.leads (company_id);
CREATE INDEX IF NOT EXISTS leads_prospect_contact_id_idx ON public.leads (prospect_contact_id);
CREATE INDEX IF NOT EXISTS leads_provider_contact_id_idx ON public.leads (provider_contact_id);
CREATE INDEX IF NOT EXISTS leads_owner_id_idx            ON public.leads (owner_id);

-- ------------------------------------------------------------------------------
-- 3. Tasks: support many tasks per lead, assigned to different Workspace users.
--    related_to_type/related_to_id and assigned_to already exist; index the
--    polymorphic lookup so lead -> tasks queries are efficient.
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS tasks_related_idx ON public.tasks (related_to_type, related_to_id);
