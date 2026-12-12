# Batch 8 - UPL insecticides, part 2 (crop_protection_wave2_batch8_upl_insecticides_part2_2026_12_08)

Repo: kisan-command-center-nexus (admin panel), branch SaaS-dashboard-3007. Database: shared Supabase project qfklkkzxemsbeniyugiz.

## Result

- 17 UPL insecticides were inserted live into `master_products` (product_type `pesticide`, category `insecticides`) by `20261208220000_crop_protection_wave2_batch8_upl_insecticides_part2_load.sql`.
- 17 sources were inserted into `knowledge_sources`, one UPL product page per product. The CIB&RC insecticides list (`CIBRC_MAJOR_USES_INSECTICIDES_2026_03_31`) was already there from batch 5.
- The live rows match the rows the same SQL produced on a fresh local test database: the checksum over every inserted product column is identical (d97b2414127d81fe9aa8cee43e591c25, 17 rows), and the checksum over the 17 new sources is identical too (3f9ab63105616d43e8b6c9e5dd30ba12).
- All 17 were then activated by `20261208220010_crop_protection_wave2_batch8_upl_insecticides_part2_activate.sql`: `status = 'active'`, `ai_recommendable = true`, with `metadata.activation` saying when and on what basis. Checked live: 17 rows active with AI on.
- 12 have a pack image: WebP fitted inside 1200 x 1200, 35-88 KB each, stored by catalogue-image-import v4 and linked by `20261208220020_crop_protection_wave2_batch8_upl_insecticides_part2_image_link.sql`. No staging files were left in the bucket.
- 5 have no image: Cimax, Unipro SC, Disect and Imidagold (the UPL page shows no pack image) and Metapro (UPL's source file is 6.1 MB, over the 5 MB bucket limit).
- No product was held in this batch.

## How values were taken

Crops come from the UPL India product page (`https://www.upl-ltd.com/in/crop-protection/insecticide/<name>`), read with Firecrawl. Target pests, dose, dilution water, active ingredient per ha and waiting period come word for word from CIB&RC "Major Uses of Pesticides (Insecticides) upto 31.03.2026". UPL's per-acre dose is kept only where the page says "per acre" and it is within 15% of the registered per-ha dose; otherwise it is recorded under `manufacturer_dose_conflicts` and not used.

## Products (17)

UPL-ATABRON (Chlorfluazuron 5.4% EC), UPL-CIMAX (Pyriproxyfen 5% + Diafenthiuron 25% SE), UPL-DISECT (Bifenthrin 10% EC), UPL-DRONA (Dinotefuran 20% SG), UPL-IMIDAGOLD (Imidacloprid 17.8% SL), UPL-KAARDON-4G (Cartap Hydrochloride 4% GR), UPL-MASTAMITE (Propargite 57% EC), UPL-METAPRO (Pymetrozine 50% WG), UPL-NOVACARB (Novaluron 5.25% + Indoxacarb 4.5% SC), UPL-RENOVA (Thiamethoxam 25% WG), UPL-SHENZI (Chlorantraniliprole 18.5% SC), UPL-SHENZI-GR (Chlorantraniliprole 0.4% GR), UPL-SPOLIT (Emamectin Benzoate 5% SG), UPL-UNIPRO-SC (Fipronil 5% SC), UPL-UNIRON (Novaluron 10% EC), UPL-USTAAD (Cypermethrin 10% EC), UPL-VIRAAT (Quinalphos 20% + Cypermethrin 3% EC).

## Regulatory status

- Restricted in `chemical_regulatory_status`: Viraat (quinalphos, cypermethrin) and Ustaad (cypermethrin). Both rows carry `usage_restrictions` text, and the farmer app's product lookups and schedule engine block chemicals that are not "approved".
- On the watch list: Drona (dinotefuran), Unipro SC (fipronil), Renova (thiamethoxam), Imidagold (imidacloprid). Each row has a `regulatory_note`.

## Points for your agronomy review

- Dose conflicts (UPL per-acre figure not used): Viraat on brinjal (UPL 140-500 ml per acre against registered 350-400 ml per ha); Mastamite on brinjal (UPL 500 ml per acre against registered 1000 ml per ha).
- Mastamite: the UPL chilli per-litre figure and apple per-tree figure are not used.
- Ustaad: the UPL page names cotton but its dose table has no cotton row (the bollworm doses are printed under brinjal); only the registered cotton dose is loaded.
- Renova: UPL gives "Cotton 40/80g" per acre without saying which pest each figure is for; only the registered cotton doses are loaded.
- Atabron and Disect: UPL gives doses under "Dose / Pack Size" without saying per acre, so they are not used as doses.
- Imidagold on mango is registered per tree (2-4 ml per tree, 0.40-0.80 g a.i. per tree), and is loaded as printed. Imidagold on grapes: CIB&RC prints the active ingredient as "0.06 -0.08"; loaded as printed.
- Shenzi: CIB&RC also registers red gram (waiting period 22 days), but the UPL page does not claim it, so it is not loaded.
- Spelling on UPL pages: "Quinolphos" (Viraat) and "Dinotefuron" (Drona); the CIB&RC spellings are used.
- Crops not in the `crops` table (left without a crop value): Tea (Mastamite, Renova, Spolit), Citrus (Renova, Imidagold).
- Registered uses that the UPL page does not claim are listed per product in `cibrc_uses_not_claimed_by_brand` and are not loaded (for example Renova on rice nursery, tomato soil drench, cumin and grapes; Imidagold on tea).

## Pages it can affect

- Farmer app: product suggestions, the AI chat's product answers and the crop schedule can now return these 17 products for the crops and pests listed. Restricted Viraat and Ustaad stay blocked where the app checks `chemical_regulatory_status`.
- Admin panel: the master products list and product detail page show the 17 new rows and the 12 images.
- Tenant portal: any product catalogue view that reads active `master_products`.
