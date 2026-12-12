# Batch 7 - UPL herbicides (crop_protection_wave2_batch7_upl_herbicides_2026_12_08)

Repo: kisan-command-center-nexus (admin panel), branch SaaS-dashboard-3007. Database: shared Supabase project qfklkkzxemsbeniyugiz.

## Result

- 21 UPL herbicides were inserted live into `master_products` as `pending_approval` with `ai_recommendable = false`, product_type `herbicide`, category `herbicides`.
- 22 sources were inserted into `knowledge_sources`: the CIB&RC herbicides list (`CIBRC_MAJOR_USES_HERBICIDES_2026_03_31`) and one UPL product page per product.
- The live rows match the rows the same SQL produced on a fresh local test database: the checksum over every inserted column is identical (a61629eb4914d233bd93424feae52734, 21 rows). The SQL was run twice locally; the second run inserted nothing.
- All 21 have a pack image: WebP fitted inside 1200 x 1200, 33-163 KB each, stored by catalogue-image-import v4 and linked by `20261208200010_crop_protection_wave2_batch7_upl_herbicides_image_link.sql`.
- None of the active ingredients is listed in `chemical_regulatory_status`.

## How values were taken

Crops come from the UPL India product page (`https://www.upl-ltd.com/in/crop-protection/herbicide/<name>`). Target weeds, dose, dilution water, active ingredient per ha and waiting period come word for word from CIB&RC "Major Uses of Pesticides (Herbicides) upto 31.03.2026". UPL's per-acre dose is kept only where the page says "per acre" and it is within 15% of the registered per-ha dose. Every per-acre dose UPL states agreed with the registered dose; there are no dose conflicts in this batch.

## Products (21)

UPL-AJYA, UPL-AMICUS, UPL-BRUCIA, UPL-CENTURION-EZ, UPL-DOST, UPL-DOST-SUPER, UPL-EMPEZER, UPL-EROS-GOLD, UPL-FASCINATE-FLASH, UPL-JHATKA, UPL-KAROBIZ, UPL-LAGAAM, UPL-NEOZIN, UPL-RICEBEAUX, UPL-SAATHI, UPL-SHAGUN-21-11, UPL-SPRUCE, UPL-STRIDER, UPL-SWEEP-POWER, UPL-TOTAL, UPL-VESTA.

## Points for your agronomy review

- Spruce (Pyroxasulfone 85% WG): CIB&RC prints the formulation dose as "150 ml" per ha although the product is a granule; UPL gives 60 g per acre (about 148 g per ha). The CIB&RC text is loaded as printed, with a note on each row.
- Empezer: UPL says "Rice"; CIB&RC registers Propanil 80% DF for direct seeded rice only. Only the direct seeded rice use is loaded.
- Dost on rice: CIB&RC prints no waiting period for the rice row; it is recorded as "not printed".
- Saathi ("40-60 g"), Strider ("80 ml") and Neozin ("Maize 400 - 800 g"): the UPL page does not say per acre, so those figures are not used as doses; only the registered per-ha doses are loaded.
- Karobiz (Topramezone 336 g/l w/v SC): the strength is given in g/l, so the active ingredient percentage is left empty rather than converted.
- Crop not in the `crops` table (left without a crop value): Tea (Fascinate Flash, Sweep Power).
- Registered uses that the UPL page does not claim are listed per product in `cibrc_uses_not_claimed_by_brand` and are not loaded (for example Dost Super on groundnut, mustard and cumin; Shagun 21-11 on potato and tomato).

## Held (5) - not loaded

- Attack (Atrazine 50% WP): the UPL page names no crop, dose or pack size.
- Eros (Pretilachlor 6% + Pyrazosulfuron ethyl 0.15%): the formulation is not stated.
- Iris (Sodium Acifluorfen 16.5% + Clodinafop Propargyl 8% EC): not in the CIB&RC herbicides list.
- Oorja (Chlorpropham 50% HN): a potato sprout suppressant for cold stores, not a weed herbicide; not in the CIB&RC herbicides list.
- Triskele (2,4-D Sodium Salt + Metribuzin + Pyrazosulfuron-Ethyl WG): the page has no composition section and states no units.

## Builder change (scripts, not live)

`build_batch.py` now also splits weed lists on semicolons and drops group labels such as "Grasses:", "Broad Leaf Weeds:" and "Sedges:" when it fills `pest_targets`. Only Ricebeaux's list is affected; no earlier batch has such labels.
