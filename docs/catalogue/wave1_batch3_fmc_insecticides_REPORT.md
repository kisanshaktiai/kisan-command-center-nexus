# Wave 1 (insecticides), batch 3: FMC India brand insecticides

Date: 2026-12-08. Load batch tag: `insecticide_wave1_batch3_fmc_2026_12_08`.

## Done-criteria

- **Company:** met. FMC was not in `master_companies`, so the SQL adds it once, keyed on slug `fmc-india`. The row reads: FMC India Private Limited, manufacturer, Mumbai, website ag.fmc.com/in/en. The name and registered office (Bandra Kurla Complex, Mumbai) are copied from FMC's own Coragen label. The row loads with status `pending` so you can review it. No founder, PAN or GST is filled.
- **Products:** met for 11 products. Each has company, category (`insecticides`), type (`pesticide`), SKU and name.
  - The composition and the list of crops come from FMC's own product page.
  - For every crop FMC lists, each registered CIB&RC row of that formulation for that crop is loaded with its dose, water volume and waiting period.
  - A crop FMC lists that CIB&RC does not register for the formulation is not loaded. Only one such case came up: Chemdoot on soybean.
- **Independent check:** met.
  - A fresh-context checker re-read the sources for Coragen, Benevia, Levana, Durmet, Chemdoot and the company row.
  - It found no wrong value, but two registered rows had been left out: Coragen's Red Gram line and Levana's rice-nursery drench. Both are now loaded.
  - Chemdoot's soybean claim, which CIB&RC doesn't register, is now recorded in the row's metadata.
- **Arithmetic check:** met. Every per-hectare row passed the check that product dose × % active ingredient equals the a.i. dose. Six rows printed as concentrations, per-kg-seed or litres per ha were checked by eye.
- **Images:** not met. FMC's pages carry banner artwork rather than clear pack photos, and the browser I used to look at images is not connected now. Images follow in a separate step.
- **Pack sizes:** left empty. FMC's pages don't publish them.
- **Idempotent SQL:** met. All three batches ran together twice, in order, on the local PostgreSQL 16 copy of the live table definitions. There were no errors and no duplicates: 3 companies, 30 products and 31 sources. This was re-run after the two added rows.

## Products loaded (all `pending_approval`, `ai_recommendable = false`)

- **Coragen (Chlorantraniliprole 18.5% w/w SC):** 16 crops and 18 registered rows.
  - CIB&RC lists "Pigeon pea" (500–750 L water, 29 days) and "Red Gram" (500 L, 22 days) as two lines for the same crop. Both are loaded, because FMC's own label names the crop "Pigeonpea (Redgram)".
- **Benevia (Cyantraniliprole 10.26% OD):** 12 crops. Gherkin has no row in the crops table, so it is kept in the label claims only.
- **Ferterra (Chlorantraniliprole 0.4% GR):** rice 10 kg/ha (53 days) and sugarcane 18.75 kg/ha (147 days), both broadcast.
- **Marshal (Carbosulfan 25% EC):** rice, chilli, cumin, brinjal, cotton. Cumin is not in the crops table.
- **Corprima (Chlorantraniliprole 35% WDG):** okra 71 g/ha and tomato 86 g/ha.
- **Levana (Thiamethoxam 25% WG):** rice, cotton, okra, wheat, tea, potato (foliar and soil drench), and the rice-nursery soil drench (2000 g/ha, 86 days). Thiamethoxam is on the watch list in your regulatory table.
- **Brigade Power (Propargite 50% + Bifenthrin 5% SE):** okra and tomato, 1100–1150 ml/ha, 5 days.
- **Chemdoot (Emamectin benzoate 5% SG):** cotton, okra, cabbage, chilli, brinjal, red gram.
- **Durmet (Chlorpyrifos 20% EC):** rice, cotton, brinjal, apple, sugarcane, wheat.
  - **Restricted:** chlorpyrifos is restricted in your regulatory table.
  - The CIB&RC list gives no waiting period for any chlorpyrifos 20% EC use. The rows say "not given in source"; no number was filled in.
- **Eltra (Pymetrozine 50% WG):** rice, brown plant hopper, 300 g/ha, 19 days.
- **Nurocombi (Chlorpyrifos 50% + Cypermethrin 5% EC):** cotton and rice, 15 days.
  - **Restricted:** both ingredients are restricted in your regulatory table.

## Held back

- **Resonex:** FMC's page doesn't state the active ingredient or its percentage.

## Order to run

Run `20261208140000_insecticide_wave1_batch3_fmc_load.sql` in the SQL editor, after batches 1 and 2. It adds the FMC company row first, then the products, and its last statement lists the 11 rows.
