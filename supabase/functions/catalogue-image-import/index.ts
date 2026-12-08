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
 * Limits: max 50 items per call; path must sit under products/<company-slug>/;
 * only image/webp, image/png and image/jpeg up to 5 MB (the bucket's own rules).
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const BUCKET = 'product-images';
const MAX_ITEMS = 50;
const MAX_BYTES = 5 * 1024 * 1024;
const PATH_RE = /^products\/[a-z0-9-]+\/[a-z0-9-]+\.(webp|png|jpg|jpeg)$/;
const EXT_TYPES: Record<string, string> = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };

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
    const storagePath = typeof item?.storage_path === 'string' ? item.storage_path : '';
    try {
      if (!PATH_RE.test(storagePath)) throw new Error('storage_path must be products/<company-slug>/<name>.(webp|png|jpg)');
      const url = new URL(sourceUrl);
      if (url.protocol !== 'https:') throw new Error('source_url must be https');

      const res = await fetch(url, {
        headers: { 'User-Agent': 'KisanShakti catalogue loader' },
        redirect: 'follow',
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`download HTTP ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length === 0 || bytes.length > MAX_BYTES) throw new Error(`size ${bytes.length} bytes is outside 1 byte - 5 MB`);

      const sniffed = sniffType(bytes);
      const ext = storagePath.split('.').pop()!.toLowerCase();
      if (!sniffed) throw new Error('downloaded file is not a WebP, PNG or JPEG image');
      if (sniffed !== EXT_TYPES[ext]) throw new Error(`file is ${sniffed} but storage_path ends in .${ext}`);

      const { error: upErr } = await supabase.storage.from(BUCKET).upload(storagePath, new Blob([bytes], { type: sniffed }), {
        contentType: sniffed,
        upsert: true,
        cacheControl: '31536000',
      });
      if (upErr) throw new Error(`upload: ${upErr.message}`);
      results.push({ storage_path: storagePath, ok: true, bytes: bytes.length, content_type: sniffed });
    } catch (e) {
      results.push({ storage_path: storagePath, ok: false, error: e instanceof Error ? e.message : String(e) });
    }
  }

  const ok = results.filter((r) => r.ok).length;
  return json({ success: ok === results.length, uploaded: ok, failed: results.length - ok, results });
});
