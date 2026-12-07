// lib/invoice/customer-suggestions.ts
//
// Builds the Invoice Builder's customer autofill list from the tracker sheet
// (the Invoices tab plus the Quotations tab), with ONE entry per email address.
//
// Each customer appears once even when the sheet has many rows for them under
// different names (for example "John Law" and "Burder Materials Handling",
// both purchasing@burder.com.au). For each field the newest non-empty value
// wins, so picking the suggestion fills every field from one record.
//
// Server-side only (used by the staff-gated get-customers API routes).

import customersData from '../../data/customers.json';

export interface CustomerSuggestion {
  name: string;       // Contact name
  company: string;    // Company name
  email: string;
  phone: string;
  address: string;
  suburb: string;
  state: string;
  postcode: string;
}

// Quotations tab gid
const QUOTATIONS_GID = '1082518051';

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let cache: { data: CustomerSuggestion[]; fetchedAt: number } | null = null;

export function parseCSVLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      values.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current.trim());
  return values;
}

async function fetchRows(url: string): Promise<string[][]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch sheet CSV: ${res.status}`);
  const text = await res.text();
  return text
    .split('\n')
    .filter(l => l.trim())
    .slice(1) // header
    .map(parseCSVLine);
}

type Partial8 = { [K in keyof CustomerSuggestion]?: string };

/** Rows from both tabs, oldest first, mapped to the same shape. */
async function loadRawRows(sheetId: string): Promise<Partial8[]> {
  const base = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
  const [quoteRows, invoiceRows] = await Promise.all([
    fetchRows(`${base}&gid=${QUOTATIONS_GID}`).catch(() => [] as string[][]),
    fetchRows(base),
  ]);

  // Quotations tab: B name, C email, N phone, O address, P suburb, Q state, R postcode.
  // No company column there.
  const quotes: Partial8[] = quoteRows.map(v => ({
    name: v[1], email: v[2], phone: v[13], address: v[14], suburb: v[15], state: v[16], postcode: v[17],
  }));

  // Invoices tab: B name, C email, O company, P phone, Q address, R suburb, S state, T postcode.
  // Rows written before 2026-12-06 put the contact name into O by mistake, so an
  // O that just repeats B is not a real company name and is ignored.
  const invoices: Partial8[] = invoiceRows.map(v => {
    const name = v[1] || '';
    const companyCol = v[14] || '';
    const company = companyCol && companyCol.trim().toLowerCase() !== name.trim().toLowerCase() ? companyCol : '';
    return {
      name, email: v[2], company, phone: v[15], address: v[16], suburb: v[17], state: v[18], postcode: v[19],
    };
  });

  // Invoices last so they win over quotes for the same email.
  return [...quotes, ...invoices];
}

/** One merged record per email (or per name when a row has no email). */
export function mergeCustomers(rows: Partial8[]): CustomerSuggestion[] {
  const map = new Map<string, CustomerSuggestion>();
  const fields: (keyof CustomerSuggestion)[] = ['name', 'company', 'email', 'phone', 'address', 'suburb', 'state', 'postcode'];

  for (const row of rows) {
    const email = (row.email || '').trim();
    const name = (row.name || '').trim();
    if (!email && !name) continue;
    const key = email ? email.toLowerCase() : `name:${name.toLowerCase()}`;

    const merged = map.get(key) || {
      name: '', company: '', email: '', phone: '', address: '', suburb: '', state: '', postcode: '',
    };
    for (const f of fields) {
      const v = (row[f] || '').trim();
      if (v) merged[f] = v; // newest non-empty value wins
    }
    // Re-insert so the most recently used customer sorts last (= newest).
    map.delete(key);
    map.set(key, merged);
  }

  // Newest first
  return Array.from(map.values()).reverse();
}

// Company names from the private customer directory (data/customers.json),
// by exact email. Used only when the tracker has no company saved for a
// customer (rows written before 2026-12-06 never stored one).
let directoryCompanyByEmail: Map<string, string> | null = null;
function directoryCompany(email: string): string {
  if (!directoryCompanyByEmail) {
    directoryCompanyByEmail = new Map();
    for (const c of (customersData as unknown as { customers: { c?: string; e?: string }[] }).customers) {
      if (c.e && c.c) directoryCompanyByEmail.set(c.e.trim().toLowerCase(), c.c.trim());
    }
  }
  return directoryCompanyByEmail.get(email.trim().toLowerCase()) || '';
}

export async function getCustomerSuggestions(sheetId: string): Promise<CustomerSuggestion[]> {
  const now = Date.now();
  if (!cache || now - cache.fetchedAt > CACHE_TTL_MS) {
    const merged = mergeCustomers(await loadRawRows(sheetId));
    for (const c of merged) {
      if (!c.company && c.email) c.company = directoryCompany(c.email);
    }
    cache = { data: merged, fetchedAt: now };
  }
  return cache.data;
}

/** Match on contact name, company, email or phone (digits only). */
export function searchCustomers(list: CustomerSuggestion[], q: string, limit = 6): CustomerSuggestion[] {
  const query = q.trim().toLowerCase();
  const digits = query.replace(/\D/g, '');
  return list
    .filter(c =>
      c.name.toLowerCase().includes(query) ||
      c.company.toLowerCase().includes(query) ||
      c.email.toLowerCase().includes(query) ||
      (digits.length >= 4 && c.phone.replace(/\D/g, '').includes(digits))
    )
    .slice(0, limit);
}
