-- 20261208220010_crop_protection_wave2_batch8_upl_insecticides_part2_activate.sql
-- Activates batch 8 (UPL insecticides, part 2: 17 products). Every value in these rows was taken from the
-- manufacturer's official page (crops, composition, packs) and the CIB&RC Major Uses list for insecticides
-- (registered doses, waiting periods, targets), and the live rows were checked against the tested rows by checksum.
-- Same pattern as 20261208210000: status 'active' and ai_recommendable true.
-- Restricted chemicals (cypermethrin in Ustaad and Viraat) stay protected in the farmer app: its product lookups and
-- the schedule engine check chemical_regulatory_status, and these rows keep their usage_restrictions text.
-- Only rows of this batch still in 'pending_approval' are changed. Nothing is deleted. Safe to run twice.
UPDATE public.master_products
SET status = 'active',
    ai_recommendable = true,
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
      'activation', jsonb_build_object(
        'activated_on', '2026-12-08',
        'basis', 'values verified against the manufacturer official page and CIB&RC Major Uses lists')),
    updated_at = now()
WHERE status = 'pending_approval'
  AND metadata->>'load_batch' = 'crop_protection_wave2_batch8_upl_insecticides_part2_2026_12_08';

-- Check (read-only)
SELECT status, ai_recommendable, count(*)
FROM public.master_products
WHERE metadata->>'load_batch' = 'crop_protection_wave2_batch8_upl_insecticides_part2_2026_12_08'
GROUP BY 1, 2;
