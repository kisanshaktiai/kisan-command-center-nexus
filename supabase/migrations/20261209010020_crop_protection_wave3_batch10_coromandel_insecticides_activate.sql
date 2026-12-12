-- 20261209010020_crop_protection_wave3_batch10_coromandel_insecticides_activate.sql
-- Activates the 37 products of batch 10 (Coromandel insecticides). Their values come from Coromandel's official product
-- catalogue and product pages (crops, composition, packs) and the CIB&RC Major Uses list upto 31.03.2026 (doses, targets,
-- dilution water, waiting period). Live rows were checked against the tested rows by checksum before this file was written.
-- Same pattern as 20261208210000 and 20261208230020: status 'active' and ai_recommendable true.
-- Optra FS (COROMANDEL-OPTRA-FS) is included: CIB&RC prints its doses without a unit, but Coromandel's catalogue heads the same
-- column "Doses (ml/kg of seeds)" with the same figures, so the seed basis is stated by the manufacturer.
-- The 8 products whose active ingredient is 'restricted' in chemical_regulatory_status keep their usage_restrictions text,
-- as in earlier batches. Parryfos and Sicario SC were never loaded (held), so they are not touched here.
-- Only rows still in 'pending_approval' are changed. Nothing is deleted. Safe to run twice.
UPDATE public.master_products
SET status = 'active',
    ai_recommendable = true,
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
      'activation', jsonb_build_object(
        'activated_on', '2026-12-09',
        'basis', 'values verified against the manufacturer official catalogue and product pages and the CIB&RC Major Uses list')),
    updated_at = now()
WHERE status = 'pending_approval'
  AND metadata->>'load_batch' = 'crop_protection_wave3_batch10_coromandel_insecticides_2026_12_09';

-- Check (read-only)
SELECT status, ai_recommendable, count(*)
FROM public.master_products
WHERE metadata->>'load_batch' = 'crop_protection_wave3_batch10_coromandel_insecticides_2026_12_09'
GROUP BY 1, 2;
