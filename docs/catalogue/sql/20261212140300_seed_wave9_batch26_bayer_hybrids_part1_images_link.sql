-- 20261212140300_seed_wave9_batch26_bayer_hybrids_part1_images_link.sql
-- Links the Bayer seed pack images of seed_wave9_batch26_bayer_hybrids_part1_2026_12_12 to their varieties, after the upload part(s) have run.
-- A product is linked only when (1) its file is really in the bucket (join on storage.objects; size read from the stored file),
-- (2) catalogue-image-import's own response for that path is still in net._http_response with ok = true (the stored width and
-- height come from there), and (3) the product has no image yet. Run it within a few hours of the upload: pg_net keeps
-- responses for a limited time; a product whose response is gone stays unlinked and shows in the check below.
-- Nothing is deleted. Safe to run twice.
WITH resp AS MATERIALIZED (
  SELECT id, content FROM net._http_response
  WHERE status_code = 200 AND content LIKE '{"success":%' AND content LIKE '%products/bayer-cropscience-india/%'
), reported AS (
  SELECT DISTINCT ON (x->>'storage_path') x->>'storage_path' AS storage_path,
         (x->>'width')::int AS width, (x->>'height')::int AS height
  FROM resp CROSS JOIN LATERAL jsonb_array_elements(resp.content::jsonb->'results') AS x
  WHERE x->>'ok' = 'true'
  ORDER BY x->>'storage_path', resp.id DESC
)
UPDATE public.master_products mp
SET images = jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid()::text,
      'url', 'https://qfklkkzxemsbeniyugiz.supabase.co/storage/v1/object/public/product-images/' || o.name,
      'storage_path', o.name,
      'file_name', regexp_replace(o.name, '^.*/', ''),
      'file_size', COALESCE((o.metadata->>'size')::bigint, 0),
      'width', r.width, 'height', r.height,
      'is_primary', true, 'display_order', 0, 'alt_text', v.alt_text)),
    metadata = mp.metadata || jsonb_build_object('image_status', 'pack image from the manufacturer product page linked in images[0]; file present in the product-images bucket'),
    updated_at = now()
