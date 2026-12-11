-- 20261211010100_nutrition_wave6_batch14_coromandel_speciality_activate.sql
-- Activates 42 of the 45 products of nutrition_wave6_batch14_coromandel_speciality_2026_12_11: those whose grade was verified against FCO 1985 Schedule I or the
-- general specification of 100% water soluble mixture of fertilisers. Held and left in 'pending_approval': COROMANDEL-ACUMIST-ZINC, COROMANDEL-GROMOR-F4, COROMANDEL-GROMOR-SAMTUL.
-- Same pattern as earlier activation files: status 'active', ai_recommendable true. Only rows still in 'pending_approval' are changed.
-- Nothing is deleted. Safe to run twice.
UPDATE public.master_products
SET status = 'active',
    ai_recommendable = true,
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
      'activation', jsonb_build_object(
        'activated_on', '2026-12-11',
        'basis', 'grade verified against FCO 1985 Schedule I or the 100% water soluble mixture general specification; composition, crops and doses from the manufacturer')),
    updated_at = now()
WHERE status = 'pending_approval'
  AND metadata->>'load_batch' = 'nutrition_wave6_batch14_coromandel_speciality_2026_12_11'
  AND upper(sku) IN ('COROMANDEL-GROMOR-SULPHAMAX', 'COROMANDEL-BOSMAX', 'COROMANDEL-GROMOR-SULPHOZINC', 'COROMANDEL-GROMOR-SULPHUR', 'COROMANDEL-GROMOR-NAINISOL', 'COROMANDEL-GROMOR-MAGNESIUM-SULPHATE', 'COROMANDEL-ACUMIST-CALCIUM', 'COROMANDEL-FOLIBOR', 'COROMANDEL-GROMOR-SOILBOR', 'COROMANDEL-NOVOZIN', 'COROMANDEL-CARAT', 'COROMANDEL-ACUMIST-BORON', 'COROMANDEL-INSTA', 'COROMANDEL-SPONTA', 'COROMANDEL-SUPERIA', 'COROMANDEL-ACUSPRAY-CEREAL', 'COROMANDEL-ACUSPRAY-COTTON', 'COROMANDEL-ACUSPRAY-PULSES', 'COROMANDEL-ACUSPRAY-POTATO', 'COROMANDEL-ACUSPRAY-SUGARCANE', 'COROMANDEL-ACUSPRAY-CHILLI', 'COROMANDEL-GROMOR-SPRAY-19-19-19', 'COROMANDEL-GROMOR-SPRAY-13-0-45', 'COROMANDEL-GROMOR-SPRAY-0-0-50', 'COROMANDEL-GROMOR-SPRAY-12-61-0', 'COROMANDEL-GROMOR-SPRAY-0-52-34', 'COROMANDEL-GROMOR-SPRAY-CN', 'COROMANDEL-GROMOR-POWER-28-28-0', 'COROMANDEL-GROMOR-POWER-19-19-19', 'COROMANDEL-GROMOR-POWER-13-0-45', 'COROMANDEL-GROMOR-POWER-0-0-50', 'COROMANDEL-GROMOR-POWER-12-61-0', 'COROMANDEL-GROMOR-POWER-0-52-34', 'COROMANDEL-GROMOR-POWER-CN', 'COROMANDEL-GROMOR-POWER-CNB', 'COROMANDEL-GROMOR-POWER-13-40-13', 'COROMANDEL-GROMOR-POWER-16-8-24', 'COROMANDEL-FITSOL-GRAPES', 'COROMANDEL-FITSOL-SOLANACEAE', 'COROMANDEL-FITSOL-BANANA', 'COROMANDEL-FITSOL-POMEGRANATE', 'COROMANDEL-FITSOL-SUGARCANE');

-- Check (read-only)
SELECT status, ai_recommendable, count(*) FROM public.master_products
WHERE metadata->>'load_batch' = 'nutrition_wave6_batch14_coromandel_speciality_2026_12_11' GROUP BY 1, 2;
