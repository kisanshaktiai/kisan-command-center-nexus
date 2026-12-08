# Batch 6 - UPL fungicides (crop_protection_wave2_batch6_upl_fungicides_2026_12_08)

Repo: kisan-command-center-nexus (admin panel), branch SaaS-dashboard-3007. Database: shared Supabase project qfklkkzxemsbeniyugiz.

## Result

- 14 UPL fungicides were inserted live into `master_products` as `pending_approval` with `ai_recommendable = false`, product_type `fungicide`, category `fungicides`.
- 15 sources were inserted into `knowledge_sources`: the CIB&RC fungicides list (`CIBRC_MAJOR_USES_FUNGICIDES_2026_03_31`) and one UPL product page per product.
- The live rows were checked against the rows produced by the same SQL on a fresh local test database: the checksum over every inserted column is identical (7c645fda25e2bdeac856e4966367cc6c, 14 rows).
- The SQL was run twice on the local test database; the second run inserted nothing.
- None of the active ingredients (azoxystrobin, mancozeb, captan, copper sulphate, sulphur, tebuconazole, cyazofamid, carbendazim, zineb, metalaxyl) is listed in `chemical_regulatory_status`.

## How values were taken

Crops and diseases come from the UPL India product page (`https://www.upl-ltd.com/in/crop-protection/fungicide/<name>`). Dose, dilution water, active ingredient per ha and waiting period come word for word from CIB&RC "Major Uses of Pesticides (Fungicides) upto 31.03.2026". A crop-disease use is loaded only where it is on both. UPL's per-acre dose is kept only where it is within 15% of the registered per-ha dose; otherwise it is recorded under `manufacturer_dose_conflicts`.

## Products (14)

| SKU | Composition (UPL) | CIB&RC entry |
|---|---|---|
| UPL-AVANCER-GLOW | Azoxystrobin 8.3% + Mancozeb 66.7% WDG | Azoxystrobin 8.3% + Mancozeb 66.7% WG |
| UPL-CAPTAN-50 | Captan 50% WP | Captan 50% WP |
| UPL-CUPROFIX-DISPERSS | Mancozeb 30% + Basic Copper Sulphate 47.15% WDG | Copper Sulphate 47.15% + Mancozeb 30% WDG |
| UPL-DEVI-SULPHUR-80 | Sulphur 80% WP | Sulphur 80% WP |
| UPL-GLOWED | Tebuconazole 6.7% + Captan 26.9% SC | Tebuconazole 6.7% + Captan 26.9% w/w SC |
| UPL-INSULF-GOLD | Sulphur 80% WDG | Sulphur 80%WG |
| UPL-RANMAN | Cyazofamid 34.5% SC | Cyazofamid 34.5% SC |
| UPL-SAAF | Mancozeb 63% + Carbendazim 12% WP | Carbendazim 12%+ Mancozeb 63% WP |
| UPL-TAFUNA | Tebuconazole 10% + Sulphur 65% WG | Tebuconazole10%+Sulphur65%WG |
| UPL-TEZING | Tebuconazole 15% + Zineb 57% WG | Tebuconazole 15% + Zineb 57% WDG |
| UPL-TRIDIUM | Azoxystrobin 4.7% + Mancozeb 59.7% + Tebuconazole 5.6% WG | same |
| UPL-UNILAX | Mancozeb 64% + Metalaxyl 8% WP | Metalaxyl 8% + Mancozeb 64% WP |
| UPL-UTHANE-ADVANCE | Mancozeb 75% WG | Mancozeb 75% WG |
| UPL-UTHANE-M-45 | Mancozeb 75% WP | Mancozeb 75% WP |

## Points for your agronomy review

- Captan 50: the UPL page says 2.5 kg per acre for every crop; CIB&RC registers 2.5 kg per ha. The registered per-ha dose is loaded and the page figure is recorded as a conflict.
- Saaf on tea: the UPL page says 500-600 g per acre; CIB&RC registers 1250 g per ha (about 506 g per acre). Recorded as a conflict.
- Cuprofix Disperss on apple: the UPL page says 0.6 g per litre; CIB&RC registers 6 g per litre. The registered figure is loaded, with a note.
- Cuprofix Disperss: UPL names the copper ingredient "Basic Copper Sulphate"; CIB&RC's entry is "Copper Sulphate 47.15% + Mancozeb 30% WDG". The product row keeps UPL's wording; the CIB&RC header is in metadata.
- Uthane M-45, cauliflower collar rot: the UPL page says 3 g per kg seed; the registered row is 3 g with 1000 L water. The registered row is loaded, with a note.
- Uses UPL claims that CIB&RC does not register are listed per product in `manufacturer_claims_not_in_cibrc` and are not in the dosage text (for example Ranman on potato and tomato downy mildew, Saaf on groundnut blast, Uthane M-45 on onion and tapioca).
- Crops not in the `crops` table (left without a crop value): Citrus, Mandarin, Tea, Cumin, Guar, Black Pepper.
- The older generic row `MANCOZEB-75WP-SC` (active) also belongs to UPL. Uthane M-45 is a separate branded row; nothing was changed on the generic row.

## Held (3) - not loaded

- Laurel (Mancozeb 60% + Pyraclostrobin 5% WG): not in the CIB&RC fungicides list (the list has Metiram 55% + Pyraclostrobin 5% WG, a different product).
- Terraguard (Triflumizole 42.14% SC): CIB&RC lists triflumizole only as 15% w/w EC.
- Saafilizer: a Saaf combo pack with nutrient products whose composition the page does not state.

## Images

Added on 2026-12-08 with catalogue-image-import v4 (WebP, fitted inside 1200 x 1200, quality 80) and linked by
`20261208190000_crop_protection_wave2_upl_image_link.sql`. 13 of the 14 fungicides have an image of 39-112 KB.
Devi Sulphur 80 has no image: UPL's product page shows no pack image for it.

## Builder change (scripts, not live)

`build_batch.py` now takes the CIB&RC list name and URL, the product type and the category from the batch data file, with the earlier insecticide values as defaults. It also converts a per-acre dose given in g into kg when the registered unit is kg, casts the waiting period to integer, and adds "of product per ha" only to a dose that is a bare number. Rebuilding batches 4 and 5 with the new builder changes no data value; only the integer cast and one header comment differ.
