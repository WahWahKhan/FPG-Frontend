// pages/api/invoices/get-customers.ts
// Customer autofill for the Invoice Builder. One merged record per email,
// built from the Invoices and Quotations tabs (lib/invoice/customer-suggestions.ts).

import type { NextApiRequest, NextApiResponse } from 'next';
import { invoiceSheetId } from '../../../lib/google-sheets/read-rows';
import { requireStaff } from '../../../lib/staffAuth';
import { getCustomerSuggestions, searchCustomers } from '../../../lib/invoice/customer-suggestions';

export type { CustomerSuggestion } from '../../../lib/invoice/customer-suggestions';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Staff only (see lib/staffAuth.ts): customer data must never be public.
  if (!requireStaff(req, res)) return;

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { q } = req.query;
  if (!q || typeof q !== 'string' || q.trim().length < 2) {
    return res.status(400).json({ error: 'Query must be at least 2 characters' });
  }

  const sheetId = invoiceSheetId();
  if (!sheetId) {
    return res.status(500).json({ error: 'Sheet ID not configured' });
  }

  try {
    const all = await getCustomerSuggestions();
    return res.status(200).json({ customers: searchCustomers(all, q) });
  } catch (error: any) {
    console.error('❌ get-customers error:', error);
    return res.status(500).json({ error: error.message || 'Failed to fetch customers' });
  }
}
