-- 20261212140180_seed_wave9_batch26_bayer_hybrids_part1_images_upload_part9.sql
-- Bayer seed pack images -> product-images bucket (part 9 of 9).
-- Source: the product image on each variety's own page on www.bayercropscience.in, served from Bayer's image host
-- d21wnpygiixlkt.cloudfront.net; read 2026-12-11.
-- Calls catalogue-image-import with source_url: the function downloads each image itself, checks its type from its own bytes,
-- stores it as WebP and reports the stored width and height. The key is read inside the database (get_sweep_key), never shown.
-- Only stores files under products/bayer-cropscience-india/. Does not change master_products. Safe to run twice (same path is overwritten).
-- Varieties in this part: Maize DKC 9210, Maize DKC 9217, Maize DKC 9228, Maize DKC 9233, Maize DKC 9247, Maize DKC 9248, Maize DKC 9256
-- After running, check: SELECT id, status_code, content FROM net._http_response ORDER BY id DESC LIMIT 3;
SELECT net.http_post(
  url := 'https://qfklkkzxemsbeniyugiz.supabase.co/functions/v1/catalogue-image-import',
  headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||public.get_sweep_key('catalogue_image_import_key')),
  body := '{"items": [{"source_url": "https://d21wnpygiixlkt.cloudfront.net/assets/Seed%20product/Corn/All%20packshots/9210%20Packshot_page-0001.jpg", "storage_path": "products/bayer-cropscience-india/seed-maize-dkc-9210.webp"}, {"source_url": "https://d21wnpygiixlkt.cloudfront.net/assets/Crop%20Protection%20Content/Corn%20Seed%20products/SeedProduct_dkc9217_2022-01-12_110533.jpg", "storage_path": "products/bayer-cropscience-india/seed-maize-dkc-9217.webp"}, {"source_url": "https://d21wnpygiixlkt.cloudfront.net/assets/Seed%20product/Corn/Kharif%209228/9228%20Packshot", "storage_path": "products/bayer-cropscience-india/seed-maize-dkc-9228.webp"}, {"source_url": "https://d21wnpygiixlkt.cloudfront.net/assets/Crop%20Protection%20Content/Corn%20Seed%20products/DKC-9233.jpg", "storage_path": "products/bayer-cropscience-india/seed-maize-dkc-9233.webp"}, {"source_url": "https://d21wnpygiixlkt.cloudfront.net/assets/Crop%20Protection%20Content/Corn%20Seed%20products/DKC-9247.jpg", "storage_path": "products/bayer-cropscience-india/seed-maize-dkc-9247.webp"}, {"source_url": "https://d21wnpygiixlkt.cloudfront.net/assets/Crop%20Protection%20Content/Corn%20Seed%20products/9248-Acc-Packshot.png", "storage_path": "products/bayer-cropscience-india/seed-maize-dkc-9248.webp"}, {"source_url": "https://d21wnpygiixlkt.cloudfront.net/assets/Crop%20Protection%20Content/Corn%20Seed%20products/DKC-9256.jpg", "storage_path": "products/bayer-cropscience-india/seed-maize-dkc-9256.webp"}]}'::jsonb,
  timeout_milliseconds := 120000) AS request_id;
