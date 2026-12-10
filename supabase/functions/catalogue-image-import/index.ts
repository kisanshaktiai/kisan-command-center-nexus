/**
 * catalogue-image-import — copies official manufacturer pack images into the
 * public `product-images` bucket for master-catalogue load batches.
 *
 * Server-to-server only (called from SQL through pg_net). Zero-trust auth, same
 * pattern as proactive-evaluator: the caller must present the service role key or
 * the Vault-backed `catalogue_image_import_key` (read through get_sweep_key) in
 * Authorization: Bearer. Anon keys, user JWTs and any other header never authorize.
 *
 * It only stores files. It does not touch master_products; each batch links its
 * images afterwards with its own reviewed SQL (join on storage.objects by path).
 *
 * Body: { "items": [ { "source_url": "https://...", "storage_path": "products/<company>/<file>.webp" } ] }
 *   or, per item, { "image_base64": "<base64 of a WebP, PNG or JPEG>", "storage_path": "..." } in place of source_url.
 * Limits: max 50 items per call; path must sit under products/<company-slug>/ and end in .webp;
 * the source must be a WebP, PNG or JPEG of at most 5 MB (the bucket's limit).
 *
 * v4 (2026-12-08): every image is stored as WebP for the farmer app, the same output the admin
 * panel's ProductImageUpload produces (fit inside 1200 x 1200, aimed at 0.5 MB or less):
 *  - a WebP source already inside 1200 x 1200 and 0.5 MB is stored unchanged;
 *  - any other source is put in a temporary staging object, converted by Supabase Storage's own
 *    image transformation (WebP, fit 1200 x 1200, quality 80, then 70 and 60 while over 0.5 MB),
 *    stored at storage_path, and the temporary staging object is removed.
 * The function itself never decodes pixels (v3's in-function decoding hit the worker resource
 * limit on large PNGs). Each result reports the stored width and height, read from the WebP header,
 * which the batch link SQL writes into master_products.images.
 *
 * v7 (2026-12-10): an item may carry the image bytes as image_base64 instead of source_url, for
 * official images that cannot be fetched by URL (a manufacturer site that refuses non-browser
 * requests, or pack photos taken from the manufacturer's PDF catalogue). The bytes go through the
 * same checks as a download: size limit, type sniffed from the file's own first bytes, WebP conversion.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const BUCKET = 'product-images';
const MAX_ITEMS = 50;
const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 1200;
const TARGET_BYTES = 512 * 1024;
const QUALITIES = [80, 70, 60];
const PATH_RE = /^products\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/;
const EXT_OF: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' };

function parseBearer(authorization: string | null): string | null {
  if (!authorization) return null;
  const matched = /^Bearer\s+([^\s]{1,1024})$/i.exec(authorization.trim());
  return matched?.[1] ?? null;
}

/** Compare bounded opaque secrets without exiting early on a mismatched byte. */
function matchesSecret(provided: string, expected: string | null | undefined): boolean {
  if (!expected || provided.length > 1024 || expected.length > 1024) return false;
  const a = new TextEncoder().encode(provided);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

/** The file's own first bytes decide its type; the server's header is not trusted. */
function sniffType(bytes: Uint8Array): string | null {
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
    && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  return null;
}

/** Width and height from a WebP header (VP8, VP8L or VP8X chunk), without decoding pixels. */
function webpSize(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 30) return null;
  const chunk = String.fromCharCode(b[12], b[13], b[14], b[15]);
  if (chunk === 'VP8X') {
    return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
  }
  if (chunk === 'VP8 ' && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) {
    return { width: (b[26] | (b[27] << 8)) & 0x3fff, height: (b[28] | (b[29] << 8)) & 0x3fff };
  }
  if (chunk === 'VP8L' && b[20] === 0x2f) {
    const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  return null;
}

/** Decode standard base64; null if it is not valid base64 or would exceed the size limit. */
function decodeBase64(s: string): Uint8Array | null {
  const clean = s.replace(/\s+/g, '');
  if (clean.length === 0 || clean.length > Math.ceil(MAX_SOURCE_BYTES / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) return null;
  try {
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ success: false, error: 'POST only' }, 405);

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });

  // Check credentials before reading the body or fetching anything.
  const token = parseBearer(req.headers.get('authorization'));
  let authorized = false;
  if (token) {
    if (matchesSecret(token, SUPABASE_SERVICE_KEY)) authorized = true;
    else {
      const { data: secret, error } = await supabase.rpc('get_sweep_key', { p_name: 'catalogue_image_import_key' });
      authorized = !error && typeof secret === 'string' && matchesSecret(token, secret);
    }
  }
  if (!authorized) return json({ success: false, error: 'Internal catalogue service authentication required' }, 401);

  const body = await req.json().catch(() => null);
  const items = Array.isArray(body?.items) ? body.items : null;
  if (!items || items.length === 0 || items.length > MAX_ITEMS) {
    return json({ success: false, error: `items must be a list of 1-${MAX_ITEMS} entries` }, 400);
  }

  const results: Array<Record<string, unknown>> = [];
  for (const item of items) {
    const sourceUrl = typeof item?.source_url === 'string' ? item.source_url : '';
    const imageBase64 = typeof item?.image_base64 === 'string' ? item.image_base64 : '';
    const storagePath = typeof item?.storage_path === 'string' ? item.storage_path : '';
    let stagingPath: string | null = null;
    try {
      if (!PATH_RE.test(storagePath)) throw new Error('storage_path must be products/<company-slug>/<name>.webp');

      let source: Uint8Array;
      if (imageBase64) {
        if (sourceUrl) throw new Error('give source_url or image_base64, not both');
        const decoded = decodeBase64(imageBase64);
        if (!decoded) throw new Error('image_base64 is not valid base64 of at most 5 MB');
        source = decoded;
      } else {
        const url = new URL(sourceUrl);
        if (url.protocol !== 'https:') throw new Error('source_url must be https');

        const res = await fetch(url, {
          headers: { 'User-Agent': 'KisanShakti catalogue loader' },
          redirect: 'follow',
          signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) throw new Error(`download HTTP ${res.status}`);
        source = new Uint8Array(await res.arrayBuffer());
      }
      if (source.length === 0 || source.length > MAX_SOURCE_BYTES) throw new Error(`source size ${source.length} bytes is outside 1 byte - 5 MB`);
      const sourceType = sniffType(source);
      if (!sourceType) throw new Error('source file is not a WebP, PNG or JPEG image');

      let stored = source;
      let quality: number | null = null;
      const sourceSize = sourceType === 'image/webp' ? webpSize(source) : null;
      const keepAsIs = sourceSize !== null && sourceSize.width <= MAX_SIDE && sourceSize.height <= MAX_SIDE && source.length <= TARGET_BYTES;

      if (!keepAsIs) {
        stagingPath = `products/_staging/${crypto.randomUUID()}.${EXT_OF[sourceType]}`;
        const { error: stErr } = await supabase.storage.from(BUCKET).upload(stagingPath, new Blob([source], { type: sourceType }), {
          contentType: sourceType,
          upsert: false,
        });
        if (stErr) throw new Error(`staging upload: ${stErr.message}`);

        for (const q of QUALITIES) {
          const renderUrl = `${SUPABASE_URL}/storage/v1/render/image/public/${BUCKET}/${stagingPath}`
            + `?width=${MAX_SIDE}&height=${MAX_SIDE}&resize=contain&quality=${q}`;
          const r = await fetch(renderUrl, { headers: { Accept: 'image/webp' }, signal: AbortSignal.timeout(30000) });
          if (!r.ok) throw new Error(`image transformation HTTP ${r.status}`);
          stored = new Uint8Array(await r.arrayBuffer());
          quality = q;
          if (sniffType(stored) !== 'image/webp') throw new Error('image transformation did not return WebP');
          if (stored.length <= TARGET_BYTES) break;
        }
      }

      const size = webpSize(stored);
      if (!size) throw new Error('could not read width and height of the stored WebP');

      const { error: upErr } = await supabase.storage.from(BUCKET).upload(storagePath, new Blob([stored], { type: 'image/webp' }), {
        contentType: 'image/webp',
        upsert: true,
        cacheControl: '31536000',
      });
      if (upErr) throw new Error(`upload: ${upErr.message}`);
      results.push({
        storage_path: storagePath, ok: true, bytes: stored.length, content_type: 'image/webp',
        width: size.width, height: size.height,
        converted: keepAsIs ? null : { from: `${sourceType} ${source.length} bytes`, quality },
      });
    } catch (e) {
      results.push({ storage_path: storagePath, ok: false, error: e instanceof Error ? e.message : String(e) });
    } finally {
      // The staging object is this request's own temporary copy of the source; nothing else uses it.
      if (stagingPath) await supabase.storage.from(BUCKET).remove([stagingPath]).catch(() => null);
    }
  }

  const ok = results.filter((r) => r.ok).length;
  return json({ success: ok === results.length, uploaded: ok, failed: results.length - ok, results });
});
