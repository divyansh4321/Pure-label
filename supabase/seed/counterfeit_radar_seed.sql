-- Counterfeit & Safety Radar — SEED DATA (samples / test fixtures only)
-- Run AFTER supabase/migrations/counterfeit_radar.sql.
-- Every FSSAI row below is a [SAMPLE] record with is_verified = false.
-- They are plausible-format examples for development and UI testing —
-- they are NOT verified real licence records. Verify live on FoSCoS:
-- https://foscos.fssai.gov.in/
-- Every recall row is a FICTIONAL test record, not a real recall notice.

INSERT INTO public.fssai_registry (fssai_number, company_name, state_code, product_category, is_verified) VALUES
  ('12416000100001', '[SAMPLE] Amul / Gujarat Co-operative Milk Marketing Federation', '24', 'Dairy products', false),
  ('12918000100002', '[SAMPLE] Britannia Industries', '29', 'Bakery & biscuits', false),
  ('12722000100003', '[SAMPLE] Tata Consumer Products', '27', 'Tea, staples & packaged foods', false),
  ('11921000100004', '[SAMPLE] ITC Foods', '19', 'Packaged foods & snacks', false),
  ('12717000100005', '[SAMPLE] Parle Products', '27', 'Bakery & biscuits', false),
  ('10720000100006', '[SAMPLE] Haldiram Snacks', '07', 'Savouries & sweets', false),
  ('20715000100007', '[SAMPLE] Mother Dairy Fruit & Vegetable', '07', 'Dairy products', false),
  ('10922000100008', '[SAMPLE] Dabur India', '09', 'Ayurvedic & health foods', false),
  ('10314000100009', '[SAMPLE] Nestle India', '03', 'Dairy, nutrition & beverages', false),
  ('10518000100010', '[SAMPLE] Patanjali Foods', '05', 'Staples & Ayurvedic foods', false),
  ('22711000100011', '[SAMPLE] Marico', '27', 'Edible oils & personal care foods', false),
  ('12710000100012', '[SAMPLE] Hindustan Unilever (Foods)', '27', 'Packaged foods & beverages', false),
  ('10816000100013', '[SAMPLE] Bikaji Foods International', '08', 'Savouries & snacks', false),
  ('10713000100014', '[SAMPLE] MDH Spices', '07', 'Spices & masalas', false),
  ('13321000100015', '[SAMPLE] Aavin / Tamil Nadu Co-operative Milk Producers Federation', '33', 'Dairy products', false)
ON CONFLICT (fssai_number) DO NOTHING;

-- 5 FICTIONAL recall test records — for testing the recall checker only.
INSERT INTO public.recalled_batches (brand_name, product_name, batch_number, recall_reason, source_authority, notice_date, source_url) VALUES
  ('[TEST] PureLabel Fixtures', '[TEST] Instant Noodles 70g', 'TEST-BATCH-001',
   'FICTIONAL test record: simulated excess lead finding for recall-checker testing.',
   'FSSAI (test fixture)', DATE '2026-01-15', 'https://foscos.fssai.gov.in/'),
  ('[TEST] PureLabel Fixtures', '[TEST] Tomato Ketchup 500g', 'TEST-BATCH-002',
   'FICTIONAL test record: simulated undeclared allergen (mustard) for recall-checker testing.',
   'FSSAI (test fixture)', DATE '2026-02-10', 'https://foscos.fssai.gov.in/'),
  ('[TEST] PureLabel Fixtures', '[TEST] Ground Turmeric 100g', 'TEST-BATCH-003',
   'FICTIONAL test record: simulated lead chromate adulteration for recall-checker testing.',
   'FSSAI (test fixture)', DATE '2026-03-05', 'https://foscos.fssai.gov.in/'),
  ('[TEST] PureLabel Fixtures', '[TEST] Energy Drink 250ml', 'TEST-BATCH-004',
   'FICTIONAL test record: simulated excess caffeine for recall-checker testing.',
   'FSSAI (test fixture)', DATE '2026-04-20', 'https://foscos.fssai.gov.in/'),
  ('[TEST] PureLabel Fixtures', '[TEST] Milk Chocolate Bar 40g', 'TEST-BATCH-005',
   'FICTIONAL test record: simulated plastic contamination for recall-checker testing.',
   'FSSAI (test fixture)', DATE '2026-05-11', 'https://foscos.fssai.gov.in/');
