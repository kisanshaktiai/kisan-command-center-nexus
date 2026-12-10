import { describe, expect, it } from 'vitest';
import { PRODUCT_TYPE_OPTIONS, productTypeLabel, EMPTY_FILTERS, filterProducts, normalizePageSize, paginate } from '@/lib/masterProductFilters';

const products = [
  { name: 'Coragen', sku: 'P1', brand: 'FMC', status: 'active', product_type: 'pesticide', company_id: 'c1', category_id: 'k1',
    active_ingredients: [{ name: 'Chlorantraniliprole', percentage: 18.5, formulation: 'SC' }], suitable_crops: ['COTTON', 'RICE'], organic_certified: false },
  { name: 'Neem Oil', sku: 'P2', brand: null, status: 'active', product_type: 'pesticide', company_id: 'c2', category_id: 'k1',
    active_ingredients: [], composition: 'Azadirachtin 1500 ppm', suitable_crops: ['Tomato'], organic_certified: true },
  { name: 'Hybrid Cotton 12', sku: 'S1', brand: 'X', status: 'pending_approval', product_type: 'seed', company_id: 'c1', category_id: 'k2',
    active_ingredients: null, suitable_crops: [{ name: 'Cotton' }] },
];
const names = (f: Partial<typeof EMPTY_FILTERS>) => filterProducts(products, { ...EMPTY_FILTERS, ...f }).map((p) => p.sku);

describe('master product filters', () => {
  it('filters by company', () => expect(names({ company: 'c1' })).toEqual(['P1', 'S1']));
  it('filters by product content (active ingredient or composition)', () => {
    expect(names({ content: 'chlorantr' })).toEqual(['P1']);
    expect(names({ content: 'AZADIRACHTIN' })).toEqual(['P2']);
  });
  it('filters by crop regardless of case or shape', () => expect(names({ crop: 'cotton' })).toEqual(['P1', 'S1']));
  it('combines filters', () => expect(names({ company: 'c1', type: 'seed', status: 'pending_approval' })).toEqual(['S1']));
  it('filters organic products', () => expect(names({ highlight: 'organic' })).toEqual(['P2']));
});

describe('paging', () => {
  const items = Array.from({ length: 60 }, (_, i) => i + 1);
  it('allows only 25, 50 or 100 records per page', () => {
    expect([25, 50, 100].map(normalizePageSize)).toEqual([25, 50, 100]);
    expect(normalizePageSize('10')).toBe(25);
  });
  it('returns the requested page and its range', () => {
    const p = paginate(items, 2, 25);
    expect([p.rows[0], p.rows.length, p.from, p.to, p.totalPages]).toEqual([26, 25, 26, 50, 3]);
  });
  it('clamps a page past the end to the last page', () => {
    const p = paginate(items, 9, 25);
    expect([p.page, p.from, p.to]).toEqual([3, 51, 60]);
  });
});

describe('product types', () => {
  it('offers exactly the types the database accepts', () => {
    expect(PRODUCT_TYPE_OPTIONS.map((o) => o.value).sort()).toEqual([
      'acaricide', 'adjuvant', 'bactericide', 'biofertilizer', 'biopesticide', 'biostimulant', 'equipment',
      'fertilizer', 'fungicide', 'herbicide', 'insecticide', 'nematicide', 'other', 'pesticide', 'pgr',
      'rodenticide', 'seed', 'seed_treatment', 'soil_conditioner',
    ]);
  });
  it('labels a type and falls back to the raw value', () => {
    expect(productTypeLabel('pgr')).toBe('Plant Growth Regulator (PGR)');
    expect(productTypeLabel('legacy_type')).toBe('legacy_type');
  });
});
