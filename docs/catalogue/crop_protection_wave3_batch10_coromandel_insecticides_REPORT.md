# Batch 10 - Coromandel insecticides (crop_protection_wave3_batch10_coromandel_insecticides_2026_12_09)

Repo: kisan-command-center-nexus (admin panel), branch SaaS-dashboard-3007. Database: shared Supabase project qfklkkzxemsbeniyugiz.

## Result

- 37 Coromandel insecticides were inserted live into `master_products` (company `coromandel-international`, product_type `pesticide`, category `insecticides`):
  - 36 sprayed or granule products, by `20261209010000_crop_protection_wave3_batch10_coromandel_insecticides_load.sql`. Their doses are per hectare.
  - 1 seed treatment, Optra FS, by `20261209010010_crop_protection_wave3_batch10_coromandel_insecticides_seed_treatment_load.sql`. Its doses are per kg of seed.
- 37 sources were inserted into `knowledge_sources`, one Coromandel product page or catalogue entry per product. The CIB&RC Major Uses (Insecticides) list was already there.
- The live rows match the rows that the same SQL produced on a local test database. The checksum over every inserted product column is identical for all 37 rows (e941e8446c3934f4c5c0e785502a8f84). The checksum over the 36 per-hectare rows alone also matches (a79f69383a6ec2df3ee4d280ebc12157).
- All 37 were activated by `20261209010020_crop_protection_wave3_batch10_coromandel_insecticides_activate.sql` (`status = 'active'`, `ai_recommendable = true`). A live check after the update shows 37 active rows with AI on.
- **Images: none linked (not met).** Coromandel's website shows pack images for only 8 of the loaded products: Toscee, Marvex, Prachand, Astra, Finio, Sicario GR, Mythri and Phendal. The other 29 appear only in the PDF catalogue. The image-import function asked for all 8, and every download came back HTTP 406. A test fetch from the database showed why: coromandel.biz refuses any request that does not identify itself as an ordinary web browser. It returned 406 to the function's own name and 200 only to a Chrome browser identity. Making the function pretend to be a browser would be getting around the site's bot block, so I did not do it. No image file was stored and no link SQL was written. The way forward is under "Images" below.
- 2 products were held and not loaded: Parryfos and Sicario SC (reasons below).

## How values were taken

Crops come from Coromandel's own material:
- the Crop Protection product catalogue PDF (`https://www.coromandel.biz/wp-content/uploads/2025/02/01_CPC_Product_Booklet-2-1.pdf`) for most products;
- the product page on coromandel.biz for Toscee, Marvex, Prachand, Sicario GR, Finio, Mythri and Phendal.

Pests, doses, dilution water, active ingredient and waiting period come word for word from CIB&RC "Major Uses of Pesticides (Insecticides) upto 31.03.2026". A crop-pest pair is loaded only where it is on both Coromandel's material and the CIB&RC entry.

Coromandel prints its doses per acre. The registered per-hectare value is the one stored. A Coromandel per-acre figure is kept next to it only when it is within 15% of the per-hectare value. When it is further off, it is recorded under `manufacturer_dose_conflicts` and not used.

## Products (37, all active)

