# Coromandel speciality nutrients — batch 14

Repo: kisan-command-center-nexus (admin panel), folder `supabase/migrations/`. Date: 2026-12-11. Nothing was written to the live database in this step.

## Done-criteria

- **Products:** all 40 product pages under Coromandel's "Speciality Nutrients" menu are covered. Five more products are listed only in Coromandel's booklets (Gromor NainiSol, Carat, AcuMist Boron, Gromor F4, Gromor Samtul), and these are covered too. That makes 45 product rows.
- **Regulatory check:** 42 of the 45 grades were checked against FCO 1985 Schedule I or the 100% water-soluble mixture specification, and they will be activated. Three are held in `pending_approval` with the reason recorded (see below).
- **Sources:** every value comes from a Coromandel source: the product page, the 2024-25 English booklet, or the pack. Nothing was estimated. Where a value is not printed, it is left out.
- **Photos:** all 45 products have a pack photo taken from the Feb 2025 booklet and checked by eye against the brand and grade.
- **Runs twice safely:** on a local copy, the load file inserted 43 sources and 45 products, and the activation file activated 42. A second run of each changed nothing. After load and activation, the batch checksum was `44e855346a038c6121b2aafb81f85975`.
- **Photo links:** in the local test, the link file linked only the products whose file was in the simulated bucket (43 of 45) and changed nothing on the second run.

## Sources

| Source | What it supplies |
|---|---|
| Each product page on www.coromandel.biz (read 2026-12-11) | Composition, crops, dose, pack sizes |
| SND & Organic booklet 2024-25, English (`/wp-content/uploads/2025/04/SND-ORGANIC-ENGLISH-BOOKLET_2024-25-R2_CQ-compressed.pdf`, linked from the Organic page; same size as your upload) | The 5 products with no page, and fixes for page errors |
| SND & Organic booklet Feb 2025 (`/wp-content/uploads/2025/08/SND-Organic_Product-Booklet-04-02-2025-4.pdf`, linked as "Product Catalogue"; same size as your upload) | Pack photos only. Its body text uses a font with no drawable letters, so it cannot be read |
| FCO 1985 Schedule I, consolidated text (`FCO_1985_CONSOLIDATED_2024_04`, already registered) | Straight, micronutrient, secondary and fortified grades |
| General specification of 100% water soluble mixture of fertilisers, S.O. 1909(E) dated 28.07.2014 (new source `GOI_SO_1909E_2014_WSF_MIXTURE_GENERAL_SPEC`) | Water-soluble NPK mixtures: total N+P2O5+K2O of at least 35 units with three primary nutrients, or 25 units with two |

The limits of S.O. 1909(E) come from the Bihar Agriculture Department copy of the specification, which carries no notification number. The number and date come from the Rajya Sabha list of papers laid on 14 August 2014.

## What is loaded (45)

- **Secondary nutrients (7):**
  - Gromor Sulphamax: Sulphur 90%.
  - Bosmax: matches Boronated Sulphur (S 80%, B 1.2%).
  - Gromor SulphoZinc: matches Zincated Bentonite Sulphur (S 65%, Zn 18%).
  - Gromor Sulphur: Sulphur 90%.
  - Gromor NainiSol: Sulphur 90%.
  - Gromor Magnesium Sulphate, also sold as Gromag: Mg 9.6%, S 12%.
  - AcuMist Calcium: matches Concentrated Liquid Calcium 11%.
- **Micronutrients (8):**
  - Folibor: matches DOT (B 20%).
  - Gromor Soilbor, also sold as Granubor: matches the granular borate (B 14.5%).
  - Novozin, also sold as Chamatkar: matches Zn-EDTA (Zn 12%).
  - Carat: matches zinc sulphate monohydrate (Zn 33%).
  - AcuMist Boron: matches boron ethanolamine (B 10%).
  - AcuMist Zinc, Gromor F4 and Gromor Samtul are held (see below).
- **Water-soluble (30):**
  - Gromor Insta and Gromor Sponta: 28:28:0.
  - Superia: 24:24:0.
  - Six AcuSpray crop grades.
  - Six Gromor Spray foliar grades.
  - Ten Gromor Power fertigation grades.
  - Five Fitsol fertigation families. Each family is one row with every grade in it, as on the product page.

The alternate brands that sell the same grade (Nutri Spray, NutriDrip) are kept as aliases on the Gromor rows, not as separate rows.

## Held for your decision (3, left in pending_approval)

- **AcuMist Zinc:** the pack says "Zinc Oxide Suspension Concentrate (39.5% Zn)", which is the FCO entry name. But the product page and the booklet both say **39.5% Zn w/v**, while FCO's 39.5% is **by weight**, with a specific gravity of 1.71–1.75. These are not the same strength. The label or your decision settles it.
- **Gromor F4:** a micronutrient mixture notified by Andhra Pradesh and Telangana (Zn 6, Fe 4, Mn 3, B 2, Cu 1, Mo 0.05). I did not find or check the state notification.
- **Gromor Samtul:** a state-wise micronutrient mixture for AP, TG, MP, Rajasthan and UP. No composition is published, so there is nothing to check.

## Errors on Coromandel's website that the booklet settled

- **Gromor Power 19-19-19:** the page is empty. Its data comes from the booklet.
- **Gromor Power 0-0-50:** the page heading says "0:52:34 (Mono Potassium Phosphate)". The page's own features and the booklet show it is 0:0:50 sulphate of potash.
- **Gromor Power 13-0-45:** the website link opens the foliar Spray 13-0-45 text. The booklet confirms a separate fertigation product (5 and 25 kg packs).
- **Folibor:** the page shows a second dose line copied from Superia. Only the booklet's dose is kept.
- **Superia:** neither the page text nor the booklet prints the grade. The current pack on the product page prints **N:P:K 24:24:0**, which is used.
- **Gromor Soilbor:** the page and pack say B 14.5%, the booklet says 15%. The pack's 14.5% is kept.

## Crops

Only crops that Coromandel names are linked, and only values already in the crops table are used.

- Groups such as cereals, pulses, oilseeds, vegetables and flower crops are not expanded into individual crops. So AcuSpray Cereal, AcuSpray Pulses and several generic grades have no crops linked.
- Citrus, ginger, turmeric and coffee, named for AcuMist Zinc, are not in the crops table. They are recorded in metadata instead.

## Run order (Supabase SQL editor)

1. `20261211010000_nutrition_wave6_batch14_coromandel_speciality_load.sql`
2. `20261211010100_nutrition_wave6_batch14_coromandel_speciality_activate.sql`
3. `20261211010210` … `20261211010300`: the 10 photo upload parts (4 or 5 photos each; part 10 has 1).
4. `20261211010400_coromandel_speciality_images_link.sql`

Afterwards the live figures should be:

- 123 Coromandel files in the bucket (78 now + 45).
- 128 Coromandel products (83 + 45).
- 123 Coromandel products with a photo.
- 42 of the 45 new rows active and AI-recommendable.

## Pages to check after running

- **Farmer app:** product details and the AI chat's "Show product" suggestions. The new active products can now appear for their crops.
- **Admin panel:** the Master Products list and editor, filtered to Coromandel, under the Water-Soluble, Micronutrient and Secondary Nutrient categories.
- **Tenant portal:** the product catalogue.
