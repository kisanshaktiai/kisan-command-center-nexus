# Wave 1 (insecticides), batch 4: PI Industries brand products

Date: 2026-12-08. Load batch tag: `insecticide_wave1_batch4_pi_2026_12_08`.

## Done-criteria

- **Company:** met. PI Industries already exists in `master_companies` (slug `pi-industries`, id `8d32d417-b670-4854-b5e9-68929cc6e902`) with no products. No company row is added.
- **Products:** met for 17 of the 22 products on PI's insecticide list.
  - The composition and crop list come from each product's PI page.
  - For every crop PI names, each CIB&RC row for that formulation and crop is loaded with its dose, water volume and waiting period. The pest text is copied word for word from CIB&RC.
  - Sixteen products go to category `insecticides`. Taurus (fluopyram) is a nematicide, so it goes to the existing `nematicides` category.
- **Independent check:** met.
  - A fresh-context checker re-scraped the pages for CARINA, COLT, FOSMITE, MAXIMA, SIMBAA, Sukhee and Taurus and compared every row with CIB&RC. It found no wrong value and no missing crop.
  - It found one wrong held reason. I had written that Dinoace's combination is not in CIB&RC; it is (line 3623). My search missed it because a page-break character sits in front of that header line.
  - Dinoace is still held, now for the real reason (see below). The other held reasons were confirmed as true.
  - I re-ran the search with page breaks removed for every product held in batches 1–3. No other held reason changes.
- **Arithmetic check:** met. Every row was checked: product dose × % active ingredient against the a.i. dose. Three rows are off, and each one carries a note:
  - **FOSMITE chilli:** CIB&RC prints "75 –1000" g a.i. 1500–2000 ml of a 50% EC is 750–1000 g, which is what the PI page says. The value is kept as CIB&RC prints it.
  - **SIMBAA tea:** CIB&RC and the PI page both print 430–612 g a.i. with 750–1250 ml. 1250 ml of a 57% EC is about 712 g. Both figures are kept as printed, for your review.
  - **Taurus:** the 34.48% is by weight (w/w), so ml × % does not give the a.i. dose directly. CIB&RC pairs 500 g a.i. with 1250 ml.
  - Sukhee shows a steady 4.6% gap for the same weight-versus-volume reason. Its own page says 240 g per litre, which closes the gap exactly.
  - Cosko GR's per-acre doses (4 kg rice, 7.5 kg sugarcane) agree with the per-hectare doses, so they are kept.
- **Pack sizes:** met. They are copied from each PI page. SIMBAA's "250 g", listed among its ml packs, is left out as a likely page error.
- **Images:** not met. The image step is separate, as for batches 2 and 3, because the images need checking by eye. One thing to watch: CARINA's page uses an image file named `Carvint-3.jpg`, so it may be the wrong pack shot.
- **Idempotent SQL:** met. All four batches ran together twice, in order, on the local PostgreSQL 16 copy of the live table definitions. There were no errors and no duplicates: Dhanuka 15 (14 new plus 1 existing), Syngenta 4, FMC 11, PI 17, and 48 knowledge sources.

## Products loaded (all `pending_approval`, `ai_recommendable = false`)

- **Brofreya (Broflanilide 20% SC):** brinjal, cabbage, chilli, okra and maize. Each is 125 ml/ha. The waiting period is 1 day, and 29 days for maize.
- **CARINA (Profenofos 50% EC):** cotton (bollworm 1500–2000 ml; sucking pests 1000 ml; 15 days) and soybean (1000 ml, 40 days).
  - **Restricted:** profenofos.
- **CARVINT (Flometoquin 10% SC):** cabbage and chilli, 750–1000 ml/ha, 10 days.
  - The PI page also names cauliflower, but CIB&RC registers cabbage only, so cauliflower is not loaded.
  - The page's "Common Name" field shows the brand. The chemical name is taken from the page's own introduction.
- **Claret (Dinotefuran 5% + Ethion 50% EC):** rice, 1000 ml/ha, 33 days.
  - **Restricted:** ethion. **Watch list:** dinotefuran.
- **COLFOS (Ethion 40% + Cypermethrin 5% EC):** cotton, American boll worm, 1000 ml/ha, 15 days.
  - **Restricted:** both ingredients.
