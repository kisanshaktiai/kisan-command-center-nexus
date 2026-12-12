-- 20261208200010_crop_protection_wave2_batch7_upl_herbicides_image_link.sql
-- Links the UPL herbicide pack images (batch 7) to their master_products rows.
-- Run ONLY after the images are in the product-images bucket (catalogue-image-import v4: WebP fitted inside 1200 x 1200;
-- width and height below are the stored sizes the function reported on 2026-12-08).
-- Sets master_products.images in the shape the admin panel writes (ProductImageUpload.tsx).
-- A product is linked only if its file really exists in storage.objects, and only if it has no images yet. Safe to run twice.
UPDATE public.master_products mp
SET images = jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid()::text,
      'url', 'https://qfklkkzxemsbeniyugiz.supabase.co/storage/v1/object/public/product-images/' || o.name,
      'storage_path', o.name,
      'file_name', regexp_replace(o.name, '^.*/', ''),
      'file_size', COALESCE((o.metadata->>'size')::bigint, 0),
      'width', v.width, 'height', v.height,
      'is_primary', true, 'display_order', 0, 'alt_text', v.alt_text))
FROM (VALUES
  ('UPL-AJYA', 'products/upl-ltd/upl-ajya.webp', 669, 1200, 'Ajya pack'),
  ('UPL-AMICUS', 'products/upl-ltd/upl-amicus.webp', 651, 1200, 'Amicus pack'),
  ('UPL-BRUCIA', 'products/upl-ltd/upl-brucia.webp', 981, 1200, 'Brucia pack'),
  ('UPL-CENTURION-EZ', 'products/upl-ltd/upl-centurion-ez.webp', 500, 1034, 'Centurion EZ pack'),
  ('UPL-DOST-SUPER', 'products/upl-ltd/upl-dost-super.webp', 524, 1200, 'Dost Super pack'),
  ('UPL-DOST', 'products/upl-ltd/upl-dost.webp', 669, 1200, 'Dost pack'),
  ('UPL-EMPEZER', 'products/upl-ltd/upl-empezer.webp', 971, 1200, 'Empezer pack'),
  ('UPL-EROS-GOLD', 'products/upl-ltd/upl-eros-gold.webp', 971, 1200, 'Eros Gold pack'),
  ('UPL-FASCINATE-FLASH', 'products/upl-ltd/upl-fascinate-flash.webp', 651, 1200, 'Fascinate Flash pack'),
  ('UPL-JHATKA', 'products/upl-ltd/upl-jhatka.webp', 718, 1200, 'Jhatka pack'),
  ('UPL-KAROBIZ', 'products/upl-ltd/upl-karobiz.webp', 1062, 1200, 'Karobiz pack'),
  ('UPL-LAGAAM', 'products/upl-ltd/upl-lagaam.webp', 501, 1200, 'Lagaam pack'),
  ('UPL-NEOZIN', 'products/upl-ltd/upl-neozin.webp', 993, 1200, 'Neozin pack'),
  ('UPL-RICEBEAUX', 'products/upl-ltd/upl-ricebeaux.webp', 441, 1200, 'Ricebeaux pack'),
  ('UPL-SAATHI', 'products/upl-ltd/upl-saathi.webp', 1054, 1200, 'Saathi pack'),
  ('UPL-SHAGUN-21-11', 'products/upl-ltd/upl-shagun-21-11.webp', 1200, 1200, 'Shagun 21-11 pack'),
  ('UPL-SPRUCE', 'products/upl-ltd/upl-spruce.webp', 1200, 1200, 'Spruce pack'),
  ('UPL-STRIDER', 'products/upl-ltd/upl-strider.webp', 651, 1200, 'Strider pack'),
  ('UPL-SWEEP-POWER', 'products/upl-ltd/upl-sweep-power.webp', 638, 1200, 'Sweep Power pack'),
  ('UPL-TOTAL', 'products/upl-ltd/upl-total.webp', 854, 1200, 'Total pack'),
  ('UPL-VESTA', 'products/upl-ltd/upl-vesta.webp', 1200, 1200, 'Vesta pack')
) AS v(sku, storage_path, width, height, alt_text)
JOIN storage.objects o ON o.bucket_id = 'product-images' AND o.name = v.storage_path
JOIN public.master_companies c ON c.slug = 'upl-ltd'
WHERE mp.company_id = c.id AND upper(mp.sku) = upper(v.sku)
  AND COALESCE(mp.images, '[]'::jsonb) = '[]'::jsonb;

-- Check (read-only): batch 7 products and their image count.
SELECT sku, jsonb_array_length(COALESCE(images, '[]'::jsonb)) AS images
FROM public.master_products
WHERE metadata->>'load_batch' = 'crop_protection_wave2_batch7_upl_herbicides_2026_12_08'
ORDER BY images, sku;
