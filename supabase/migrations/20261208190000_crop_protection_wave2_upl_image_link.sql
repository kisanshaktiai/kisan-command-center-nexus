-- 20261208190000_crop_protection_wave2_upl_image_link.sql
-- Links the UPL pack images (batch 5 insecticides and batch 6 fungicides) to their master_products rows.
-- Run ONLY after the images are in the product-images bucket (catalogue-image-import v4, which stores WebP
-- fitted inside 1200 x 1200; width and height below are the stored sizes the function reported).
-- Sets master_products.images in the shape the admin panel writes (ProductImageUpload.tsx).
-- A product is linked only if its file really exists in storage.objects, and only if it has no images yet. Safe to run twice.
-- Not linked: UPL-KEVUKA, UPL-LANCERGOLD, UPL-ZEVIGO (UPL's source files are over the 5 MB bucket limit),
-- UPL-AGNIBAN, UPL-ARYSTAPRID, UPL-DEVI-SULPHUR-80 (no pack image on UPL's product page).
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
  ('UPL-APACHE', 'products/upl-ltd/upl-apache.webp', 993, 1200, 'Apache pack'),
  ('UPL-GUNTHER', 'products/upl-ltd/upl-gunther.webp', 594, 1200, 'Gunther pack'),
  ('UPL-IMAGINE', 'products/upl-ltd/upl-imagine.webp', 655, 1200, 'Imagine pack'),
  ('UPL-LARVIRON', 'products/upl-ltd/upl-larviron.webp', 437, 800, 'Larviron pack'),
  ('UPL-REINSTER', 'products/upl-ltd/upl-reinster.webp', 791, 1200, 'Reinster pack'),
  ('UPL-ULALA', 'products/upl-ltd/upl-ulala.webp', 738, 1200, 'Ulala pack'),
  ('UPL-AVANCER-GLOW', 'products/upl-ltd/upl-avancer-glow.webp', 1156, 1200, 'Avancer Glow pack'),
  ('UPL-CAPTAN-50', 'products/upl-ltd/upl-captan-50.webp', 993, 1200, 'Captan 50 pack'),
  ('UPL-CUPROFIX-DISPERSS', 'products/upl-ltd/upl-cuprofix-disperss.webp', 1156, 1200, 'Cuprofix Disperss pack'),
  ('UPL-GLOWED', 'products/upl-ltd/upl-glowed.webp', 492, 1200, 'Glowed pack'),
  ('UPL-INSULF-GOLD', 'products/upl-ltd/upl-insulf-gold.webp', 993, 1200, 'Insulf Gold pack'),
  ('UPL-RANMAN', 'products/upl-ltd/upl-ranman.webp', 1106, 1200, 'Ranman pack'),
  ('UPL-SAAF', 'products/upl-ltd/upl-saaf.webp', 829, 1200, 'Saaf pack'),
  ('UPL-TAFUNA', 'products/upl-ltd/upl-tafuna.webp', 634, 1200, 'Tafuna pack'),
  ('UPL-TEZING', 'products/upl-ltd/upl-tezing.webp', 829, 1200, 'Tezing pack'),
  ('UPL-TRIDIUM', 'products/upl-ltd/upl-tridium.webp', 829, 1200, 'Tridium pack'),
  ('UPL-UNILAX', 'products/upl-ltd/upl-unilax.webp', 993, 1200, 'Unilax pack'),
  ('UPL-UTHANE-ADVANCE', 'products/upl-ltd/upl-uthane-advance.webp', 854, 1200, 'Uthane Advance pack'),
  ('UPL-UTHANE-M-45', 'products/upl-ltd/upl-uthane-m-45.webp', 993, 1200, 'Uthane M-45 pack')
) AS v(sku, storage_path, width, height, alt_text)
JOIN storage.objects o ON o.bucket_id = 'product-images' AND o.name = v.storage_path
JOIN public.master_companies c ON c.slug = 'upl-ltd'
WHERE mp.company_id = c.id AND upper(mp.sku) = upper(v.sku)
  AND COALESCE(mp.images, '[]'::jsonb) = '[]'::jsonb;

-- Check (read-only): UPL batch products and their image count.
SELECT sku, jsonb_array_length(COALESCE(images, '[]'::jsonb)) AS images
FROM public.master_products
WHERE metadata->>'load_batch' IN ('crop_protection_wave2_batch5_upl_insecticides_2026_12_08', 'crop_protection_wave2_batch6_upl_fungicides_2026_12_08')
ORDER BY images, sku;
