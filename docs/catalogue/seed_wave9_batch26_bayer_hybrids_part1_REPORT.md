# Bayer CropScience India seeds, part 1 (batch 26, 2026-12-12)

## Result

- **91 Bayer seed varieties are ready to load.** They come from the 140 Bayer seed product pages already saved. 90 are activated by the activate file.
- **Broccoli Chevalier stays pending.** The crops table has no broccoli row, so it cannot be linked to a crop.
- **278 more Bayer seed pages are not fetched yet.** These are the varieties from Dolares to Zoha, including the Xellano and SV vegetable lines. This workspace's network still refuses `www.bayercropscience.in`, and Firecrawl has 144 credits left against about 257 needed. Part 2 will be built the same way once the pages can be read.
- **All files were run twice on a local copy.**
  - The first run inserted 1 source, 91 varieties, 90 crop links and 140 source pages, and the activate file switched 90 varieties on.
  - The second run changed nothing.
  - Every image file ran without error inside a rolled-back transaction.
- **Checks against the live database (read-only):**
  - None of the 91 SKUs or names exists there yet.
  - All 12 crops used have a row in the crops table.

## What is loaded

| Crop on Bayer's page | Crop in your table | Varieties |
|---|---|---|
| Corn (DEKALB) | maize | 33 |
| Rice (Arize) | rice | 21 |
| Tomato (Seminis) | tomato | 21 |
| Cabbage | cabbage | 3 |
| Watermelon | watermelon | 3 |
| Bittergourd | bitter_gourd | 2 |
| Cauliflower | cauliflower | 2 |
| Ridge Gourd | ridge_gourd | 1 |
| Sweet Pepper | capsicum | 1 |
| Chilli | chilli | 1 |
| Cucumber | cucumber | 1 |
| Onion | onion | 1 |
| Broccoli | none (held) | 1 |

## How each column is filled

| Column | Rule |
|---|---|
| Product | One product per variety. 33 varieties have two or more Bayer pages, one per region or sowing window. They are one product, with all states joined, and each page's own states, sowing window, seed rate, spacing, season, duration and pack sizes kept in `metadata.manufacturer_pages`. Bayer's Hindi-named page "अमोघा" is merged into Ridge Gourd Amogha, because its feature list is identical word for word. |
| Name | The crop's name from the crops table, then the variety name as printed, e.g. "Rice Arize 6444 Gold". |
| `label_hi` / `label_mr` | The crop's first local word from the crops table, then the variety name in Latin letters, the same way earlier loads wrote codes such as "पत्ता गोभी KGMR-1". |
| Brand | DEKALB, Arize or Seminis, only where the page prints it. |
| States | States as printed, matched to the states table. The old union-territory names "Dadra and Nagar Haveli" and "Daman and Diu" map to the merged union territory. Every printed state matched. |
| Maturity days | Filled for 48 varieties, only from a range counted from sowing: the page's Duration block (e.g. "Medium 131–140 Days"), "N to M days after sowing", or "crop duration is N–M days", and only where every page of the variety agrees. Days to first harvest, picking, after-transplanting figures and one-sided classes such as "Early < 120 Days" are kept as text only, because the crop schedule reads these columns. |
| Seed rate | Filled for 39 varieties, only from a single per-acre value in kg or g (e.g. "6 Kg/acre", "30 g / acre" = 0.03 kg). Ranges and figures with no area stay as printed text. |
| Season | Filled where every page prints the same season. `recommended_season` lists every printed season. |
| Variety class | `hybrid` for 28 varieties, only where the variety's own page says hybrid. Left empty for the rest. |
| Description | Bayer's printed features and product proposition, labelled as Bayer's, plus the states. |
| Pack sizes | As printed. |
| Images | 87 varieties have a pack photo on their page. Four have none: Bitter Gourd Abishek, Cabbage Amphion, Cabbage Diamond Express and Cabbage Disha. |
| Source | One `knowledge_sources` row (`BAYER_INDIA_SEED_PRODUCT_PAGES`), plus each page URL in `variety_source_references` (140 rows). |

## Files, in run order (repo kisan-command-center-nexus)

| Order | File | What it does |
|---|---|---|
| 1 | `20261212140000_seed_wave9_batch26_bayer_hybrids_part1_load.sql` | Inserts the source, the 91 varieties (pending), their crop links and their source pages |
| 2 | `20261212140100` … `20261212140180` `_images_upload_part1` to `part9` | Bayer pack photos go into the product-images bucket (10 per part) |
| 3 | `20261212140200_seed_wave9_batch26_bayer_hybrids_part1_activate.sql` | Activates the 90 varieties linked to a crop |
| 4 | `20261212140300_seed_wave9_batch26_bayer_hybrids_part1_images_link.sql` | Links each stored photo to its variety. Run it within a few hours of the upload parts. |

Nothing is deleted. Every file is safe to run twice.

## Pages and features this can affect (please check after running)

- **Farmer app, crop variety picker and variety detail sheet:** the 90 varieties appear under maize, rice, tomato and the other crops, filtered by the land's state. The detail sheet shows the brand, description, states and seed rate.
- **Crop schedule (ai-smart-schedule):** when a farmer picks one of these varieties, the 48 with maturity days give the schedule its catalogue duration. For the rest, the schedule uses its normal crop data.
- **Tenant portal, master product picker:** shows the 90 active varieties.
- **AI chat product suggestions:** the 90 can be suggested (active with AI on).
- **SaaS admin Master Products page:** shows all 91.

## Read-only check after running

```sql
SELECT metadata->>'load_batch' AS batch, count(*) AS n, count(*) FILTER (WHERE status='active') AS active,
       md5(string_agg(sku||'|'||replace(description,chr(13),'')||'|'||coalesce(maturity_days_min::text,'')||'-'||coalesce(maturity_days_max::text,'')||'|'||coalesce(seed_rate_kg_per_acre::text,'')||'|'||array_to_string(state_suitability,','), '#' ORDER BY sku)) AS checksum
FROM public.master_products WHERE metadata->>'load_batch' LIKE 'seed_wave9%' GROUP BY 1;
```

Expected result, from the local run: 91 varieties, 90 active, checksum `13eb90979b2a696f067d72fef3a6077c`.