FROM (VALUES
  ('SEED-RIDGE-GOURD-AMOGHA', 'products/bayer-cropscience-india/seed-ridge-gourd-amogha.webp', 'Ridge Gourd Amogha seed pack'),
  ('SEED-TOMATO-ABHAY', 'products/bayer-cropscience-india/seed-tomato-abhay.webp', 'Tomato Abhay seed pack'),
  ('SEED-TOMATO-ABHILASH', 'products/bayer-cropscience-india/seed-tomato-abhilash.webp', 'Tomato Abhilash seed pack'),
  ('SEED-TOMATO-ABHIRAAJ', 'products/bayer-cropscience-india/seed-tomato-abhiraaj.webp', 'Tomato Abhiraaj seed pack'),
  ('SEED-TOMATO-ABHIRANG', 'products/bayer-cropscience-india/seed-tomato-abhirang.webp', 'Tomato Abhirang seed pack'),
  ('SEED-TOMATO-ABHISHEK', 'products/bayer-cropscience-india/seed-tomato-abhishek.webp', 'Tomato Abhishek seed pack'),
  ('SEED-TOMATO-ADHIK', 'products/bayer-cropscience-india/seed-tomato-adhik.webp', 'Tomato Adhik seed pack'),
  ('SEED-TOMATO-ADHIRAAJ', 'products/bayer-cropscience-india/seed-tomato-adhiraaj.webp', 'Tomato Adhiraaj seed pack'),
  ('SEED-TOMATO-ADITYA', 'products/bayer-cropscience-india/seed-tomato-aditya.webp', 'Tomato Aditya seed pack'),
  ('SEED-TOMATO-AGASTYA', 'products/bayer-cropscience-india/seed-tomato-agastya.webp', 'Tomato Agastya seed pack'),
  ('SEED-MAIZE-ALL-ROUNDER', 'products/bayer-cropscience-india/seed-maize-all-rounder.webp', 'Maize ALL ROUNDER seed pack'),
  ('SEED-TOMATO-ANSAL', 'products/bayer-cropscience-india/seed-tomato-ansal.webp', 'Tomato Ansal seed pack'),
  ('SEED-TOMATO-ANSHUMAN', 'products/bayer-cropscience-india/seed-tomato-anshuman.webp', 'Tomato Anshuman seed pack'),
  ('SEED-WATERMELON-APOORVA', 'products/bayer-cropscience-india/seed-watermelon-apoorva.webp', 'Watermelon Apoorva seed pack'),
  ('SEED-TOMATO-ARIJIT', 'products/bayer-cropscience-india/seed-tomato-arijit.webp', 'Tomato Arijit seed pack'),
  ('SEED-CAPSICUM-ARISTOTLE', 'products/bayer-cropscience-india/seed-capsicum-aristotle.webp', 'Capsicum Aristotle seed pack'),
  ('SEED-RICE-ARIZE-2211', 'products/bayer-cropscience-india/seed-rice-arize-2211.webp', 'Rice Arize 2211 seed pack'),
  ('SEED-RICE-ARIZE-6129-GOLD', 'products/bayer-cropscience-india/seed-rice-arize-6129-gold.webp', 'Rice Arize 6129 Gold seed pack'),
  ('SEED-RICE-ARIZE-6201-GOLD', 'products/bayer-cropscience-india/seed-rice-arize-6201-gold.webp', 'Rice Arize 6201 Gold seed pack'),
  ('SEED-RICE-ARIZE-6411', 'products/bayer-cropscience-india/seed-rice-arize-6411.webp', 'Rice Arize 6411 seed pack'),
  ('SEED-RICE-ARIZE-6444-GOLD', 'products/bayer-cropscience-india/seed-rice-arize-6444-gold.webp', 'Rice Arize 6444 Gold seed pack'),
  ('SEED-RICE-ARIZE-6444', 'products/bayer-cropscience-india/seed-rice-arize-6444.webp', 'Rice Arize 6444 seed pack'),
  ('SEED-RICE-ARIZE-6453', 'products/bayer-cropscience-india/seed-rice-arize-6453.webp', 'Rice Arize 6453 seed pack'),
  ('SEED-RICE-ARIZE-6508', 'products/bayer-cropscience-india/seed-rice-arize-6508.webp', 'Rice Arize 6508 seed pack'),
  ('SEED-RICE-ARIZE-6555-ST', 'products/bayer-cropscience-india/seed-rice-arize-6555-st.webp', 'Rice Arize 6555 ST seed pack'),
  ('SEED-RICE-ARIZE-6633', 'products/bayer-cropscience-india/seed-rice-arize-6633.webp', 'Rice Arize 6633 seed pack'),
  ('SEED-RICE-ARIZE-6666', 'products/bayer-cropscience-india/seed-rice-arize-6666.webp', 'Rice Arize 6666 seed pack'),
  ('SEED-RICE-ARIZE-6677', 'products/bayer-cropscience-india/seed-rice-arize-6677.webp', 'Rice Arize 6677 seed pack'),
  ('SEED-RICE-ARIZE-6741', 'products/bayer-cropscience-india/seed-rice-arize-6741.webp', 'Rice Arize 6741 seed pack'),
  ('SEED-RICE-ARIZE-8433-DT', 'products/bayer-cropscience-india/seed-rice-arize-8433-dt.webp', 'Rice Arize 8433 DT seed pack'),
  ('SEED-RICE-ARIZE-8455-DT', 'products/bayer-cropscience-india/seed-rice-arize-8455-dt.webp', 'Rice Arize 8455 DT seed pack'),
  ('SEED-RICE-ARIZE-AZ-6585-ST', 'products/bayer-cropscience-india/seed-rice-arize-az-6585-st.webp', 'Rice Arize AZ 6585 ST seed pack'),
  ('SEED-RICE-ARIZE-BOLD', 'products/bayer-cropscience-india/seed-rice-arize-bold.webp', 'Rice Arize Bold seed pack'),
  ('SEED-RICE-ARIZE-DHANI-DT', 'products/bayer-cropscience-india/seed-rice-arize-dhani-dt.webp', 'Rice Arize Dhani DT seed pack'),
  ('SEED-RICE-ARIZE-DHANI', 'products/bayer-cropscience-india/seed-rice-arize-dhani.webp', 'Rice Arize Dhani seed pack'),
  ('SEED-RICE-ARIZE-SWIFT-GOLD', 'products/bayer-cropscience-india/seed-rice-arize-swift-gold.webp', 'Rice Arize Swift Gold seed pack'),
  ('SEED-RICE-ARIZE-TEJ-GOLD', 'products/bayer-cropscience-india/seed-rice-arize-tej-gold.webp', 'Rice Arize Tej Gold seed pack'),
  ('SEED-CHILLI-ARUNIM', 'products/bayer-cropscience-india/seed-chilli-arunim.webp', 'Chilli Arunim seed pack'),
  ('SEED-TOMATO-ARYAMAN', 'products/bayer-cropscience-india/seed-tomato-aryaman.webp', 'Tomato Aryaman seed pack'),
  ('SEED-TOMATO-ASHOKA', 'products/bayer-cropscience-india/seed-tomato-ashoka.webp', 'Tomato Ashoka seed pack'),
  ('SEED-TOMATO-ASHUTOSH', 'products/bayer-cropscience-india/seed-tomato-ashutosh.webp', 'Tomato Ashutosh seed pack'),
  ('SEED-TOMATO-ATHARVA', 'products/bayer-cropscience-india/seed-tomato-atharva.webp', 'Tomato Atharva seed pack'),
  ('SEED-TOMATO-AVIRAL', 'products/bayer-cropscience-india/seed-tomato-aviral.webp', 'Tomato Aviral seed pack'),
  ('SEED-TOMATO-AYUSHMAN', 'products/bayer-cropscience-india/seed-tomato-ayushman.webp', 'Tomato Ayushman seed pack'),
  ('SEED-CAULIFLOWER-BARKHA', 'products/bayer-cropscience-india/seed-cauliflower-barkha.webp', 'Cauliflower Barkha seed pack'),
  ('SEED-CUCUMBER-BAZELET', 'products/bayer-cropscience-india/seed-cucumber-bazelet.webp', 'Cucumber Bazelet seed pack'),
  ('SEED-TOMATO-BEEF-TOMATO-SV4224TH', 'products/bayer-cropscience-india/seed-tomato-beef-tomato-sv4224th.webp', 'Tomato Beef Tomato SV4224TH seed pack'),
  ('SEED-ONION-CEYLON', 'products/bayer-cropscience-india/seed-onion-ceylon.webp', 'Onion Ceylon seed pack'),
  ('SEED-TOMATO-CHEERANJEEVI', 'products/bayer-cropscience-india/seed-tomato-cheeranjeevi.webp', 'Tomato Cheeranjeevi seed pack'),
  ('SEED-BROCCOLI-CHEVALIER', 'products/bayer-cropscience-india/seed-broccoli-chevalier.webp', 'Broccoli Chevalier seed pack'),
  ('SEED-WATERMELON-CRIMSON-B32', 'products/bayer-cropscience-india/seed-watermelon-crimson-b32.webp', 'Watermelon Crimson B32 seed pack'),
  ('SEED-CAULIFLOWER-DAWN-175', 'products/bayer-cropscience-india/seed-cauliflower-dawn-175.webp', 'Cauliflower Dawn 175 seed pack'),
  ('SEED-TOMATO-DEEPANKAR', 'products/bayer-cropscience-india/seed-tomato-deepankar.webp', 'Tomato Deepankar seed pack'),
  ('SEED-MAIZE-DEKALB-9144', 'products/bayer-cropscience-india/seed-maize-dekalb-9144.webp', 'Maize DEKALB 9144 seed pack'),
  ('SEED-BITTER-GOURD-DHRUV-81', 'products/bayer-cropscience-india/seed-bitter-gourd-dhruv-81.webp', 'Bitter Gourd Dhruv 81 seed pack'),
  ('SEED-WATERMELON-DILKASH', 'products/bayer-cropscience-india/seed-watermelon-dilkash.webp', 'Watermelon Dilkash seed pack'),
  ('SEED-MAIZE-DKC-7074', 'products/bayer-cropscience-india/seed-maize-dkc-7074.webp', 'Maize DKC 7074 seed pack'),
  ('SEED-MAIZE-DKC-7204', 'products/bayer-cropscience-india/seed-maize-dkc-7204.webp', 'Maize DKC 7204 seed pack'),
  ('SEED-MAIZE-DKC-7240', 'products/bayer-cropscience-india/seed-maize-dkc-7240.webp', 'Maize DKC 7240 seed pack'),
  ('SEED-MAIZE-DKC-8144', 'products/bayer-cropscience-india/seed-maize-dkc-8144.webp', 'Maize DKC 8144 seed pack'),
  ('SEED-MAIZE-DKC-8171', 'products/bayer-cropscience-india/seed-maize-dkc-8171.webp', 'Maize DKC 8171 seed pack'),
  ('SEED-MAIZE-DKC-8174', 'products/bayer-cropscience-india/seed-maize-dkc-8174.webp', 'Maize DKC 8174 seed pack'),
  ('SEED-MAIZE-DKC-8181', 'products/bayer-cropscience-india/seed-maize-dkc-8181.webp', 'Maize DKC 8181 seed pack'),
  ('SEED-MAIZE-DKC-8209', 'products/bayer-cropscience-india/seed-maize-dkc-8209.webp', 'Maize DKC 8209 seed pack'),
  ('SEED-MAIZE-DKC-8225', 'products/bayer-cropscience-india/seed-maize-dkc-8225.webp', 'Maize DKC 8225 seed pack'),
  ('SEED-MAIZE-DKC-9081', 'products/bayer-cropscience-india/seed-maize-dkc-9081.webp', 'Maize DKC 9081 seed pack'),
  ('SEED-MAIZE-DKC-9108', 'products/bayer-cropscience-india/seed-maize-dkc-9108.webp', 'Maize DKC 9108 seed pack'),
  ('SEED-MAIZE-DKC-9120', 'products/bayer-cropscience-india/seed-maize-dkc-9120.webp', 'Maize DKC 9120 seed pack'),
  ('SEED-MAIZE-DKC-9126', 'products/bayer-cropscience-india/seed-maize-dkc-9126.webp', 'Maize DKC 9126 seed pack'),
  ('SEED-MAIZE-DKC-9133', 'products/bayer-cropscience-india/seed-maize-dkc-9133.webp', 'Maize DKC 9133 seed pack'),
  ('SEED-MAIZE-DKC-9141', 'products/bayer-cropscience-india/seed-maize-dkc-9141.webp', 'Maize DKC 9141 seed pack'),
  ('SEED-MAIZE-DKC-9149', 'products/bayer-cropscience-india/seed-maize-dkc-9149.webp', 'Maize DKC 9149 seed pack'),
  ('SEED-MAIZE-DKC-9150', 'products/bayer-cropscience-india/seed-maize-dkc-9150.webp', 'Maize DKC 9150 seed pack'),
  ('SEED-MAIZE-DKC-9162', 'products/bayer-cropscience-india/seed-maize-dkc-9162.webp', 'Maize DKC 9162 seed pack'),
  ('SEED-MAIZE-DKC-9164', 'products/bayer-cropscience-india/seed-maize-dkc-9164.webp', 'Maize DKC 9164 seed pack'),
  ('SEED-MAIZE-DKC-9165', 'products/bayer-cropscience-india/seed-maize-dkc-9165.webp', 'Maize DKC 9165 seed pack'),
  ('SEED-MAIZE-DKC-9178', 'products/bayer-cropscience-india/seed-maize-dkc-9178.webp', 'Maize DKC 9178 seed pack'),
  ('SEED-MAIZE-DKC-9188', 'products/bayer-cropscience-india/seed-maize-dkc-9188.webp', 'Maize DKC 9188 seed pack'),
  ('SEED-MAIZE-DKC-9198', 'products/bayer-cropscience-india/seed-maize-dkc-9198.webp', 'Maize DKC 9198 seed pack'),
  ('SEED-MAIZE-DKC-9208', 'products/bayer-cropscience-india/seed-maize-dkc-9208.webp', 'Maize DKC 9208 seed pack'),
  ('SEED-MAIZE-DKC-9210', 'products/bayer-cropscience-india/seed-maize-dkc-9210.webp', 'Maize DKC 9210 seed pack'),
  ('SEED-MAIZE-DKC-9217', 'products/bayer-cropscience-india/seed-maize-dkc-9217.webp', 'Maize DKC 9217 seed pack'),
  ('SEED-MAIZE-DKC-9228', 'products/bayer-cropscience-india/seed-maize-dkc-9228.webp', 'Maize DKC 9228 seed pack'),
  ('SEED-MAIZE-DKC-9233', 'products/bayer-cropscience-india/seed-maize-dkc-9233.webp', 'Maize DKC 9233 seed pack'),
  ('SEED-MAIZE-DKC-9247', 'products/bayer-cropscience-india/seed-maize-dkc-9247.webp', 'Maize DKC 9247 seed pack'),
  ('SEED-MAIZE-DKC-9248', 'products/bayer-cropscience-india/seed-maize-dkc-9248.webp', 'Maize DKC 9248 seed pack'),
  ('SEED-MAIZE-DKC-9256', 'products/bayer-cropscience-india/seed-maize-dkc-9256.webp', 'Maize DKC 9256 seed pack')
) AS v(sku, storage_path, alt_text)
JOIN storage.objects o ON o.bucket_id = 'product-images' AND o.name = v.storage_path
JOIN reported r ON r.storage_path = v.storage_path
JOIN public.master_companies c ON c.slug = 'bayer-cropscience-india'
WHERE mp.company_id = c.id AND upper(mp.sku) = upper(v.sku)
  AND COALESCE(mp.images, '[]'::jsonb) = '[]'::jsonb;

-- Check (read-only): batch varieties and their image count.
SELECT sku, jsonb_array_length(COALESCE(images, '[]'::jsonb)) AS images
FROM public.master_products
WHERE metadata->>'load_batch' = 'seed_wave9_batch26_bayer_hybrids_part1_2026_12_12'
ORDER BY images, sku;
