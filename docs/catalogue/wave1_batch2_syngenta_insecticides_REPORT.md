# Wave 1 (insecticides), batch 2: Syngenta India brand insecticides

Date: 2026-12-08. Load batch tag: `insecticide_wave1_batch2_syngenta_2026_12_08`.

## Done-criteria

- **Company:** met. Syngenta India already exists once in `master_companies` (slug `syngenta-india`). No company row is added or changed.
- **Products:** met for the 4 products loaded. Each has company, category (`insecticides`), type (`pesticide`), SKU and name.
  - Chess, Ampligo and Polytrin-C take their crop, pest, dose and waiting-period values from Syngenta's own label leaflet, which I rendered and read. Every row also matches CIB&RC.
  - Minecto Xtra has no label available. It carries only the CIB&RC row for the crop that Syngenta's brand page names (rice).
- **Images:** not met yet. No image is in this batch, because none could be checked by eye.
  - The browser on your computer disconnected from this session.
  - Syngenta's own pages show mostly brand logos, not pack photos.
  - Images will be added in a separate step, with the same upload-script and link-SQL pattern as batch 1.
- **Idempotent SQL:** met. The load SQL ran twice, after batch 1, on the local PostgreSQL 16 copy of the live table definitions. There were no errors and no duplicates (4 products added; the shared CIB&RC source row was not inserted twice).
- **Independent check:** met. The fresh-context checker found no value mismatches in any of the 4 rows. It flagged one wording problem: Minecto Xtra's source was described as a label. That is now fixed. Its source is recorded as the product page plus CIB&RC.

## Products loaded (all `pending_approval`, `ai_recommendable = false`)

- **Chess (Pymetrozine 50% WG)**
  - Rice, brown plant hopper: 300 of product per ha, 19 days.
  - Registration CIR-1547/2014(347), from the Syngenta product page.
  - The label prints the dose unit as "(ml)" although Chess is a WG. This is recorded as printed.
- **Ampligo (Lambda-cyhalothrin 4.6% + Chlorantraniliprole 9.3% ZC):** 6 label uses.
  - Pigeon pea, cotton, brinjal, rice, soybean, okra.
  - Syngenta's per-acre doses on its brand page agree with the label.
- **Polytrin-C (Profenofos 40% + Cypermethrin 4% EC)**
  - Cotton, bollworm complex: 1000–1500 ml per ha, 14 days.
  - Registration CIR-21,776/95, from the product page.
  - **Restricted:** your `chemical_regulatory_status` lists both ingredients as restricted. This is written into `usage_restrictions` and the row's metadata. The product page gives the class of danger as Poison (highly toxic).
- **Minecto Xtra (Cyantraniliprole 16.9% + Lufenuron 16.9% SC)**
  - Rice, stem borer and leaf folder: 50 ml per ha, 39 days (from CIB&RC).
  - The brand page dose of 20 ml/acre agrees.

## Held back

- **Simodis** and **Vestoria Pro:** their crops and doses are only in label leaflets of about 14 MB, which the fetch tool could not return. A text read also timed out.
- **Evicent:** no Syngenta page states its active ingredients, and its leaflet could not be fetched.
- **Polo:** the page has no crop claims and no leaflet.

## Left out on purpose (not farm insecticides)

- **Household and public-health products:** Demand 2.5 CS, Icon 10 WP, Acrenzel WDG, Acugard 10 EC.
- **Building termite control:** Zevictra TC, Exsectra 3EC.
- **Rodenticide:** Klerat WB.
- **Seed treatments** (Cruiser, Fortenza Duo, Vibrance XL) are left for a seed-treatment group of their own.

## Order to run

Run `20261208130000_insecticide_wave1_batch2_syngenta_load.sql` in the SQL editor, after batch 1's load file. Its last statement lists the 4 rows.
