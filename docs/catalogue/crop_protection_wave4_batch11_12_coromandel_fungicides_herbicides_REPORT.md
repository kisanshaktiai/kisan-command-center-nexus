# Batches 11 and 12 - Coromandel fungicides and herbicides (crop_protection_wave4_batch11/12_..._2026_12_10)

Repo: kisan-command-center-nexus (admin panel), branch SaaS-dashboard-3007. Database: shared Supabase project qfklkkzxemsbeniyugiz.

## Result

- 10 Coromandel fungicides were inserted live by `20261210120000_crop_protection_wave4_batch11_coromandel_fungicides_load.sql` (product_type `fungicide`, category `fungicides`).
- 11 Coromandel herbicides were inserted live by `20261210120100_crop_protection_wave4_batch12_coromandel_herbicides_load.sql` (product_type `herbicide`, category `herbicides`).
- 21 sources were inserted into `knowledge_sources`, one catalogue entry per product. Both CIB&RC lists were already there. Coromandel now has 58 sources.
- The live rows match the rows that the same SQL produced on a fresh local test database. The checksums are identical: fungicides 3443bdbb181d3b1c1719d9b1a6735815 (10 rows) and herbicides ac3b04f504bcfaa0ba474ea0182eb064 (11 rows). The SQL was run twice locally, and the second run inserted nothing.
- 19 products were activated by `20261210120200_crop_protection_wave4_batch11_12_coromandel_fungicides_herbicides_activate.sql`: all 10 fungicides and 9 herbicides. A live check shows 19 active rows with AI on.
- Glycor and Killshot (glyphosate) were loaded but NOT activated. They stay `pending_approval` with AI off (reason below).
- Lancia was held and not loaded (reason below).
- The 11 bio products and 3 plant growth regulators in the catalogue were not loaded (reason below).
- Images: none linked yet. See "Images".

## How values were taken

Crops, composition, pack sizes and Coromandel's per-acre doses come from Coromandel's Crop Protection product catalogue, the PDF you supplied (also at `https://www.coromandel.biz/wp-content/uploads/2025/02/01_CPC_Product_Booklet-2-1.pdf`): fungicide pages 37-47 and herbicide pages 49-59.

Targets, doses, dilution water and waiting periods come from the CIB&RC "Major Uses of Pesticides" lists up to 31.03.2026 (Fungicides and Herbicides). They were read table by table and copied as printed. A crop-target pair is loaded only where it is both in the catalogue and in the CIB&RC entry.

Coromandel's per-acre dose is kept beside the registered per-hectare dose only when it is within 15% of it. When it is further off, it is recorded under `manufacturer_dose_conflicts`.

Where CIB&RC prints a dose with no unit, the unit is taken from the catalogue's own per-acre figure, but only where that figure matches it. Each such row has a note saying so. This is the same rule used for Optra FS in batch 10, and it applies to:
- Jatayu: groundnut and potato, kg;
- Glycor: litres;
- Shaurya: soybean, litres.

The builder (`build_batch.py`, local, not in a repo) gained an optional per-row unit, because Shaurya's CIB&RC entry prints soybean in litres and its other crops in ml. The batch 6, batch 7 and batch 10 SQL rebuilt with the changed builder is byte-for-byte identical to what was applied.

## Fungicides (10, all active)

| SKU | Composition | Crops loaded |
|---|---|---|
| COROMANDEL-AAROOSH | Propineb 70% WP | Apple, pomegranate, potato, chilli, tomato, grapes, rice |
| COROMANDEL-AGNI | Tricyclazole 75% WP | Rice |
| COROMANDEL-HEXASTOP | Thiophanate Methyl 70% WP | Papaya, apple, bottle gourd, grapes |
| COROMANDEL-JATAYU | Chlorothalonil 75% WP | Groundnut, potato |
| COROMANDEL-KAPENI | Carbendazim 12% + Mancozeb 63% WP | Rice, groundnut (spray and seed treatment), potato, tea, grapes, mango, chilli |
| COROMANDEL-MARLETT-M-45 | Mancozeb 75% WP | Wheat, maize, rice, jowar, potato, tomato, chilli, cauliflower, groundnut, grapes, guava, banana, apple, cumin |
| COROMANDEL-MAGNITE | Azoxystrobin 18.2% + Difenoconazole 11.4% SC | Wheat, tomato, rice, maize, chilli, cotton, turmeric, onion, sugarcane |
| COROMANDEL-ODIN | Dimethomorph 50% WP | Grapes, potato |
| COROMANDEL-PROPICRON | Propiconazole 25% EC | Wheat, rice, groundnut, tea, soybean, cotton |
| COROMANDEL-PROSPELL | Azoxystrobin 7% + Mancozeb 40% OS | Tomato |

## Herbicides (11: 9 active, 2 pending)