| SKU | Composition | Crops loaded | Use rows |
|---|---|---|---|
| COROMANDEL-AJANTA | Profenofos 50% EC | Cotton, Soybean | 3 |
| COROMANDEL-AJANTA-SUPER | Profenofos 40% + Cypermethrin 4% EC | Cotton | 1 |
| COROMANDEL-ASTRA | Pymetrozine 50% WG | Rice | 1 |
| COROMANDEL-BENZER | Emamectin Benzoate 5% SG | Brinjal, Cabbage, Chilli, Cotton, Grapes, Okra, Red gram, Tea | 8 |
| COROMANDEL-CATCHH | Chlorpyrifos 50% + Cypermethrin 5% EC | Cotton, Rice | 2 |
| COROMANDEL-CYPERKILL | Cypermethrin 25% EC | Okra, Brinjal, Cotton | 4 |
| COROMANDEL-CYTHION | Malathion 50% EC | Cabbage, Rice | 2 |
| COROMANDEL-DINOCRON | Dinotefuran 20% SG | Cotton, Rice | 2 |
| COROMANDEL-ENDURER | Hexythiazox 5.45% EC | Apple, Chilli, Tea | 3 |
| COROMANDEL-FEROTIA | Diafenthiuron 50% WP | Brinjal, Cabbage, Cardamom, Chilli, Citrus, Cotton, Okra, Tomato, Watermelon | 10 |
| COROMANDEL-FEROTIA-GOLD | Diafenthiuron 50% WP | Brinjal, Cabbage, Cardamom, Chilli, Citrus, Cotton, Watermelon | 8 |
| COROMANDEL-FINIO | Diafenthiuron 25% + Pyriproxyfen 5% SE | Cotton | 1 |
| COROMANDEL-FORNAX-GR | Chlorantraniliprole 0.4% GR | Rice, Sugarcane | 2 |
| COROMANDEL-FORNAX-SC | Chlorantraniliprole 18.5% w/w SC | Bengal gram, Bitter gourd, Black gram, Brinjal, Cabbage, Chilli, Cotton, Groundnut, Maize, Okra, Pigeon pea, Rice, Soybean, Sugarcane, Tomato | 16 |
| COROMANDEL-INSAS | Spiromesifen 22.9% SC | Apple, Brinjal, Chilli, Cotton, Okra, Tea, Tomato | 7 |
| COROMANDEL-INTEGER | Chlorpyrifos 50% EC | Cotton, Rice | 2 |
| COROMANDEL-JOSH | Cartap Hydrochloride 50% SP | Rice | 1 |
| COROMANDEL-MAKEBA | Spinetoram 11.7% SC | Chilli, Cotton, Grapes, Maize | 5 |
| COROMANDEL-MARVEX | Emamectin Benzoate 2.2% + Permethrin 15.3% EC | Maize | 1 |
| COROMANDEL-MYTHRI | Fipronil 7% + Hexythiazox 2% SC | Chilli | 1 |
| COROMANDEL-NINJA | Buprofezin 25% SC | Chilli, Cotton, Grapes, Mango, Rice | 5 |
| COROMANDEL-OPTRA | Thiamethoxam 25% WG | Cotton, Rice | 2 |
| COROMANDEL-OPTRA-FS | Thiamethoxam 30% FS (seed treatment) | Chilli, Cotton, Maize, Okra, Sorghum, Soybean, Sunflower, Wheat | 8 |
| COROMANDEL-ORTAIN | Acephate 75% SP | Cotton, Rice, Safflower | 4 |
| COROMANDEL-PARRY-RATNA | Cartap Hydrochloride 4% G | Rice | 2 |
| COROMANDEL-PARRYMIDA | Imidacloprid 17.8% SL | Chilli, Cotton, Mango, Rice, Sugarcane | 5 |
| COROMANDEL-PERMASECT | Permethrin 25% EC | Cotton | 1 |
| COROMANDEL-PHENDAL | Phenthoate 50% EC | Groundnut, Rice | 2 |
| COROMANDEL-PIRANHA | Buprofezin 15% + Acephate 35% WP | Cotton, Okra, Rice | 3 |
| COROMANDEL-PRACHAND | Cyclaniliprole 10% DC | Rice | 1 |
| COROMANDEL-SALVO-GR | Fipronil 0.3% GR | Rice, Sugarcane | 2 |
| COROMANDEL-SALVO-SC | Fipronil 5% SC | Cabbage, Chilli, Cotton, Rice, Sugarcane | 5 |
| COROMANDEL-SCUBA | Acetamiprid 20% SP | Cotton | 2 |
| COROMANDEL-SICARIO-GR | Chlorantraniliprole 0.4% GR | Rice, Sugarcane | 2 |
| COROMANDEL-TOSCEE | Tolfenpyrad 15% EC | Cabbage, Chilli, Cotton, Cumin, Mango, Okra, Onion | 7 |
| COROMANDEL-TRISHUL | Chlorpyrifos 20% EC | Brinjal, Cotton, Groundnut, Mustard, Rice, Sugarcane | 10 |
| COROMANDEL-VICAVOLT | Imidacloprid 30.5% SC | Cotton, Rice | 2 |

Crops not in the `crops` table (so `crop_value` is empty for those use rows): tea, cardamom, citrus and cumin. Sorghum is mapped to `jowar`.

## Regulatory status

- **Restricted** in `chemical_regulatory_status` (8 products). Each has the restriction in `usage_restrictions`, the same as the 12 restricted products activated in earlier batches:
  - profenofos: Ajanta, Ajanta Super;
  - chlorpyrifos: Catchh, Integer, Trishul;
  - cypermethrin: Cyperkill;
  - acephate: Ortain, Piranha.
- **Watch list** (10 products), each with a `regulatory_note`:
  - dinotefuran: Dinocron;
  - fipronil: Mythri, Salvo GR, Salvo SC;
  - thiamethoxam: Optra, Optra FS;
  - imidacloprid: Parrymida, Vicavolt;
  - acetamiprid: Scuba.

