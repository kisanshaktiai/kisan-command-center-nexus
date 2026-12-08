// Mapping between a master_companies row and the company form.
// Kept pure so the edit wiring (row -> form -> saved columns) is testable.

export const COMPANY_TYPE_OPTIONS = [
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'distributor', label: 'Distributor' },
  { value: 'retailer', label: 'Retailer' },
  { value: 'supplier', label: 'Supplier' },
  { value: 'service_provider', label: 'Service Provider' },
  { value: 'other', label: 'Other' },
];

const EMPTY_ADDRESS = { street: '', city: '', state: '', country: 'India', postal_code: '' };

export interface CompanyFormState {
  name: string;
  slug: string;
  type: string;
  description: string;
  email: string;
  phone: string;
  website: string;
  gst_number: string;
  pan_number: string;
  founded_year: string;
  annual_revenue: string;
  certifications: string[];
  address: typeof EMPTY_ADDRESS;
  status: string;
  is_potential_tenant: boolean;
  is_ai_recommendable: boolean;
  metadata: Record<string, unknown>;
}

const text = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/** Build the form's state from a saved company (or blank defaults when adding). */
export function toCompanyFormState(company?: Record<string, any> | null): CompanyFormState {
  const c = company ?? {};
  const address = isObject(c.address) ? c.address : {};
  const metadata = isObject(c.metadata) ? c.metadata : {};
  return {
    name: text(c.name),
    slug: text(c.slug),
    type: text(c.company_type ?? c.type) || 'manufacturer',
    description: text(c.description),
    email: text(c.email),
    phone: text(c.phone),
    website: text(c.website),
    gst_number: text(c.gst_number),
    pan_number: text(c.pan_number),
    founded_year: text(c.founded_year),
    annual_revenue: text(c.annual_revenue),
    certifications: Array.isArray(c.certifications)
      ? c.certifications.map((x: unknown) => (isObject(x) ? text(x.name ?? JSON.stringify(x)) : text(x))).filter(Boolean)
      : [],
    address: {
      street: text(address.street),
      city: text(address.city),
      state: text(address.state),
      country: company ? text(address.country) : EMPTY_ADDRESS.country,
      postal_code: text(address.postal_code),
    },
    status: text(c.status) || 'pending',
    is_potential_tenant: c.is_potential_tenant ?? true,
    is_ai_recommendable: metadata.is_ai_recommendable !== false,
    metadata,
  };
}

const nullIfBlank = (v: string): string | null => (v.trim() === '' ? null : v.trim());
const numberOrNull = (v: string): number | null => {
  if (v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Only the columns the form owns — never id, timestamps or fields it does not show. */
export function toCompanyDbPayload(form: CompanyFormState) {
  return {
    name: form.name.trim(),
    slug: form.slug.trim(),
    company_type: nullIfBlank(form.type),
    description: nullIfBlank(form.description),
    email: nullIfBlank(form.email),
    phone: nullIfBlank(form.phone),
    website: nullIfBlank(form.website),
    gst_number: nullIfBlank(form.gst_number),
    pan_number: nullIfBlank(form.pan_number),
    founded_year: numberOrNull(form.founded_year),
    annual_revenue: numberOrNull(form.annual_revenue),
    certifications: form.certifications,
    address: form.address,
    status: form.status,
    is_potential_tenant: form.is_potential_tenant,
    metadata: { ...form.metadata, is_ai_recommendable: form.is_ai_recommendable },
  };
}
