-- Counterfeit & Safety Radar — schema
-- Adds FSSAI licence registry, recalled batches and golden-master packaging
-- references used by the RadarCard in ProductReport.tsx.
-- Safe to run once on a fresh project; seed data lives separately in
-- supabase/seed/counterfeit_radar_seed.sql (all seed rows are samples).

-- ---------------------------------------------------------------------------
-- fssai_registry: FSSAI licence numbers seen / submitted for products.
-- Rows submitted anonymously are always unverified (is_verified = false);
-- verification is a service_role / admin action only.
-- ---------------------------------------------------------------------------
CREATE TABLE public.fssai_registry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fssai_number VARCHAR(14) NOT NULL UNIQUE,
  company_name TEXT NOT NULL DEFAULT '',
  state_code VARCHAR(2) NOT NULL DEFAULT '',
  product_category TEXT NOT NULL DEFAULT '',
  is_verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX fssai_registry_number_idx ON public.fssai_registry (fssai_number);
CREATE INDEX fssai_registry_state_idx ON public.fssai_registry (state_code);

GRANT SELECT ON public.fssai_registry TO anon, authenticated;
GRANT INSERT ON public.fssai_registry TO anon, authenticated;
GRANT ALL ON public.fssai_registry TO service_role;
ALTER TABLE public.fssai_registry ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read FSSAI registry"
  ON public.fssai_registry FOR SELECT TO public USING (true);

-- Anonymous submissions are allowed, but can never self-verify.
CREATE POLICY "Anonymous can submit unverified FSSAI records"
  ON public.fssai_registry FOR INSERT TO anon, authenticated
  WITH CHECK (is_verified = false);

-- ---------------------------------------------------------------------------
-- recalled_batches: official recall notices (FSSAI / state FDA / openFDA).
-- ---------------------------------------------------------------------------
CREATE TABLE public.recalled_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_name TEXT NOT NULL DEFAULT '',
  product_name TEXT NOT NULL DEFAULT '',
  batch_number TEXT NOT NULL DEFAULT '',
  recall_reason TEXT NOT NULL DEFAULT '',
  source_authority TEXT NOT NULL DEFAULT 'FSSAI',
  notice_date DATE,
  source_url TEXT
);

CREATE INDEX recalled_batches_brand_idx ON public.recalled_batches (lower(brand_name));
CREATE INDEX recalled_batches_batch_idx ON public.recalled_batches (lower(batch_number));

GRANT SELECT ON public.recalled_batches TO anon, authenticated;
GRANT ALL ON public.recalled_batches TO service_role;
ALTER TABLE public.recalled_batches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read recalled batches"
  ON public.recalled_batches FOR SELECT TO public USING (true);

-- ---------------------------------------------------------------------------
-- golden_masters: the brand's official reference for a barcode — what a
-- genuine pack should weigh / be called, for counterfeit comparison.
-- ---------------------------------------------------------------------------
CREATE TABLE public.golden_masters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  barcode TEXT NOT NULL UNIQUE,
  brand_name TEXT NOT NULL DEFAULT '',
  product_name TEXT NOT NULL DEFAULT '',
  official_weight TEXT NOT NULL DEFAULT '',
  reference_image_url TEXT
);

CREATE INDEX golden_masters_barcode_idx ON public.golden_masters (barcode);

GRANT SELECT ON public.golden_masters TO anon, authenticated;
GRANT ALL ON public.golden_masters TO service_role;
ALTER TABLE public.golden_masters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read golden masters"
  ON public.golden_masters FOR SELECT TO public USING (true);
