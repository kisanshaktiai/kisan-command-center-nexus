-- 20261208230030_crop_protection_wave2_batch9_upl_seed_treatment_image_link.sql
-- Links the UPL seed-treatment pack images (batch 9) to their master_products rows.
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
  ('UPL-ELECTRON', 'products/upl-ltd/upl-electron.webp', 655, 1200, 'Electron pack'),
  ('UPL-INIZIO', 'products/upl-ltd/upl-inizio.webp', 491, 1200, 'Inizio pack'),
  ('UPL-PROVAX-200FF', 'products/upl-ltd/upl-provax-200ff.webp', 507, 1200, 'Provax 200FF pack'),
  ('UPL-START-UP-RAMPART', 'products/upl-ltd/upl-start-up-rampart.webp', 993, 1200, 'Start Up Rampart pack'),
  ('UPL-START-UP-RENO', 'products/upl-ltd/upl-start-up-reno.webp', 483, 1076, 'Start Up Reno pack'),
  ('UPL-START-UP-SAAF-WS', 'products/upl-ltd/upl-start-up-saaf-ws.webp', 947, 1200, 'Start Up Saaf WS pack')
) AS v(sku, storage_path, width, height, alt_text)
JOIN storage.objects o ON o.bucket_id = 'product-images' AND o.name = v.storage_path
JOIN public.master_companies c ON c.slug = 'upl-ltd'
WHERE mp.company_id = c.id AND upper(mp.sku) = upper(v.sku)
  AND COALESCE(mp.images, '[]'::jsonb) = '[]'::jsonb;

-- No image: Royalflo 40 FS (the UPL page shows no pack image).

-- Check (read-only): batch 9 products and their image count.
SELECT sku, jsonb_array_length(COALESCE(images, '[]'::jsonb)) AS images
FROM public.master_products
WHERE metadata->>'load_batch' = 'crop_protection_wave2_batch9_upl_seed_treatment_2026_12_08'
ORDER BY images, sku;
