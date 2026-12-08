# Cross-repo audit: master companies, products and categories (wave 1 insecticide batches 1–4)

Date: 2026-12-08. Read-only audit. No code, no database row and no function was changed.

Code read:
- Admin panel `kisan-command-center-nexus`, branch `SaaS-dashboard-3007`, commit `3909ab5`.
- Tenant portal `kisanshaktiai-tenant-dash`, branch `local-update-1208`, commit `d4773f7`.
- Farmer app `kisanshakti-ai-v1`, branch `living-farm-ui`, commit `5af0b4b`.

The live database `qfklkkzxemsbeniyugiz` was checked with read-only queries.

## Verdict

The four batch SQL files fit the database and how each codebase reads the data. They are safe to run as written. Two things must change around them, and neither is a change to the SQL:

1. Approving the rows through the admin product **Edit** form today would erase data from them.
2. The tenant portal lets a tenant import products that are still `pending_approval`.

The file locations also change. These SQL files belong to the admin panel repo, not the farmer app.

## Who does what (confirmed in code and database policies)

**Admin panel: the only writer of master data.**
- `src/pages/super-admin/MasterProducts.tsx`, `MasterCompanies.tsx` and `ProductCategories.tsx` insert, update and delete the three tables.
- Row-level security allows writes only for `super_admin` and `platform_admin` in `admin_users`, and for the service role.

**Tenant portal: reads master data and copies it into its own table.**
- It reads the three tables in `src/services/MasterDataService.ts`.
- A tenant's own products live in its `products` table, with `tenant_id` set.
- Importing from the master catalogue (`src/services/ProductImportService.ts`, around line 305) copies a master row into `products` with `master_product_id` set.
- The tenant portal never writes to the master tables.

**Farmer app: reader only.**
- The AI chat (`supabase/functions/ai-agriculture-chat/agents/product-repository.ts`, `market-product-lookup.ts`) and the schedule engine read `master_products`.
- They only read rows with `status = 'active'` and `ai_recommendable = true`.
- Pests are matched against `pest_targets` and crops against `suitable_crops`.
- The database policy for anonymous and farmer-facing reads uses the same two conditions.

## How the batch SQL matches each side

| Check | Result |
|---|---|
| `status` / `ai_recommendable` | Rows load as `pending_approval` / `false`. The farmer app and its policy hide them until approved. |
| Categories | `insecticides` (`d70b5834…`) and `nematicides` (`4b3bf036…`) exist in `master_product_categories` and are `is_active = true`. Both the admin and tenant dropdowns show only active categories. |
| `product_type` | `pesticide` is allowed by the check constraint and appears in the admin filter. |
| `active_ingredients` shape | The batches write `{name, percentage, formulation}` objects. 80 of the 83 existing non-seed rows already use objects; the admin form's text field is what differs (finding A2). |
| `suitable_crops` / `pest_targets` | Arrays of strings, the same as the existing 41 pesticide rows. The farmer matcher strips `_`, spaces and `-`, so `pigeon_pea` matches. |
| `images` | Batch 1 writes the shape the admin `ProductImageUpload` component builds (`url`, `storage_path`, `is_primary`, and so on). The farmer lookup reads `is_primary`, falling back to the first `url`. |
| New company (FMC, batch 3) | `status = 'pending'` and `company_type = 'manufacturer'`. These are the admin company wizard's own defaults. |
| Triggers | `trg_refresh_variety_completeness` acts only on seeds, and `updated_at` triggers run only on update. Neither touches these inserts. |
| `visibility` / `tenant_scope_id` | `global` / NULL, the same as every global master row. |

## Findings to act on (pre-existing code, not caused by the SQL)

### A1. Admin product Edit form erases fields when saved (high)

`MasterProducts.tsx`, `handleEdit` (lines 428–474), resets these fields instead of loading them from the row:
- `pest_targets` → `[]` (line 450)
- `available_pack_sizes` → `[]` (461)
- `approval_authority` → `''` (453)
- `unit_of_measure` → `'kg'` (460)
- `storage_instructions` → `''` (456)
- `crop_stages` → `[]` (449)
- `disease_targets` → `[]` (451)
- `safety_level` → `'moderate'` when empty (454)

The update mutation (lines 302–347) then writes those blanks back to the row.

**Effect:** if an admin opens one of these rows and presses Save, for example just to switch it to `active`:
- its pest list and pack sizes are wiped;
- the CIB&RC authority is cleared;
- the dose unit becomes `kg`, even for liquids.

The farmer chat then cannot match the product to any pest. The same happens to the 41 pesticide rows already live.

**Pages to re-check after any fix:** the admin Master Products add and edit form; tenant portal Products → Import from Master; farmer app AI chat product cards.

### A2. Active-ingredient field shows `[object Object]` (high)

Line 1096 shows `active_ingredients.join(', ')`. For object rows this prints `[object Object]`. If the admin types in that box, the ingredients are saved as plain strings and the name and percentage are lost.

### A3. Admin image upload is never saved to the row (high)

- `ProductImageUpload` puts the file in the `product-images` bucket.
- The add mutation always writes `images: []` (line 284).
- The update mutation has no `images` field at all.
- So images and video links uploaded in the admin panel never reach `master_products.images`.

The batch 1 image-link SQL writes the column directly, which is why it works.

### A4. Tenants can import unapproved products (medium)

`MasterDataService.getProducts` has no status filter. The database policy "Authenticated users can read products" lets any signed-in user read every non-seed row, whatever its status.

So `pending_approval` rows, including these batches, show in Tenant portal → Import from Master and can be copied into a tenant catalogue before review.

The import copies only name, brand, description, images, price and unit (`unit_of_measure` → `unit_type`, which will be NULL for these rows). It does not copy doses, crops, pests or waiting periods.

### A5. Pending companies are hidden in the admin product dropdown (low)

The company dropdown loads only `status = 'active'` (lines 166–177). FMC's products keep their `company_id`, but FMC cannot be picked in the dropdown until its status is set to `active` or `verified`.

## What this means for approving the batches

Until A1 and A2 are fixed, do **not** approve these rows through the admin Edit form. Two safe ways:
- Fix A1 and A2 first, then approve in the admin panel.
- Or approve with a reviewed SQL update. It would change only `status`, `ai_recommendable`, `approved_at` and `approved_by` for one `metadata->>'load_batch'`, and nothing else.

Approve FMC's company row (`pending` → `active`) before its products.

## File locations (changed)

The SQL, image script and reports now go in the admin panel repo `kisan-command-center-nexus`:
- **SQL:** `supabase/migrations/` (same file names and content as before).
- **Batch 1 image-upload script:** `scripts/catalogue/`.
- **Reports, image manifest and this audit:** `docs/catalogue/`.

Nothing for these batches goes in the farmer app repo.
