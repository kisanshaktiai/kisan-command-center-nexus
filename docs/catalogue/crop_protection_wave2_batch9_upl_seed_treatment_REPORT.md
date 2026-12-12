# Batch 9 - UPL seed treatments (crop_protection_wave2_batch9_upl_seed_treatment_2026_12_08)

Repo: kisan-command-center-nexus (admin panel), branch SaaS-dashboard-3007. Database: shared Supabase project qfklkkzxemsbeniyugiz.

## Result

- 7 of UPL's 8 seed-treatment products were inserted live into `master_products`:
  - 2 insecticide seed treatments, by `20261208230000_crop_protection_wave2_batch9_upl_seed_treatment_insecticides_load.sql` (product_type `pesticide`, category `insecticides`): Inizio and Start Up Reno.
  - 5 fungicide seed treatments, by `20261208230010_crop_protection_wave2_batch9_upl_seed_treatment_fungicides_load.sql` (product_type `fungicide`, category `fungicides`): Electron, Start Up Rampart, Start Up Saaf WS, Royalflo 40 FS and Provax 200FF.
- 7 sources were inserted into `knowledge_sources`, one UPL product page per product. Both CIB&RC lists were already there.
- The live rows match the rows the same SQL produced on a fresh local test database: the checksum over every inserted product column is identical (27136086fee79dc9452187bcc8bd9e4b, 7 rows), and so is the checksum over the 7 new sources (8cfd68ba44d4c8dfb3498465bbd2c5c1). The SQL was run twice locally; the second run inserted nothing.
- 6 products were activated by `20261208230020_crop_protection_wave2_batch9_upl_seed_treatment_activate.sql` (`status = 'active'`, `ai_recommendable = true`). Checked live.
- Start Up Reno was loaded but NOT activated; it stays `pending_approval` with AI off (reason below).
- 6 have a pack image (WebP, 30-61 KB each), linked by `20261208230030_crop_protection_wave2_batch9_upl_seed_treatment_image_link.sql`. Royalflo 40 FS has no image on the UPL page. No staging files were left in the bucket.
- 1 product was held: Start Up Javelin.

## How values were taken

Crops and targets come from the UPL India product page (`https://www.upl-ltd.com/in/crop-protection/seed-treatment/<name>`), read with Firecrawl. Doses, targets and waiting periods come from the CIB&RC Major Uses lists upto 31.03.2026, read from the PDF pages themselves (insecticides pages 52 and 57; fungicides pages 20, 39, 50, 54 and 65) because the seed-treatment tables do not survive text extraction. A crop-target pair is loaded only where it is on both the UPL page and the CIB&RC entry.

Seed-treatment doses are per quantity of seed, not per hectare, so each dose is stored exactly as printed with its seed basis, and `dose_unit` holds that basis (for example `ml/10 kg seed`). Where CIB&RC prints a figure without a basis, the basis was taken from UPL's own product leaflet (the "DFU" PDF on the product page), and the row's note says so with the leaflet link:
- Electron: CIB&RC prints 38.75 and 100; the leaflet gives 38.75 g a.i. and 100 ml per 10 kg seeds.
- Start Up Saaf WS: CIB&RC prints 1.88 and 2.5; the leaflet gives "Dosage per kg seeds" 1.88 g a.i. and 2.5 g formulation.
- Provax 200FF: CIB&RC prints "25 to 30gm"; the leaflet gives "Dose/10 kg seed" 25 to 30 ml. The UPL page's 2.5 ml/kg seed is within this.

`build_batch.py` (local builder, not in a repo) gained an optional `dose_basis: "seed"` mode for this: dose lines are labelled "(as printed)" instead of "per ha", the per-product `dose_unit` text is used, and hand-found dose conflicts are recorded. Batch 8's SQL rebuilt with the changed builder is byte-for-byte identical to what was applied.

## Products

| SKU | Composition | Crops loaded | Dose as registered |
|---|---|---|---|
| UPL-INIZIO | Acetamiprid 19.5% + Chlorantraniliprole 19.5% w/w FS | Maize | 100 ml per 10 kg seed |
| UPL-START-UP-RENO (pending) | Thiamethoxam 30% FS | Cotton, sorghum, wheat, soybean, chilli, okra, maize, sunflower | 3.3-10 (no unit or basis printed) |
| UPL-ELECTRON | Azoxystrobin 2.5% + Thiophanate Methyl 11.25% + Thiamethoxam 25% FS | Soybean | 100 ml per 10 kg seed |
| UPL-START-UP-RAMPART | Metalaxyl 35% WS | Maize, bajra, sorghum, sunflower, mustard | 600-700 g per 100 kg seed |
| UPL-START-UP-SAAF-WS | Carbendazim 12% + Mancozeb 63% WS | Groundnut | 2.5 g per kg seed |
| UPL-ROYALFLO-40-FS | Thiram 40% FS | Maize | 24 ml per 10 kg seed |
| UPL-PROVAX-200FF | Carboxin 17.5% + Thiram 17.5% FF | Wheat | 25-30 per 10 kg seed |

On the watch list in `chemical_regulatory_status`: thiamethoxam (Start Up Reno, Electron) and acetamiprid (Inizio); each row has a `regulatory_note`. No ingredient in this batch is restricted.

## Points for your agronomy review

- **Start Up Reno is not active.** Its eight crop doses match on the UPL page and in CIB&RC (cotton 10, chilli 7, maize 8, okra 5.7, sunflower 10, sorghum 10, soybean 10, wheat 3.3), but neither source states the unit or seed basis. CIB&RC prints the figures under its per-hectare columns and only marks them "This is used as seed dresser". UPL's leaflet heads the column "Dosage/HA Formulation (ml)". The same CIB&RC entry's later rows do give maize at 8 ml per kg seed, but those are separate rows. If you confirm the basis from the printed Reno label, it can be activated with one UPDATE.
- **Dose conflicts** (UPL page figure not used; CIB&RC and UPL's own leaflet agree with each other):
  - Start Up Rampart: the page says "7.5-10 ml / kg seed"; the registered dose is 600-700 g per 100 kg seed (6-7 g per kg).
  - Royalflo 40 FS: the page says "10 ml/kg seed"; the registered dose is 24 ml per 10 kg seed (2.4 ml per kg).
- **Claims not loaded because CIB&RC does not register them:**
  - Electron on soybean shoot fly, termites and white grub (on the page and leaflet; the CIB&RC entry lists only the four soil-borne diseases).
  - Royalflo on sorghum (CIB&RC registers sorghum only for Thiram 75% WS).
  - Rampart on mustard Pythium (only white rust is registered).
- **Provax 200FF:** CIB&RC prints the formulation dose in "gm" and UPL's leaflet in "ml", for the same 25-30 figures. Both are loaded as printed.
- **Waiting periods** are seed-treatment wording ("Seed dresser", "-", or "3½-4 months depending on the variety" for Rampart), so `pre_harvest_interval_days` is empty for all seven.

## Held (1) - not loaded

- Start Up Javelin: a microbial seed coating with nutrients, not a registered pesticide. The page names no active ingredient or target, and its dose list includes "Sorghum : 0 gm" and "Chilli- Hy : 0 gm".

## Pages it can affect

- Farmer app: product suggestions, the AI chat's product answers and the crop schedule can now offer the 6 active seed treatments for the crops and targets listed. Start Up Reno is not offered while it is pending.
- Admin panel: the master products list and product detail page (7 new rows, 6 images).
- Tenant portal: any product catalogue view that reads active `master_products`.
