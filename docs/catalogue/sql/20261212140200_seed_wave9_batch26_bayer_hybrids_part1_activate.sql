-- 20261212140200_seed_wave9_batch26_bayer_hybrids_part1_activate.sql
-- Activates the varieties of batch seed_wave9_batch26_bayer_hybrids_part1_2026_12_12 that are still 'pending_approval' and are linked to a crop.
-- Their values are copied as printed on Bayer CropScience India's own seed product pages (see the load file).
-- Same pattern as the earlier activate files: status 'active' and ai_recommendable true.
-- Not activated (they stay 'pending_approval'):
--   SEED-BROCCOLI-CHEVALIER: crop 'Broccoli' has no row in the crops table
-- Only rows still in 'pending_approval' are changed. Nothing is deleted. Safe to run twice.
UPDATE public.master_products
SET status = 'active',
    ai_recommendable = true,
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
      'activation', jsonb_build_object(
        'activated_on', '2026-12-12',
        'basis', 'every value copied as printed on the Bayer CropScience India seed product page(s) of the variety; crop and states matched to the crops and states tables')),
    updated_at = now()
WHERE status = 'pending_approval'
  AND metadata->>'load_batch' = 'seed_wave9_batch26_bayer_hybrids_part1_2026_12_12'
  AND crop_id IS NOT NULL
  AND upper(sku) NOT IN ('SEED-BROCCOLI-CHEVALIER');

-- Check (read-only)
SELECT status, ai_recommendable, count(*)
FROM public.master_products
WHERE metadata->>'load_batch' = 'seed_wave9_batch26_bayer_hybrids_part1_2026_12_12'
GROUP BY 1, 2;
