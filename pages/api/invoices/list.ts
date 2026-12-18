// pages/api/invoices/list.ts
// Staff only: the invoice rows behind the Invoice Tracker table.

import type { NextApiRequest, NextApiResponse } from 'next';
import { requireStaff } from '../../../lib/staffAuth';
import { invoiceSheetId, readSheetRows, INVOICE_TAB } from '../../../lib/google-sheets/read-rows';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!requireStaff(req, res)) return;
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!invoiceSheetId()) {
    return res.status(500).json({ error: 'INVOICE_SHEET_ID is not set on the server.' });
  }
  try {
    return res.status(200).json({ rows: await readSheetRows(INVOICE_TAB) });
  } catch (error: any) {
    console.error('Invoice list failed:', error.message);
    return res.status(500).json({ error: 'Could not read the tracking sheet.' });
  }
}
