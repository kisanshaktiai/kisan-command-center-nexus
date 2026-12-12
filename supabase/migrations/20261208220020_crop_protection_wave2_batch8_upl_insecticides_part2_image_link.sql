-- 20261208220020_crop_protection_wave2_batch8_upl_insecticides_part2_image_link.sql
-- Links the UPL insecticide pack images (batch 8, part 2) to their master_products rows.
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
  ('UPL-ATABRON', 'products/upl-ltd/upl-atabron.webp', 594, 1200, 'Atabron pack'),
  ('UPL-DRONA', 'products/upl-ltd/upl-drona.webp', 844, 1200, 'Drona pack'),
  ('UPL-KAARDON-4G', 'products/upl-ltd/upl-kaardon-4g.webp', 971, 1200, 'Kaardon 4G pack'),
  ('UPL-MASTAMITE', 'products/upl-ltd/upl-mastamite.webp', 656, 1200, 'Mastamite pack'),
  ('UPL-NOVACARB', 'products/upl-ltd/upl-novacarb.webp', 594, 1200, 'Novacarb pack'),
  ('UPL-RENOVA', 'products/upl-ltd/upl-renova.webp', 644, 1200, 'Renova pack'),
  ('UPL-SHENZI', 'products/upl-ltd/upl-shenzi.webp', 900, 1200, 'Shenzi pack'),
  ('UPL-SHENZI-GR', 'products/upl-ltd/upl-shenzi-gr.webp', 829, 1200, 'Shenzi GR pack'),
  ('UPL-SPOLIT', 'products/upl-ltd/upl-spolit.webp', 725, 1200, 'Spolit pack'),
  ('UPL-UNIRON', 'products/upl-ltd/upl-uniron.webp', 590, 1200, 'Uniron pack'),
  ('UPL-USTAAD', 'products/upl-ltd/upl-ustaad.webp', 669, 1200, 'Ustaad pack'),
  ('UPL-VIRAAT', 'products/upl-ltd/upl-viraat.webp', 515, 1100, 'Viraat pack')
) AS v(sku, storage_path, width, height, alt_text)
JOIN storage.objects o ON o.bucket_id = 'product-images' AND o.name = v.storage_path
JOIN public.master_companies c ON c.slug = 'upl-ltd'
WHERE mp.company_id = c.id AND upper(mp.sku) = upper(v.sku)
  AND COALESCE(mp.images, '[]'::jsonb) = '[]'::jsonb;

-- No image: Cimax, Unipro SC, Disect, Imidagold (the UPL page shows no pack image) and Metapro (UPL source file is
-- 6.1 MB, over the 5 MB bucket limit).

-- Check (read-only): batch 8 products and their image count.
SELECT sku, jsonb_array_length(COALESCE(images, '[]'::jsonb)) AS images
FROM public.master_products
WHERE metadata->>'load_batch' = 'crop_protection_wave2_batch8_upl_insecticides_part2_2026_12_08'
ORDER BY images, sku;
