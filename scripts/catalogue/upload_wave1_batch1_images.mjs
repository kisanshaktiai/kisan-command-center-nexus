// upload_wave1_batch1_images.mjs
// Downloads each product's official pack image (source URL in the manifest), converts it to WebP
// (max 1200 px, quality 85 - the same spec the admin panel's ProductImageUpload uses) and uploads it to the
// product-images bucket at a fixed path, so a rerun replaces the same file instead of adding a copy.
//
// Run from a folder that also holds wave1_batch1_image_manifest.json:
//   npm install @supabase/supabase-js sharp
//   node upload_wave1_batch1_images.mjs --dry-run      (downloads + converts only, uploads nothing)
//   node upload_wave1_batch1_images.mjs                (uploads)
// Needs two environment variables, set in your own shell (never pasted into chat or committed):
//   SUPABASE_URL=https://qfklkkzxemsbeniyugiz.supabase.co
//   SUPABASE_SERVICE_ROLE_KEY=<service role key from the Supabase dashboard>
// After it finishes, run 20261208120010_insecticide_wave1_batch1_dhanuka_image_link.sql in the SQL editor.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

const DRY = process.argv.includes('--dry-run');
const BUCKET = 'product-images';
const manifest = JSON.parse(await readFile(new URL('./wave1_batch1_image_manifest.json', import.meta.url)));

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!DRY && (!url || !key)) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first (or use --dry-run).');
  process.exit(1);
}
const supabase = DRY ? null : createClient(url, key, { auth: { persistSession: false } });
await mkdir('./converted', { recursive: true });

let ok = 0, failed = 0;
for (const item of manifest) {
  try {
    const res = await fetch(item.source_image_url, { headers: { 'User-Agent': 'KisanShakti catalogue loader' } });
    if (!res.ok) throw new Error(`download HTTP ${res.status}`);
    const input = Buffer.from(await res.arrayBuffer());
    const webp = await sharp(input)
      .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
    if (webp.length > 5 * 1024 * 1024) throw new Error(`converted file is ${webp.length} bytes, over the 5 MB bucket limit`);
    const localName = './converted/' + item.storage_path.split('/').pop();
    await writeFile(localName, webp);
    if (!DRY) {
      const { error } = await supabase.storage.from(BUCKET).upload(item.storage_path, webp, {
        contentType: 'image/webp', cacheControl: '3600', upsert: true,
      });
      if (error) throw new Error(error.message);
    }
    ok++;
    console.log(`${DRY ? 'converted' : 'uploaded'}  ${item.sku}  ->  ${item.storage_path}  (${webp.length} bytes)`);
  } catch (e) {
    failed++;
    console.error(`FAILED     ${item.sku}  (${item.source_image_url}): ${e.message}`);
  }
}
console.log(`\nDone: ${ok} ok, ${failed} failed.${DRY ? ' Dry run - nothing uploaded; check ./converted.' : ''}`);
process.exit(failed ? 1 : 0);
