-- 20261208230020_crop_protection_wave2_batch9_upl_seed_treatment_activate.sql
-- Activates 6 of the 7 products of batch 9 (UPL seed treatments). Their values come from the manufacturer's official page
-- (crops, composition, packs) and the CIB&RC Major Uses lists (doses, targets, waiting period), and each dose is stated with its
-- seed basis either in CIB&RC itself or in UPL's own product leaflet. Live rows were checked against the tested rows by checksum.
-- Same pattern as 20261208210000: status 'active' and ai_recommendable true.
-- Start Up Reno (UPL-START-UP-RENO) is NOT activated: CIB&RC prints its doses without a unit or seed basis and UPL's leaflet heads
-- the same column "Dosage/HA", so the dose basis is not stated unambiguously by any source. It stays 'pending_approval'.
-- Only rows still in 'pending_approval' are changed. Nothing is deleted. Safe to run twice.
UPDATE public.master_products
SET status = 'active',
    ai_recommendable = true,
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
      'activation', jsonb_build_object(
        'activated_on', '2026-12-08',
        'basis', 'values verified against the manufacturer official page and leaflet and CIB&RC Major Uses lists')),
    updated_at = now()
WHERE status = 'pending_approval'
  AND metadata->>'load_batch' = 'crop_protection_wave2_batch9_upl_seed_treatment_2026_12_08'
  AND sku IN ('UPL-INIZIO', 'UPL-ELECTRON', 'UPL-START-UP-RAMPART', 'UPL-START-UP-SAAF-WS', 'UPL-ROYALFLO-40-FS', 'UPL-PROVAX-200FF');

-- Check (read-only)
SELECT sku, status, ai_recommendable
FROM public.master_products
WHERE metadata->>'load_batch' = 'crop_protection_wave2_batch9_upl_seed_treatment_2026_12_08'
ORDER BY sku;
