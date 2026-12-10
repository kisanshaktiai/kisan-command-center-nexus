-- 20261210120200_crop_protection_wave4_batch11_12_coromandel_fungicides_herbicides_activate.sql
-- Activates 19 of the 21 products of batch 11 (Coromandel fungicides, 10) and batch 12 (Coromandel herbicides, 9 of 11).
-- Their values come from Coromandel's official product catalogue (crops, composition, packs) and the CIB&RC Major Uses lists
-- (Fungicides / Herbicides) upto 31.03.2026 (doses, targets, dilution water, waiting period). Live rows were checked against the
-- tested rows by checksum before this file was written. Same pattern as 20261209010020: status 'active', ai_recommendable true.
-- Weedax (paraquat, 'restricted' in chemical_regulatory_status) keeps its usage_restrictions text, as restricted products did
-- in earlier batches.
-- NOT activated (stay 'pending_approval', AI off): Glycor and Killshot (glyphosate). The Restriction on use of Glyphosate Order,
-- 2022 allows only Pest Control Operators to use glyphosate, and its current status after the Delhi High Court's 2022 interim
-- stay was not confirmed; this is for the owner to decide.
-- Only rows still in 'pending_approval' are changed. Nothing is deleted. Safe to run twice.
UPDATE public.master_products
SET status = 'active',
    ai_recommendable = true,
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
      'activation', jsonb_build_object(
        'activated_on', '2026-12-10',
        'basis', 'values verified against the manufacturer official catalogue and the CIB&RC Major Uses lists')),
    updated_at = now()
WHERE status = 'pending_approval'
  AND metadata->>'load_batch' IN ('crop_protection_wave4_batch11_coromandel_fungicides_2026_12_10',
                                  'crop_protection_wave4_batch12_coromandel_herbicides_2026_12_10')
  AND sku NOT IN ('COROMANDEL-GLYCOR', 'COROMANDEL-KILLSHOT');

-- Check (read-only)
SELECT metadata->>'load_batch' AS batch, status, ai_recommendable, count(*)
FROM public.master_products
WHERE metadata->>'load_batch' LIKE 'crop_protection_wave4_batch1%_coromandel%'
GROUP BY 1, 2, 3 ORDER BY 1, 2;
