-- ==============================================================================
-- Studios Workspace - Lead to Deal Idempotency & Invariant Constraint
-- Ensures database-level uniqueness so concurrent conversion requests cannot
-- create multiple deals for the same lead.
-- ==============================================================================

ALTER TABLE public.deals
    ADD COLUMN IF NOT EXISTS lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL;

-- Unique partial index ensuring at most one Deal per Lead at the PostgreSQL level
CREATE UNIQUE INDEX IF NOT EXISTS deals_lead_id_unique_idx
    ON public.deals (lead_id)
    WHERE lead_id IS NOT NULL;

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS deals_lead_id_idx
    ON public.deals (lead_id);