- **COLT (Cypermethrin 25% EC):** cotton, okra and brinjal.
  - For brinjal shoot and fruit borer, the PI page prints 550–760 ml/ha. CIB&RC registers 150–200 ml, which is loaded; the difference is recorded in the row.
  - **Restricted:** cypermethrin.
- **COSKO GR (Chlorantraniliprole 0.4% GR):** rice 10 kg/ha (53 days) and sugarcane 18.75 kg/ha (147 days), both broadcast.
- **Distruptor (Dinotefuran 15% + Pymetrozine 45% WG):** rice, 333 g/ha, 24 days.
  - The PI page also names leaf folder, which CIB&RC does not register for this product, so it is not loaded.
- **Dorito (Diafenthiuron 48% + Dinotefuran 8% WG):** cotton (43 days) and brinjal (3 days), 625 g/ha.
- **FOSMITE (Ethion 50% EC):** tea, cotton, chilli, gram, pigeon pea and soybean.
  - The PI page gives chilli a 25-day waiting period; CIB&RC gives 05, which is loaded.
  - Tea has no row in the crops table, so it is kept in the label claims only.
  - **Restricted:** ethion.
- **KEEFUN (Tolfenpyrad 15% EC):** cabbage, okra, cotton, chilli, mango, cumin and onion, each at 1000 ml/ha. Cumin is not in the crops table.
- **MAXIMA (Thiamethoxam 25% WG):** 12 registered rows over rice, cotton, okra, mango, wheat, mustard, tomato, brinjal, tea and potato.
  - Potato has two rows: foliar spray and soil drench.
  - The PI page prints 50 g a.i. for cotton sucking pests; CIB&RC registers 25 g a.i. (100 g of product), which is loaded.
  - **Watch list:** thiamethoxam.
- **Osheen (Dinotefuran 20% SG):** paddy (150–200 g/ha, 21 days) and cotton (125–150 g/ha, 15 days).
- **ROKET (Profenofos 40% + Cypermethrin 4% EC):** cotton bollworm complex, 1000–1500 ml/ha, 14 days.
  - **Restricted:** both ingredients.
- **SIMBAA (Propargite 57% EC):** tea, chilli, apple (5–10 ml per tree) and brinjal. It is described as an acaricide.
- **Sukhee (Spiromesifen 22.9% SC):** cotton, tea, tomato, brinjal, okra, chilli and apple.
- **Taurus (Fluopyram 34.48% w/w SC):** tomato root-knot nematode, 1250 ml/ha as one application, 5 days.
  - It loads in the `nematicides` category.

## Held back (5)

- **Dinoace (Dinotefuran 4% + Acephate 50% SG):**
  - CIB&RC registers the combination, but its rows do not add up. Rice is printed as 35 + 400 g a.i. with 500 g of product, and cotton as 22 + 275 g a.i. with 880 g.
  - 880 g of this product gives 35 + 440 g a.i., and 550 g gives 22 + 275 g, so the product doses look swapped between the two crops. The PI page prints the same pairing.
  - Loading it would mean picking a dose, so it is not loaded.
  - Also, the acephate entry in `chemical_regulatory_status` gives a 21-day cotton waiting period, while this CIB&RC row gives 10 days. Please check that.
- **Osheen Ultra:** the page names no active ingredient (only "70% WG"). CIB&RC has a Dinotefuran 70% WG with matching doses, but the chemical name was not filled in from that match.
- **PB Knot:** a pink-bollworm pheromone dispenser. It is not a CIB&RC insecticide entry, and its page shows another product's formulation line.
- **VIBRANT (Thiocyclam Hydrogen Oxalate 4% GR):** this formulation is not in the CIB&RC list up to 31.03.2026, so its dose cannot be checked.
- **SNAILKILL (Metaldehyde 2.5% Pellet):** a molluscicide, not an insecticide. The page gives no per-hectare dose, and CIB&RC lists a 2.5% dust, not a pellet. It fits a future molluscicide or rodenticide category step.

## Builder change

`build_batch.py` now reads an optional `category_slug` per product, defaulting to `insecticides`, so Taurus can go to `nematicides`. It also adds dinotefuran to the watch-list note, because `chemical_regulatory_status` lists it as `watch_list`. The SQL files already delivered for batches 1–3 are not regenerated, so they are unchanged.

## Order to run

Run `20261208150000_insecticide_wave1_batch4_pi_load.sql` in the SQL editor after batches 1–3; it does not depend on them. Its last statement lists the 17 new rows.
