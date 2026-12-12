-- 20261212110100_bayer_momiji_alion_plus_unit_update.sql
-- OPTIONAL. Two Bayer products outside the 14 in the owner's list, corrected by the same unit rule of 2026-12-12.
--   Momiji (pyroxasulfone 85% WG, a solid): CIB&RC prints its dose as "150 ml". It is set to 150 g, and 150 g x 85% = 127.5 g,
--     exactly the printed a.i. The unit was its only reason for being held, so this file also activates it.
--   Alion Plus (indaziflam + glyphosate SC): its dose is set to ml (2500 ml x 2% w/v = 50 g indaziflam and x 40% w/v = 1000 g glyphosate,
--     as printed). It STAYS 'pending_approval': it carries glyphosate, held for the regulatory restriction, not for the unit.
-- Each UPDATE touches one product and only while it is still 'pending_approval'. Nothing is deleted. Safe to run twice.

-- BAYER-MOMIJI: changes dosage_instructions, dose_unit, metadata activation, label_claims, manufacturer_dose_conflicts
UPDATE public.master_products
SET
    dosage_instructions = 'Registered uses (CIB&RC Major Uses upto 31.03.2026, for the crops named on Bayer''s product page):
Wheat - Phalaris minor: 150 g of product per ha; dilution water (L per ha, as printed): 500; active ingredient (g per ha, as printed): 127.5 g; waiting period (days): 131 [g of product per ha. CIB&RC prints the dose of this granule (WG) as "150 ml"; unit set by the owner''s rule of 2026-12-12 (liquid formulation: ml or litre; solid: g or kg); check: 150 g x 85% = 127.5 g of pyroxasulfone, exactly the printed 127.5 g]
Maize - Echinochloa crusgalli, Eleusine indica, Phyllanthus niruri: 150 g of product per ha; dilution water (L per ha, as printed): 500; active ingredient (g per ha, as printed): 127.5 g; waiting period (days): 103 [g of product per ha. CIB&RC prints the dose of this granule (WG) as "150 ml"; unit set by the owner''s rule of 2026-12-12 (liquid formulation: ml or litre; solid: g or kg); check: 150 g x 85% = 127.5 g of pyroxasulfone, exactly the printed 127.5 g]
Soybean - Echinochloa colona, Celosia argentia, Trianthema portulacastrum, Amaranthus viridis, Digera arvensis: 150 g of product per ha; dilution water (L per ha, as printed): 500; active ingredient (g per ha, as printed): 127.5 g; waiting period (days): 94 [g of product per ha. CIB&RC prints the dose of this granule (WG) as "150 ml"; unit set by the owner''s rule of 2026-12-12 (liquid formulation: ml or litre; solid: g or kg); check: 150 g x 85% = 127.5 g of pyroxasulfone, exactly the printed 127.5 g]',
    dose_unit = 'g/ha',
    metadata = COALESCE(metadata, '{}'::jsonb) || '{"label_claims": [{"crop": "Wheat", "note": "g of product per ha. CIB&RC prints the dose of this granule (WG) as \"150 ml\"; unit set by the owner''s rule of 2026-12-12 (liquid formulation: ml or litre; solid: g or kg); check: 150 g x 85% = 127.5 g of pyroxasulfone, exactly the printed 127.5 g", "pests": "Phalaris minor", "source": "BAYER_MOMIJI_PRODUCT_PAGE", "dose_unit": "g", "crop_value": "wheat", "dose_ai_per_ha": "127.5 g", "water_l_per_ha": "500", "cibrc_cross_check": "CIBRC_MAJOR_USES_HERBICIDES_2026_03_31", "waiting_period_days": "131", "dose_formulation_per_ha": "150"}, {"crop": "Maize", "note": "g of product per ha. CIB&RC prints the dose of this granule (WG) as \"150 ml\"; unit set by the owner''s rule of 2026-12-12 (liquid formulation: ml or litre; solid: g or kg); check: 150 g x 85% = 127.5 g of pyroxasulfone, exactly the printed 127.5 g", "pests": "Echinochloa crusgalli, Eleusine indica, Phyllanthus niruri", "source": "BAYER_MOMIJI_PRODUCT_PAGE", "dose_unit": "g", "crop_value": "maize", "dose_ai_per_ha": "127.5 g", "water_l_per_ha": "500", "cibrc_cross_check": "CIBRC_MAJOR_USES_HERBICIDES_2026_03_31", "waiting_period_days": "103", "dose_formulation_per_ha": "150"}, {"crop": "Soybean", "note": "g of product per ha. CIB&RC prints the dose of this granule (WG) as \"150 ml\"; unit set by the owner''s rule of 2026-12-12 (liquid formulation: ml or litre; solid: g or kg); check: 150 g x 85% = 127.5 g of pyroxasulfone, exactly the printed 127.5 g", "pests": "Echinochloa colona, Celosia argentia, Trianthema portulacastrum, Amaranthus viridis, Digera arvensis", "source": "BAYER_MOMIJI_PRODUCT_PAGE", "dose_unit": "g", "crop_value": "soybean", "dose_ai_per_ha": "127.5 g", "water_l_per_ha": "500", "cibrc_cross_check": "CIBRC_MAJOR_USES_HERBICIDES_2026_03_31", "waiting_period_days": "94", "dose_formulation_per_ha": "150"}], "manufacturer_dose_conflicts": ["Unit: CIB&RC prints the formulation dose as 150 ml for this granule (WG); loaded as 150 g (solid; 150 g x 85% = the printed 127.5 g a.i.)."], "activation": {"activated_on": "2026-12-12", "basis": "crops from the Bayer product page; values verified against the CIB&RC Major Uses list; dose units set by the owner rule of 2026-12-12 (liquid formulation: ml or litre; solid: g or kg) and checked against the printed active ingredient"}}'::jsonb,
    status = 'active',
    ai_recommendable = true,
    updated_at = now()