## Points for your agronomy review

- **Dose conflicts.** In each case the registered CIB&RC dose was stored and Coromandel's figure was not used.
  - Josh on rice: the catalogue gives 400-800 g per acre (about 1000-2000 g per ha). The registered dose is 1000 g per ha.
  - Fornax SC on okra: the catalogue gives 40 ml per acre (about 100 ml per ha). The registered dose is 125 ml per ha.
- **Ortain on rice:** CIB&RC prints the formulation dose as "666 –100". It is loaded as printed, and the row carries a note saying so. It is most likely a misprint of 666-1000 g, but that is not stated anywhere, so nothing was changed. The catalogue's 266-400 g per acre was not used.
- **Optra FS seed basis.** CIB&RC prints its doses without a unit, under the remark "This is used as seed dresser". Coromandel's catalogue heads the same column "Doses (ml/kg of seeds)" with the same figures. The basis is therefore stated by the manufacturer, and Optra FS was activated.
  - The same CIB&RC rows (Thiamethoxam 30% FS) are behind UPL's Start Up Reno, which is still `pending_approval`. UPL's own leaflet heads that column "Dosage/HA". Coromandel's catalogue supports the per-kg-seed reading for the same registration, but I have not changed Reno. Activating it is your call.
- **Cythion:** the catalogue lists 19 crops, but CIB&RC registers Malathion 50% EC for only 2 of them (cabbage and rice). Only those 2 were loaded.
- **Claims not loaded because CIB&RC does not register them.** Each is recorded in the product's `manufacturer_claims_not_in_cibrc`. The main ones:
  - Phendal on cotton, black gram, green gram, gram and cardamom.
  - Trishul on cotton jassid and pink bollworm, and on tea.
  - Integer on rice leaf roller.
  - Piranha on cotton aphids.
  - Optra FS on rice.
- **Watermelon** was loaded for Ferotia and Ferotia Gold, and **apple** for Endurer and Insas, because CIB&RC registers those uses and Coromandel names those crops.

## Held (2) - not loaded

- **Parryfos** (Monocrotophos 36% SL): this strength is not in the CIB&RC list up to 31.03.2026 (only Monocrotophos 15% SG is), and `chemical_regulatory_status` marks monocrotophos as banned.
- **Sicario SC:** the product page names the active only as the brand "Rynaxypyr" (chlorantraniliprole) and gives no strength or formulation. No single CIB&RC entry can be matched, and guessing 18.5% SC would be an assumption.

## Images

8 products have an official image on coromandel.biz. They are listed below with the storage path each would use:

| SKU | Official image | Storage path |
|---|---|---|
| COROMANDEL-TOSCEE | https://www.coromandel.biz/wp-content/uploads/2025/03/Toscee.png | products/coromandel-international/coromandel-toscee.webp |
| COROMANDEL-MARVEX | https://www.coromandel.biz/wp-content/uploads/2025/03/Marvex.png | products/coromandel-international/coromandel-marvex.webp |
| COROMANDEL-PRACHAND | https://www.coromandel.biz/wp-content/uploads/2025/03/Prachand.png | products/coromandel-international/coromandel-prachand.webp |
| COROMANDEL-ASTRA | https://www.coromandel.biz/wp-content/uploads/2025/03/Astra.png | products/coromandel-international/coromandel-astra.webp |
| COROMANDEL-FINIO | https://www.coromandel.biz/wp-content/uploads/2025/03/Finio.png | products/coromandel-international/coromandel-finio.webp |
| COROMANDEL-SICARIO-GR | https://www.coromandel.biz/wp-content/uploads/2025/03/Sicario-Gr.png | products/coromandel-international/coromandel-sicario-gr.webp |
| COROMANDEL-MYTHRI | https://www.coromandel.biz/wp-content/uploads/2025/03/Mythri.png | products/coromandel-international/coromandel-mythri.webp |
| COROMANDEL-PHENDAL | https://www.coromandel.biz/wp-content/uploads/2025/03/Phendal.png | products/coromandel-international/coromandel-phendal.webp |

The simplest way to add them is to open each link in a browser, save the image, and upload it on that product's page in the admin panel. The admin panel's image upload converts it to WebP the same way the import function does.

## Pages it can affect

- **Farmer app:** product suggestions, the AI chat's product answers and the crop schedule can now offer these 37 insecticides for the crops and pests listed. For the 8 restricted products, the restriction text is on the row.
- **Admin panel:** the master products list and product detail page (37 new rows, no images yet), and the Knowledge Sources list (37 new sources).
- **Tenant portal:** any product catalogue view that reads active `master_products`.
