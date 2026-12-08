import { describe, it, expect } from 'vitest';
import { toCompanyFormState, toCompanyDbPayload } from '@/lib/companyForm';

const row = {
  id: 'abc', name: 'ICAR-IIHR', slug: 'icar-iihr', company_type: 'research_institute',
  description: null, email: 'a@b.in', phone: null, website: null, gst_number: null, pan_number: null,
  founded_year: 1967, annual_revenue: null, certifications: ['ISO 9001'], address: null,
  status: 'verified', is_potential_tenant: false, metadata: { source: 'import' },
  created_at: '2026-01-01', updated_at: '2026-01-02',
};

describe('company edit form wiring', () => {
  it('shows the saved company details when editing', () => {
    const f = toCompanyFormState(row);
    expect(f.name).toBe('ICAR-IIHR');
    expect(f.type).toBe('research_institute');
    expect(f.email).toBe('a@b.in');
    expect(f.founded_year).toBe('1967');
    expect(f.status).toBe('verified');
    expect(f.is_potential_tenant).toBe(false);
    expect(f.certifications).toEqual(['ISO 9001']);
  });

  it('survives companies with no address or empty fields', () => {
    const f = toCompanyFormState(row);
    expect(f.address).toEqual({ street: '', city: '', state: '', country: '', postal_code: '' });
    expect(f.description).toBe('');
  });

  it('starts blank with defaults when adding', () => {
    const f = toCompanyFormState(null);
    expect(f.name).toBe('');
    expect(f.type).toBe('manufacturer');
    expect(f.address.country).toBe('India');
  });

  it('saves only its own columns, keeps the type and blanks become null', () => {
    const p = toCompanyDbPayload(toCompanyFormState(row)) as Record<string, unknown>;
    expect(p.company_type).toBe('research_institute');
    expect(p.founded_year).toBe(1967);
    expect(p.annual_revenue).toBeNull();
    expect(p.description).toBeNull();
    expect(p.metadata).toEqual({ source: 'import', is_ai_recommendable: true });
    for (const k of ['id', 'type', 'created_at', 'updated_at', 'is_ai_recommendable']) {
      expect(k in p).toBe(false);
    }
  });
});
