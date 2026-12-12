-- 20261211010400_coromandel_speciality_images_link.sql
-- Links the Coromandel speciality-nutrient pack photos (batch 14, 45 products) to their products. All photos come from the Feb 2025
-- SND & Organic booklet. Same pattern as 20261211000100: a product is linked only when its file is really in the bucket
-- (join on storage.objects, size read from the stored file) and it has no image yet. Nothing is deleted. Safe to run twice.
UPDATE public.master_products mp
SET images = jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid()::text,
      'url', 'https://qfklkkzxemsbeniyugiz.supabase.co/storage/v1/object/public/product-images/' || o.name,
      'storage_path', o.name,
      'file_name', regexp_replace(o.name, '^.*/', ''),
      'file_size', COALESCE((o.metadata->>'size')::bigint, 0),
      'width', v.width, 'height', v.height,
      'is_primary', true, 'display_order', 0, 'alt_text', v.alt_text)),
    metadata = mp.metadata || jsonb_build_object('image_status', 'pack photo linked in images[0]; file present in the product-images bucket'),
    updated_at = now()
FROM (VALUES
  ('COROMANDEL-GROMOR-SULPHAMAX', 'products/coromandel-international/coromandel-gromor-sulphamax.webp', 204, 320, 'Gromor Sulphamax pack'),
  ('COROMANDEL-BOSMAX', 'products/coromandel-international/coromandel-bosmax.webp', 216, 320, 'Bosmax pack'),
  ('COROMANDEL-GROMOR-SULPHOZINC', 'products/coromandel-international/coromandel-gromor-sulphozinc.webp', 178, 320, 'Gromor SulphoZinc pack'),
  ('COROMANDEL-GROMOR-SULPHUR', 'products/coromandel-international/coromandel-gromor-sulphur.webp', 209, 320, 'Gromor Sulphur pack'),
  ('COROMANDEL-GROMOR-NAINISOL', 'products/coromandel-international/coromandel-gromor-nainisol.webp', 227, 320, 'Gromor NainiSol pack'),
  ('COROMANDEL-GROMOR-MAGNESIUM-SULPHATE', 'products/coromandel-international/coromandel-gromor-magnesium-sulphate.webp', 294, 320, 'Gromor Magnesium Sulphate pack'),
  ('COROMANDEL-ACUMIST-CALCIUM', 'products/coromandel-international/coromandel-acumist-calcium.webp', 124, 320, 'AcuMist Calcium pack'),
  ('COROMANDEL-FOLIBOR', 'products/coromandel-international/coromandel-folibor.webp', 268, 320, 'Folibor pack'),
  ('COROMANDEL-GROMOR-SOILBOR', 'products/coromandel-international/coromandel-gromor-soilbor.webp', 283, 320, 'Gromor Soilbor pack'),
  ('COROMANDEL-NOVOZIN', 'products/coromandel-international/coromandel-novozin.webp', 244, 320, 'Novozin pack'),
  ('COROMANDEL-CARAT', 'products/coromandel-international/coromandel-carat.webp', 248, 320, 'Carat pack'),
  ('COROMANDEL-ACUMIST-ZINC', 'products/coromandel-international/coromandel-acumist-zinc.webp', 126, 320, 'AcuMist Zinc pack'),
  ('COROMANDEL-ACUMIST-BORON', 'products/coromandel-international/coromandel-acumist-boron.webp', 127, 320, 'AcuMist Boron pack'),
  ('COROMANDEL-GROMOR-F4', 'products/coromandel-international/coromandel-gromor-f4.webp', 270, 320, 'Gromor F4 pack'),
  ('COROMANDEL-GROMOR-SAMTUL', 'products/coromandel-international/coromandel-gromor-samtul.webp', 186, 320, 'Gromor Samtul pack'),
  ('COROMANDEL-INSTA', 'products/coromandel-international/coromandel-insta.webp', 223, 320, 'Gromor Insta pack'),
  ('COROMANDEL-SPONTA', 'products/coromandel-international/coromandel-sponta.webp', 237, 320, 'Gromor Sponta pack'),
  ('COROMANDEL-SUPERIA', 'products/coromandel-international/coromandel-superia.webp', 236, 320, 'Superia pack'),
  ('COROMANDEL-ACUSPRAY-CEREAL', 'products/coromandel-international/coromandel-acuspray-cereal.webp', 320, 295, 'Gromor AcuSpray Cereal SP pack'),
  ('COROMANDEL-ACUSPRAY-COTTON', 'products/coromandel-international/coromandel-acuspray-cotton.webp', 320, 295, 'Gromor AcuSpray Cotton SP pack'),
  ('COROMANDEL-ACUSPRAY-PULSES', 'products/coromandel-international/coromandel-acuspray-pulses.webp', 320, 295, 'Gromor AcuSpray Pulses SP pack'),
  ('COROMANDEL-ACUSPRAY-POTATO', 'products/coromandel-international/coromandel-acuspray-potato.webp', 320, 295, 'Gromor AcuSpray Potato SP pack'),
  ('COROMANDEL-ACUSPRAY-SUGARCANE', 'products/coromandel-international/coromandel-acuspray-sugarcane.webp', 320, 293, 'Gromor AcuSpray Sugarcane SP pack'),
  ('COROMANDEL-ACUSPRAY-CHILLI', 'products/coromandel-international/coromandel-acuspray-chilli.webp', 320, 295, 'Gromor AcuSpray Chilli SP pack'),
  ('COROMANDEL-GROMOR-SPRAY-19-19-19', 'products/coromandel-international/coromandel-gromor-spray-19-19-19.webp', 244, 320, 'Gromor Spray 19-19-19 pack'),
  ('COROMANDEL-GROMOR-SPRAY-13-0-45', 'products/coromandel-international/coromandel-gromor-spray-13-0-45.webp', 246, 320, 'Gromor Spray 13-0-45 pack'),
  ('COROMANDEL-GROMOR-SPRAY-0-0-50', 'products/coromandel-international/coromandel-gromor-spray-0-0-50.webp', 254, 320, 'Gromor Spray 0-0-50 pack'),
  ('COROMANDEL-GROMOR-SPRAY-12-61-0', 'products/coromandel-international/coromandel-gromor-spray-12-61-0.webp', 232, 320, 'Gromor Spray 12-61-0 pack'),
  ('COROMANDEL-GROMOR-SPRAY-0-52-34', 'products/coromandel-international/coromandel-gromor-spray-0-52-34.webp', 232, 320, 'Gromor Spray 0-52-34 pack'),
  ('COROMANDEL-GROMOR-SPRAY-CN', 'products/coromandel-international/coromandel-gromor-spray-cn.webp', 237, 320, 'Gromor Spray CN pack'),
  ('COROMANDEL-GROMOR-POWER-28-28-0', 'products/coromandel-international/coromandel-gromor-power-28-28-0.webp', 238, 320, 'Gromor Power 28-28-0 pack'),
  ('COROMANDEL-GROMOR-POWER-19-19-19', 'products/coromandel-international/coromandel-gromor-power-19-19-19.webp', 234, 320, 'Gromor Power 19-19-19 pack'),
  ('COROMANDEL-GROMOR-POWER-13-0-45', 'products/coromandel-international/coromandel-gromor-power-13-0-45.webp', 234, 320, 'Gromor Power 13-0-45 pack'),
  ('COROMANDEL-GROMOR-POWER-0-0-50', 'products/coromandel-international/coromandel-gromor-power-0-0-50.webp', 232, 320, 'Gromor Power 0-0-50 pack'),
  ('COROMANDEL-GROMOR-POWER-12-61-0', 'products/coromandel-international/coromandel-gromor-power-12-61-0.webp', 252, 320, 'Gromor Power 12-61-0 pack'),
  ('COROMANDEL-GROMOR-POWER-0-52-34', 'products/coromandel-international/coromandel-gromor-power-0-52-34.webp', 235, 320, 'Gromor Power 0-52-34 pack'),
  ('COROMANDEL-GROMOR-POWER-CN', 'products/coromandel-international/coromandel-gromor-power-cn.webp', 235, 320, 'Gromor Power CN pack'),
  ('COROMANDEL-GROMOR-POWER-CNB', 'products/coromandel-international/coromandel-gromor-power-cnb.webp', 304, 320, 'Gromor Power CNB pack'),
  ('COROMANDEL-GROMOR-POWER-13-40-13', 'products/coromandel-international/coromandel-gromor-power-13-40-13.webp', 222, 320, 'Gromor Power 13-40-13 pack'),
  ('COROMANDEL-GROMOR-POWER-16-8-24', 'products/coromandel-international/coromandel-gromor-power-16-8-24.webp', 256, 320, 'Gromor Power 16-8-24 pack'),
  ('COROMANDEL-FITSOL-GRAPES', 'products/coromandel-international/coromandel-fitsol-grapes.webp', 320, 168, 'Gromor Fitsol Grapes Grade 1, 2 & 3 pack'),
  ('COROMANDEL-FITSOL-SOLANACEAE', 'products/coromandel-international/coromandel-fitsol-solanaceae.webp', 320, 245, 'Gromor Fitsol Solanaceae Grades 1 & 2 pack'),
  ('COROMANDEL-FITSOL-BANANA', 'products/coromandel-international/coromandel-fitsol-banana.webp', 320, 245, 'Gromor Fitsol Banana Grades 1 & 2 pack'),
  ('COROMANDEL-FITSOL-POMEGRANATE', 'products/coromandel-international/coromandel-fitsol-pomegranate.webp', 320, 246, 'Gromor Fitsol Pomegranate Grades 1 & 2 pack'),
  ('COROMANDEL-FITSOL-SUGARCANE', 'products/coromandel-international/coromandel-fitsol-sugarcane.webp', 320, 249, 'Gromor Fitsol Sugarcane Grades 1 & 2 pack')
) AS v(sku, storage_path, width, height, alt_text)
JOIN storage.objects o ON o.bucket_id = 'product-images' AND o.name = v.storage_path
JOIN public.master_companies c ON c.slug = 'coromandel-international'
WHERE mp.company_id = c.id AND upper(mp.sku) = upper(v.sku)
  AND COALESCE(mp.images, '[]'::jsonb) = '[]'::jsonb;

-- Check (read-only)
SELECT count(*) FILTER (WHERE jsonb_array_length(COALESCE(images,'[]'::jsonb)) > 0) AS with_photo, count(*) AS batch_rows
FROM public.master_products WHERE metadata->>'load_batch' = 'nutrition_wave6_batch14_coromandel_speciality_2026_12_11';
