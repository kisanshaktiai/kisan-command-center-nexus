# Bayer CropScience India: unit correction and activation (2026-12-12)

## Result

- All 14 products in your list are corrected and activated by file 1: Bicota, Yeoval, Gaucho, Reatis, Folicur, Profiler, Emesto Prime, EverGol Xtend, Council Activ, Council Prime, Guletta DSR, Mateno More, Whip Super and Egnitus.
- File 2 is optional. It applies the same rule to Momiji (activated) and Alion Plus (unit fixed, still held for glyphosate).
- Both files were run twice on a local copy of the live rows. On the second run file 1 changed 0 rows. File 2 rewrote only Alion Plus, with the same values, because Alion Plus stays pending.
- After both files, every changed row matches the corrected data exactly. The result is 46 of the 47 Bayer products active; only Alion Plus is still pending.
- Before building, the 16 live pending rows were read from the live database. Their text, crops, targets and label claims match the local copy exactly.

## How each unit was set

Your rule: a liquid formulation is dosed in ml or litres, and a solid one in g or kg. I then checked every value: product quantity × strength must give the active ingredient that CIB&RC prints on the same row. That check is written into each dosage line.

| Product | Form | Unit loaded | Check |
|---|---|---|---|
| Bicota, Yeoval | GR (solid) | kg per ha | 10 kg × 0.4% = 40 g tetraniliprole and 10 kg × 0.6% = 60 g fipronil, as printed for rice |
| Folicur | EC (liquid) | litres per ha (onion, soybean); ml (black gram) | The entry's own chilli row prints 0.500 lit for 0.125 kg (0.25 kg per litre). So 0.625 L gives 0.1563 kg and 750 ml gives 187.5 g, as printed |
| Profiler | WG (solid) | kg per ha | 2.25 kg × 4.44% = 99.9 g and × 66.67% = 1500 g, as printed |
| Council Activ | WG (solid) | g per ha | 225 g × 20% = 45 g and × 10% = 22.5 g, as printed |
| Council Prime | SC (liquid) | ml per ha | 50 g in 250 ml is 200 g per litre, normal for an 18.52% w/w SC. Read as litres, it would be 1000 times too weak |
| Guletta DSR | DF (solid) | g per ha | 62.5 g × 40% = 25 g, as printed |
| Mateno More | SC (liquid) | ml per ha | 1006 g in 1750 ml is 575 g per litre, normal for a 47.14% w/w SC |
| Whip Super | EC (liquid) | ml per ha | 875 ml × 9% w/v = 78.75 g, as printed |
| Egnitus | SC (liquid) | ml per ha | 4.40 + 17.60 g in 200 ml is 22 + 88 g per litre, normal for a 2.10% + 8.40% w/w SC |
| Gaucho | FS (liquid) | ml per 100 kg of seed | The entry heading prints "per 100 kg of seeds". 500 ml × 600 g/L = 300 g, as printed |
| Reatis | FS (liquid) | ml per kg of seed | 7.5 ml × 480 g/L = 3.6 g. A published maize study (Pesticide Research Journal 32(2):270–276, 2020) gives 3.6 g a.i. per kg of seed as the recommended dose |
| Emesto Prime | FS (liquid) | dip: 83 ml in 100 litres of water | 0.083% product = 0.02% penflufen, as printed. 800 kg of tubers dipped for 10 minutes, as printed |
| EverGol Xtend | FS (liquid) | ml per 100 kg of seed | 80 ml × 154 g/L = 12.32 g, as printed. Bayer's own labels for the same formulation (Australia: 65 mL per 100 kg of seed; US EPA: 5–10 g a.i. per 100 kg of seed) use per 100 kg of seed |
| Momiji (file 2) | WG (solid) | g per ha | CIB&RC prints "150 ml". 150 g × 85% = 127.5 g, exactly the printed a.i. |
| Alion Plus (file 2) | SC (liquid) | ml per ha | 2500 ml × 2% w/v = 50 g and × 40% w/v = 1000 g, as printed |

One change to the crops: Gaucho loses five crops. CIB&RC's Gaucho entry also lists maize, potato, rice, wheat and Bengal gram. Their figures (1.0, 0.0175, 0.25, 0.35, 0.25) are 100 to 1000 times smaller than the other rows under the same "per 100 kg of seeds" heading, so their seed quantity cannot be read from the entry. Those five crops are taken out of Gaucho's crop and pest lists and recorded in metadata as not loaded. Gaucho stays active for cotton, okra, sunflower, sorghum, pearl millet and soybean.

## Files

| File | What it does |
|---|---|
| `20261212110000_bayer_unit_rule_update_and_activate.sql` | Corrects and activates the 14 products |
| `20261212110100_bayer_momiji_alion_plus_unit_update.sql` | Optional. Corrects and activates Momiji; corrects Alion Plus and keeps it pending |

How the files behave:
- Each UPDATE changes one product, and only while it is still `pending_approval`.
- Image data and other keys already on the live rows are kept; only the changed keys are merged in.
- Nothing is deleted.

## Pages and features this can affect (please check after running)

- **AI chat product suggestions:** the 14 products (15 with file 2) become suggestible, because they are now active with AI on. Gaucho is suggested only for its six remaining crops.
- **Tenant portal, master product picker:** these products now appear, because it lists active rows.
- **SaaS admin, Master Products page:** the products show as active, with the new dose text and dose unit.
- **Farmer app shop:** no change until a tenant adds one of these products to its catalogue.

## Read-only check after running

The query is at the end of each file. Expected checksums, from the local run:

| Batch | Products | Active | Checksum after file 1 only | After files 1 and 2 |
|---|---|---|---|---|
| 22 (insecticides) | 24 | 24 | `31748580380a03d09aa19403f57b0979` | same |
| 23 (fungicides) | 9 | 9 | `2b04c52acbef204f514afa732bdba522` | same |
| 24 (herbicides) | 11 | 9, or 10 after file 2 | `98fd538d27c66581bc900aa894d7221c` | `c7eabe5c93942582f27be372ddd7caf3` |
| 25 (PGR) | 3 | 3 | `ef8c37753f775352011034f33f1e7e1c` | same |
