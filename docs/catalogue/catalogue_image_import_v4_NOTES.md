# catalogue-image-import v4 - WebP compression for the farmer app (2026-12-08)

Repo: kisan-command-center-nexus (admin panel), branch SaaS-dashboard-3007. Function: `supabase/functions/catalogue-image-import/index.ts`, deployed as version 4 on the shared Supabase project qfklkkzxemsbeniyugiz (verify_jwt false; the function checks its own key).

## What changed

- Every catalogue image is now stored as WebP fitted inside 1200 x 1200 and aimed at 0.5 MB or less, the same output the admin panel's `ProductImageUpload` produces (browser-image-compression: `maxWidthOrHeight: 1200`, `maxSizeMB: 0.5`, `fileType: 'image/webp'`).
- The function no longer decodes images itself (version 3's `imagescript` decoding hit the edge worker resource limit on large PNGs). A source that is not already a small WebP is put in a temporary object under `products/_staging/`, converted by Supabase Storage's image transformation (quality 80, then 70 and 60 while over 0.5 MB), stored at the requested path, and the temporary object is removed in the same request.
- `storage_path` must now end in `.webp`. The source may be at most 5 MB, the bucket's file limit.
- Each result reports the stored width and height, read from the WebP header. The batch link SQL writes them into `master_products.images`.
- Authentication is unchanged: service role key or the Vault secret `catalogue_image_import_key` as a Bearer token. A call without it returns 401 (checked after deploy).

## Result on 2026-12-08

- 19 UPL images stored and linked: 26-145 KB each, 1.31 MB in total. The original UPL PNG files were 0.9-5.0 MB each.
- No staging objects were left in the bucket after the run.
- Kevuka (5.96 MB), Lancergold (8.09 MB) and Zevigo (6.44 MB) were refused because UPL's source files are over 5 MB. Those three products have no image.

## Old files to remove (dashboard)

Storage refuses deletion by SQL (trigger `protect_objects_delete`), so these 10 files from the earlier v2/v3 runs, 15.25 MB in total, are removed in the Supabase dashboard (Storage, bucket `product-images`, folder `products/upl-ltd`). No `master_products` row refers to any of them (checked 2026-12-08).

- upl-ulala.png, upl-apache.png, upl-reinster.png, upl-gunther.png
- upl-ulala-1200.png, upl-apache-1200.png, upl-reinster-1200.png, upl-gunther-1200.png
- upl-imagine.jpg, upl-larviron.jpg

## Cost note

Supabase bills Storage image transformations by the number of distinct origin images transformed per month above the plan's included amount. Each imported image uses one, once.

## Pages it can affect

Only the catalogue image import (called from SQL through pg_net) uses this function. No admin panel, tenant portal or farmer app page calls it. The farmer app only reads the stored WebP URLs from `master_products.images`.
