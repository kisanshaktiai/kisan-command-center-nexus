-- 20261208120010_insecticide_wave1_batch1_dhanuka_image_link.sql
-- Run ONLY after the images are in the product-images bucket (catalogue-image-import edge function, or the upload script).
-- Sets master_products.images in the shape the admin panel writes (ProductImageUpload.tsx) and the AI chat reads (market-product-lookup.ts).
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
  ('DHANUKA-MARKAR-SUPER', 'products/dhanuka-agritech/dhanuka-markar-super.webp', 700, 700, 'Markar Super pack'),
  ('DHANUKA-MARKAR', 'products/dhanuka-agritech/dhanuka-markar.png', 500, 500, 'Markar pack'),
  ('DHANUKA-AAATANK', 'products/dhanuka-agritech/dhanuka-aaatank.webp', 700, 700, 'Aaatank pack'),
  ('DHANUKA-MIYAKO', 'products/dhanuka-agritech/dhanuka-miyako.webp', 1100, 1100, 'Miyako pack'),
  ('DHANUKA-LANEVO', 'products/dhanuka-agritech/dhanuka-lanevo.webp', 700, 700, 'Lanevo pack'),
  ('DHANUKA-ZAPAC', 'products/dhanuka-agritech/dhanuka-zapac.webp', 700, 700, 'Zapac pack'),
  ('DHANUKA-RIPPLE', 'products/dhanuka-agritech/dhanuka-ripple.webp', 700, 700, 'Ripple pack'),
  ('DHANUKA-JACKAL', 'products/dhanuka-agritech/dhanuka-jackal.webp', 700, 700, 'Jackal pack'),
  ('DHANUKA-DHANPREET', 'products/dhanuka-agritech/dhanuka-dhanpreet.webp', 700, 700, 'Dhanpreet pack'),
  ('DHANUKA-MEDIA', 'products/dhanuka-agritech/dhanuka-media.webp', 1100, 1100, 'Media pack'),
  ('DHANUKA-MORTAR', 'products/dhanuka-agritech/dhanuka-mortar.webp', 700, 700, 'Mortar pack'),
  ('DHANUKA-FAX-SC', 'products/dhanuka-agritech/dhanuka-fax-sc.webp', 700, 700, 'Fax SC pack'),
  ('DHANUKA-AD-FYRE', 'products/dhanuka-agritech/dhanuka-ad-fyre.webp', 700, 700, 'Ad-fyre pack'),
  ('DHANUKA-PAGER', 'products/dhanuka-agritech/dhanuka-pager.webp', 700, 700, 'Pager pack')
) AS v(sku, storage_path, width, height, alt_text)
JOIN storage.objects o ON o.bucket_id = 'product-images' AND o.name = v.storage_path
JOIN public.master_companies c ON c.slug = 'dhanuka-agritech'
WHERE mp.company_id = c.id AND upper(mp.sku) = upper(v.sku)
  AND COALESCE(mp.images, '[]'::jsonb) = '[]'::jsonb;

-- Check (read-only): which batch products are still without an image.
SELECT sku, jsonb_array_length(COALESCE(images, '[]'::jsonb)) AS images
FROM public.master_products WHERE metadata->>'load_batch' = 'insecticide_wave1_batch1_dhanuka_2026_12_08' ORDER BY images, sku;
