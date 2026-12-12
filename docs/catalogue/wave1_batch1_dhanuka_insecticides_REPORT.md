# Wave 1 (insecticides), batch 1: Dhanuka Agritech brand insecticides

Date: 2026-12-08. Load batch tag: `insecticide_wave1_batch1_dhanuka_2026_12_08`.

## Done-criteria

- **Companies:** met for this batch. Dhanuka Agritech already exists once in `master_companies` (slug `dhanuka-agritech`), so no company row is added or changed. No empty field had a verified value to fill.
- **Products:** met. The load SQL adds 14 product rows. Each has company, category (`insecticides`), product type (`pesticide`), SKU and name. Every crop, pest, dose, water volume and waiting period is copied from the CIB&RC Major Uses list. Brand, composition, pack sizes and image source are copied from Dhanuka's own product pages.
- **Images:** prepared, not yet met. All 14 pack images were opened and checked against their brand name. They reach the bucket only when you run the upload script on your computer. The link SQL then links only files that really exist in storage.
- **Idempotent SQL:** met. Both SQL files ran twice on a local PostgreSQL 16 built from the live table definitions. There were no errors and no duplicates: 14 products, 15 sources, and an existing Dhanuka row left untouched. With only 2 test images present, the link SQL linked exactly those 2 products and left the other 12 empty.
- **Independent check:** met. A fresh-context verifier re-opened the manufacturer pages and the CIB&RC text for 5 of the 14 products (Markar Super, Aaatank, Jackal, Media, Pager).
  - The first pass found 2 real errors: Aaatank was missing 3 registered uses, and Media's tea waiting period had picked up a PDF page number.
  - Both were fixed, and the re-check passed both rows.

## How each value was chosen

- **Crop, pest, dose and waiting period** come only from *CIB&RC Major Uses of Pesticides (Insecticides) upto 31.03.2026*. I used a copy hosted by a registration consultancy, because ppqs.gov.in refused automated access. The official page lists a newer edition dated 30.09.2026, which I could not read.
- **A product carries only the CIB&RC uses for crops that Dhanuka's own page also lists.** That way no brand gets a claim its maker does not make.
- **Doses are stored per hectare, as CIB&RC prints them.** Dhanuka's per-acre dose is kept in `metadata.label_claims` only where it agrees with CIB&RC within 15%. Where it disagrees, it is listed under `metadata.manufacturer_dose_conflicts` and kept out of the dose fields.
- **Pest names are copied word for word from CIB&RC.** No pest codes were invented.
- **Crops use the crops table's values** (`rice`, `chilli`, …). Tea, Rose, Cardamom, Citrus and Cumin have no row in the crops table. They stay in `metadata.label_claims` but are left out of `suitable_crops`.
- **`pre_harvest_interval_days` is filled only where every use has the same waiting period** (Lanevo, 7 days). Otherwise the per-crop values are in the dose text and in `label_claims`.
- **Registration number is left empty.** Dhanuka's pages do not publish it.
- **All 14 rows load as `pending_approval` with `ai_recommendable = false`.** You release them.

## Counts

- Companies: 0 added, 0 enriched.
- Products: 14 added.
  - Markar Super, Markar, Aaatank, Miyako, Lanevo, Zapac, Ripple, Jackal, Dhanpreet, Media, Mortar, Fax SC, Ad-fyre, Pager.
- Knowledge sources: 15 added (the CIB&RC list plus one product-page source per product).
- Images: 14 prepared and checked by eye; 0 linked until you run the upload.
- Products without a verifiable image: 0.
- Banned or restricted products left out: none in this batch.
  - Your `chemical_regulatory_status` table lists none of these ingredients as banned or restricted.
  - Imidacloprid, thiamethoxam, acetamiprid and fipronil are on its watch list (bee toxicity during flowering). This is noted on the affected rows.
- Products held back, 3, so that no chemical name is guessed:
  - **Decide** (Etofenprox 6% + Diafenthiuron 25% WG): this combination is not in the 31.03.2026 CIB&RC list.
  - **Foster**: the page gives only the chemical class (benzoyl acetonitrile), not the active ingredient.
  - **D-One**: the page gives only the chemical class (sulfoximine), not the active ingredient.

## Where Dhanuka's website disagrees with CIB&RC

The database keeps the CIB&RC dose in every case. Dhanuka's figure is listed in the row's metadata.

- **Jackal: every dose on Dhanuka's page equals the CIB&RC per-hectare number but is labelled "per acre".** That makes it 2.5 times the registered dose if read as written (for example, cotton 500 ml "per acre" against 500 ml per ha).
- **Media:**
  - Cotton 60–90 ml/acre against 100–125 ml/ha.
  - Rice 90–120 ml/acre against 100–125 ml/ha.
  - Okra 100 ml/acre against 100 ml/ha.
  - Tomato 100 ml/acre against 150–175 ml/ha.
  - Sugarcane, mango and tea doses are stated in a different method than CIB&RC.
- **Aaatank** cumin, brinjal and cotton: 300–400 ml/acre against 1250 ml/ha.
- **Smaller gaps (under about 25%):**
  - Lanevo chilli, tomato and brinjal.
  - Miyako rose and brinjal.
  - Dhanpreet cotton.
  - Fax SC cotton bollworm.
- **Claims on Dhanuka's pages that CIB&RC does not register were not loaded:**
  - Aaatank: groundnut, vegetables, mango, litchi.
  - Dhanpreet: coriander, green gram, mustard, citrus, black gram, cumin, tomato, groundnut, brinjal, potato.
  - Media: brinjal.

## Needs your decision

1. **Pager, second Cotton line.** Under "Diafenthiuron 50% WP" the PDF has a second Cotton line: 239 g a.i., 500 g, 500 L, 30 days. Its numbers fit the 47.8% SC strength, not 50% WP, so it may be misplaced in the PDF. I left it out. It should be checked against the PDF page itself.
2. **Existing Dhanuka rows in the database look wrong.** I did not change them. Rogor and Ekalux are filed under Dhanuka, but they are not Dhanuka brand names on its site. Brand names like "Pseudo-Guard" and "Bio-Cure" do not appear on Dhanuka's site either.

## Order to run

1. Run `20261208120000_insecticide_wave1_batch1_dhanuka_load.sql` in the SQL editor. Its last statement lists the 14 rows.
2. On your computer, in a folder with the manifest:
   - Install the packages: `npm install @supabase/supabase-js sharp`.
   - Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in your own shell.
   - Run `node upload_wave1_batch1_images.mjs --dry-run`, check the `converted` folder, then run it again without `--dry-run`.
3. Run `20261208120010_insecticide_wave1_batch1_dhanuka_image_link.sql`. Its last statement shows which products still have no image.