WHERE upper(sku) = 'BAYER-MOMIJI'
  AND metadata->>'load_batch' = 'crop_protection_wave9_batch24_bayer_herbicides_2026_12_11'
  AND status = 'pending_approval';

-- BAYER-ALION-PLUS: changes dosage_instructions, metadata label_claims
UPDATE public.master_products
SET
    dosage_instructions = 'Registered uses (CIB&RC Major Uses upto 31.03.2026, for the crops named on Bayer''s product page):
Tea - Ageratum sp., Borreria sp., Eleusine indica: 2500 to 3500; dilution water (L per ha, as printed): 500 L; active ingredient (g per ha, as printed): 50+1000 to 70 + 1400; waiting period (days): 14 [ml of product per ha: CIB&RC prints 2500 to 3500 without a unit (the herbicide list''s heading allows gm, ml, kg or ltr); unit set by the owner''s rule of 2026-12-12 (liquid formulation: ml or litre; solid: g or kg); check: 2500 ml x 2% w/v = 50 g indaziflam and x 40% w/v = 1000 g glyphosate, as printed]
Grape - Parthenium hysterophorus, Cyperus rotundus, Cynodon dactylon, Euphorbia sp., Amaranthus sp.: 1875 to 2125; dilution water (L per ha, as printed): 500; active ingredient (g per ha, as printed): 37.5+750 to 42.5+850; waiting period (days): 108 [ml of product per ha: CIB&RC prints 1875 to 2125 without a unit (the herbicide list''s heading allows gm, ml, kg or ltr); unit set by the owner''s rule of 2026-12-12 (liquid formulation: ml or litre; solid: g or kg); check: 1875 ml x 2% w/v = 37.5 g indaziflam and x 40% w/v = 750 g glyphosate, as printed]',
    metadata = COALESCE(metadata, '{}'::jsonb) || '{"label_claims": [{"crop": "Tea", "note": "ml of product per ha: CIB&RC prints 2500 to 3500 without a unit (the herbicide list''s heading allows gm, ml, kg or ltr); unit set by the owner''s rule of 2026-12-12 (liquid formulation: ml or litre; solid: g or kg); check: 2500 ml x 2% w/v = 50 g indaziflam and x 40% w/v = 1000 g glyphosate, as printed", "pests": "Ageratum sp., Borreria sp., Eleusine indica", "source": "BAYER_ALION_PLUS_PRODUCT_PAGE", "dose_unit": "ml", "crop_value": null, "dose_ai_per_ha": "50+1000 to 70 + 1400", "water_l_per_ha": "500 L", "cibrc_cross_check": "CIBRC_MAJOR_USES_HERBICIDES_2026_03_31", "waiting_period_days": "14", "dose_formulation_per_ha": "2500 to 3500"}, {"crop": "Grape", "note": "ml of product per ha: CIB&RC prints 1875 to 2125 without a unit (the herbicide list''s heading allows gm, ml, kg or ltr); unit set by the owner''s rule of 2026-12-12 (liquid formulation: ml or litre; solid: g or kg); check: 1875 ml x 2% w/v = 37.5 g indaziflam and x 40% w/v = 750 g glyphosate, as printed", "pests": "Parthenium hysterophorus, Cyperus rotundus, Cynodon dactylon, Euphorbia sp., Amaranthus sp.", "source": "BAYER_ALION_PLUS_PRODUCT_PAGE", "dose_unit": "ml", "crop_value": "grapes", "dose_ai_per_ha": "37.5+750 to 42.5+850", "water_l_per_ha": "500", "cibrc_cross_check": "CIBRC_MAJOR_USES_HERBICIDES_2026_03_31", "waiting_period_days": "108", "dose_formulation_per_ha": "1875 to 2125"}]}'::jsonb,
    updated_at = now()
WHERE upper(sku) = 'BAYER-ALION-PLUS'
  AND metadata->>'load_batch' = 'crop_protection_wave9_batch24_bayer_herbicides_2026_12_11'
  AND status = 'pending_approval';

-- Check (read-only)
SELECT sku, status, ai_recommendable, dose_unit
FROM public.master_products
WHERE upper(sku) IN ('BAYER-MOMIJI', 'BAYER-ALION-PLUS')
ORDER BY sku;

SELECT metadata->>'load_batch' AS batch, count(*) AS n, count(*) FILTER (WHERE status = 'active') AS active,
       md5(string_agg(sku||'|'||replace(dosage_instructions,chr(13),'')||'|'||suitable_crops::text||'|'||coalesce(registration_number,''), '#' ORDER BY sku)) AS checksum
FROM public.master_products WHERE metadata->>'load_batch' LIKE 'crop_protection_wave9_batch2_\_bayer%' GROUP BY 1 ORDER BY 1;
