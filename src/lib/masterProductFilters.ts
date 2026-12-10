// Pure filtering + paging rules for the Master Products list.

export const PAGE_SIZES = [25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 25;

// Must match the master_products.product_type CHECK constraint in the database.
export const PRODUCT_TYPE_OPTIONS = [
  { value: 'fertilizer', label: 'Fertilizer', icon: '🌱' },
  { value: 'biofertilizer', label: 'Biofertilizer', icon: '🦠' },
  { value: 'biostimulant', label: 'Biostimulant', icon: '✨' },
  { value: 'soil_conditioner', label: 'Soil Conditioner', icon: '🟤' },
  { value: 'pesticide', label: 'Pesticide (general)', icon: '🐛' },
  { value: 'insecticide', label: 'Insecticide', icon: '🐞' },
  { value: 'acaricide', label: 'Acaricide / Miticide', icon: '🕷️' },
  { value: 'fungicide', label: 'Fungicide', icon: '🍄' },
  { value: 'bactericide', label: 'Bactericide', icon: '🧫' },
  { value: 'herbicide', label: 'Herbicide', icon: '🌿' },
  { value: 'nematicide', label: 'Nematicide', icon: '🪱' },
  { value: 'rodenticide', label: 'Rodenticide', icon: '🐀' },
  { value: 'biopesticide', label: 'Biopesticide', icon: '🍃' },
  { value: 'pgr', label: 'Plant Growth Regulator (PGR)', icon: '📈' },
  { value: 'seed_treatment', label: 'Seed Treatment', icon: '💊' },
  { value: 'adjuvant', label: 'Adjuvant / Spreader', icon: '💧' },
  { value: 'seed', label: 'Seed', icon: '🌾' },
  { value: 'equipment', label: 'Equipment', icon: '⚙️' },
  { value: 'other', label: 'Other', icon: '📦' },
] as const;

export const productTypeLabel = (type?: string | null): string =>
  PRODUCT_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? (type || 'Other');

// Types whose form shows the "Target Pests" / "Target Diseases" inputs.
export const PEST_TARGET_TYPES: readonly string[] = [
  'pesticide', 'insecticide', 'acaricide', 'nematicide', 'rodenticide', 'biopesticide', 'seed_treatment',
];
export const DISEASE_TARGET_TYPES: readonly string[] = ['fungicide', 'bactericide', 'biopesticide', 'seed_treatment'];

export type ProductHighlight = 'all' | 'organic' | 'ai' | 'featured' | 'bestseller';

export interface ProductFilters {
  search: string;
  status: string;
  type: string;
  company: string;
  category: string;
  crop: string;
  safety: string;
  highlight: string;
  content: string;
}

export const EMPTY_FILTERS: ProductFilters = {
  search: '',
  status: 'all',
  type: 'all',
  company: 'all',
  category: 'all',
  crop: 'all',
  safety: 'all',
  highlight: 'all',
  content: '',
};

interface FilterableProduct {
  name?: string | null;
  sku?: string | null;
  brand?: string | null;
  status?: string | null;
  product_type?: string | null;
  company_id?: string | null;
  category_id?: string | null;
  safety_level?: string | null;
  composition?: string | null;
  active_ingredients?: unknown;
  suitable_crops?: unknown;
  organic_certified?: boolean | null;
  ai_recommendable?: boolean | null;
  is_featured?: boolean | null;
  is_bestseller?: boolean | null;
}

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();

/** Crop names of a product, tolerant of strings or { name } objects. */
export function cropNames(product: FilterableProduct): string[] {
  const raw = product.suitable_crops;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((c) => (c && typeof c === 'object' ? (c as { name?: unknown }).name : c))
    .map((c) => String(c ?? '').trim())
    .filter(Boolean);
}

/** Searchable text of what a product contains: ingredients + composition. */
export function contentText(product: FilterableProduct): string {
  const parts: string[] = [];
  const raw = product.active_ingredients;
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (item && typeof item === 'object') {
        const o = item as Record<string, unknown>;
        parts.push([o.name, o.percentage, o.formulation].filter((v) => v != null).join(' '));
      } else if (item != null) {
        parts.push(String(item));
      }
    }
  }
  if (product.composition) parts.push(product.composition);
  return parts.join(' ').toLowerCase();
}

export function filterProducts<T extends FilterableProduct>(products: T[], f: ProductFilters): T[] {
  const search = norm(f.search);
  const content = norm(f.content);
  const crop = norm(f.crop);

  return products.filter((p) => {
    if (f.status !== 'all' && p.status !== f.status) return false;
    if (f.type !== 'all' && p.product_type !== f.type) return false;
    if (f.company !== 'all' && p.company_id !== f.company) return false;
    if (f.category !== 'all' && p.category_id !== f.category) return false;
    if (f.safety !== 'all' && p.safety_level !== f.safety) return false;
    if (f.highlight === 'organic' && !p.organic_certified) return false;
    if (f.highlight === 'ai' && !p.ai_recommendable) return false;
    if (f.highlight === 'featured' && !p.is_featured) return false;
    if (f.highlight === 'bestseller' && !p.is_bestseller) return false;
    if (f.crop !== 'all' && !cropNames(p).some((c) => norm(c) === crop)) return false;
    if (content && !contentText(p).includes(content)) return false;
    if (search && ![p.name, p.sku, p.brand].some((v) => norm(v).includes(search))) return false;
    return true;
  });
}

export function normalizePageSize(value: unknown): number {
  const n = Number(value);
  return (PAGE_SIZES as readonly number[]).includes(n) ? n : DEFAULT_PAGE_SIZE;
}

export function paginate<T>(items: T[], page: number, pageSize: number) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  const start = (current - 1) * pageSize;
  const rows = items.slice(start, start + pageSize);
  return {
    rows,
    page: current,
    totalPages,
    total,
    from: total === 0 ? 0 : start + 1,
    to: start + rows.length,
  };
}
