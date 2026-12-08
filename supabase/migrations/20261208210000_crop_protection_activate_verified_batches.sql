-- 20261208210000_crop_protection_activate_verified_batches.sql
-- Activates the crop-protection catalogue batches loaded on 2026-12-08 (Dhanuka, Syngenta, FMC, PI insecticides;
-- UPL insecticides, fungicides, herbicides). Every value in these rows was taken from the manufacturer's official page
-- (crops, composition, packs) and the CIB&RC Major Uses lists (registered doses, waiting periods, targets) and
-- cross-checked row by row before loading; held products were never loaded.
-- Follows the pattern of the 777 products already active: status 'active' and ai_recommendable true.
-- Restricted chemicals stay protected in the farmer app: its product lookups and the schedule engine check
-- chemical_regulatory_status, and these rows keep their usage_restrictions text.
-- Only rows of these batches still in 'pending_approval' are changed. Nothing is deleted. Safe to run twice.
UPDATE public.master_products
SET status = 'active',
    ai_recommendable = true,
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
      'activation', jsonb_build_object(
        'activated_on', '2026-12-08',
        'basis', 'values verified against the manufacturer official page and CIB&RC Major Uses lists')),
    updated_at = now()
WHERE status = 'pending_approval'
  AND metadata->>'load_batch' IN (
    'insecticide_wave1_batch1_dhanuka_2026_12_08',
    'insecticide_wave1_batch2_syngenta_2026_12_08',
    'insecticide_wave1_batch3_fmc_2026_12_08',
    'insecticide_wave1_batch4_pi_2026_12_08',
    'crop_protection_wave2_batch5_upl_insecticides_2026_12_08',
    'crop_protection_wave2_batch6_upl_fungicides_2026_12_08',
    'crop_protection_wave2_batch7_upl_herbicides_2026_12_08');

-- Check (read-only)
SELECT metadata->>'load_batch' AS batch, status, ai_recommendable, count(*)
FROM public.master_products
WHERE metadata->>'load_batch' LIKE '%2026_12_08'
GROUP BY 1, 2, 3 ORDER BY 1;