| SKU | Composition | Crops loaded | Status |
|---|---|---|---|
| COROMANDEL-FERVENT | Imazethapyr 10% SL | Soybean, groundnut | active |
| COROMANDEL-GAYAB | Atrazine 50% WP | Maize, sugarcane | active |
| COROMANDEL-GLYCOR | Glyphosate 41% SL | Tea, non-cropped area | pending |
| COROMANDEL-KILLSHOT | Glyphosate 71% SG (ammonium salt) | Tea and non-crop area | pending |
| COROMANDEL-LOTTERY | Tembotrione 34.4% SC | Maize | active |
| COROMANDEL-OFFICER | Bispyribac Sodium 20% + Pyrazosulfuron Ethyl 15% WDG | Rice | active |
| COROMANDEL-PILOT | Pretilachlor 50% EC | Transplanted rice | active |
| COROMANDEL-SHAURYA | Quizalofop Ethyl 5% EC | Soybean, cotton, groundnut, black gram, onion | active |
| COROMANDEL-WEEDAX | Paraquat Dichloride 24% SL | Tea, potato, cotton, rubber, coffee, rice, wheat, maize, grapes, apple, aquatic weeds | active (restricted) |
| COROMANDEL-SKIPPER | Clodinafop-Propargyl 15% WP | Wheat | active |
| COROMANDEL-XENGA | Pyrazosulfuron Ethyl 10% WP | Transplanted rice | active |

Crops not in the `crops` table, so `crop_value` is empty for those rows: tea, cumin, turmeric, rubber, coffee, non-cropped area and aquatic weeds.

## Points for your agronomy review

- **Glycor and Killshot are not active.** The Restriction on use of Glyphosate Order, 2022 (S.O. 5010(E), 21.10.2022) says no person shall use glyphosate except Pest Control Operators. The Delhi High Court stayed that order for three months in November 2022, and I did not confirm its status today. Both rows carry this in `usage_restrictions`. If you confirm the order is in force, they should stay off the farmer recommendations. Each can be activated with one UPDATE if you decide otherwise.
- **Weedax (paraquat)** is active with its restriction text ("License required - highly toxic herbicide"). This is the same handling as the restricted insecticides.
- **Dose conflicts.** In each case the registered CIB&RC dose is stored and Coromandel's figure is not used.
  - Officer on rice: the catalogue gives 60 g per acre (about 148 g per ha), and itself marks it "*Dosage under correction". The registered dose is 100 g per ha.
  - Xenga on transplanted rice: 80 g per acre (about 198 g per ha), against 100-150 g per ha registered.
  - Jatayu on groundnut: 350-600 g per acre (0.86-1.48 kg per ha). Only the lower end is within the registered 0.88-1.15 kg per ha.
- **Spray-concentration rows.** Aaroosh (apple, pomegranate, potato, chilli, tomato, grapes) and Magnite (all crops) are registered as a concentration in water, not a per-hectare amount. The catalogue's per-acre figures were not used, and each row says so.
- **Kapeni groundnut seed treatment.** CIB&RC prints 1.88 / 2.5 with no basis. The catalogue gives 2.5 g per kg seed. It is loaded with a note, the same way as Optra FS.
- **Claims not loaded** because CIB&RC does not register them: Kapeni on groundnut blast (only leaf spot is registered).

## Held and not loaded

- **Lancia** (Propineb 54.2% + Tricyclazole 15% WP): this combination is not in the CIB&RC fungicide list up to 31.03.2026.
- **Bio products (11):** Neemazal F, Neemazal T/S, Parry Indika, Avana, ABDA, ABDA Gold, ABDA Foliar, ABDA Drip, Parryneem, Spreadmax and Guard 5.
  - Four of them are azadirachtin (neem) insecticides. CIB&RC lists bio-pesticides separately, and that list is not among the sources yet.
  - The other seven are bio-stimulants, an adjuvant and neem cake. These are not pesticides, so there is no CIB&RC check for them.
- **Plant growth regulators (3):** Arithri, Fantac Plus and Platina. Arithri is a mycorrhizal product. Fantac Plus and Platina are described as L-cysteine biostimulants. None was matched to a CIB&RC entry.

## Images

All 70 product pages in the catalogue carry one pack photo. They were extracted from the PDF with their transparency kept, and checked by eye: every photo shows the product named on its page. That gives photos for 54 of the 58 loaded products:
- 33 insecticides (all of batch 10 except Toscee, Marvex, Prachand and Sicario GR, which are not in the catalogue);
- the 10 fungicides;
- the 11 herbicides.

They are small, 93-318 pixels wide, and were converted to WebP (largest 15 KB).

They are not stored yet. Coromandel's website blocks the import function, and this workspace cannot reach the Supabase project directly. So the photos can only reach the bucket if `catalogue-image-import` accepts the image bytes themselves. That change is written (v7, delivered with this report) but NOT deployed. It needs your approval.

## Pages it can affect

- **Farmer app:** product suggestions, the AI chat's product answers and the crop schedule can now offer the 19 active fungicides and herbicides for the crops and targets listed. Glycor and Killshot are not offered while pending.
- **Admin panel:** the master products list and product detail page (21 new rows, no images yet), and the Knowledge Sources list (21 new sources).
- **Tenant portal:** any product catalogue view that reads active `master_products`.
- **If the v7 image function is deployed:** only the catalogue image import changes. No page in the three apps calls this function.
