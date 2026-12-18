// lib/google-sheets/read-rows.ts
// Server-side only. Reads the tracker sheet with the service account, so the
// sheet can stay "Restricted" (never shared by link) and its ID never needs to
// reach the browser.

import { google } from 'googleapis';

/** ID of the Invoice Tracker spreadsheet. Server-only env var: no NEXT_PUBLIC_. */
export const invoiceSheetId = (): string => process.env.INVOICE_SHEET_ID || '';

export const INVOICE_TAB = 'Sheet1';
export const QUOTE_TAB = 'Quotations';

/** Data rows (heading row dropped) as trimmed strings, padded to `width` cells. */
export async function readSheetRows(tab: string, width = 21): Promise<string[][]> {
  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: process.env.GOOGLE_CLIENT_EMAIL,
      private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    },
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  });
  const sheets = google.sheets({ version: 'v4', auth });
  const res = await sheets.spreadsheets.values.get({ spreadsheetId: invoiceSheetId(), range: tab });
  return (res.data.values || [])
    .slice(1)
    .map((row) => Array.from({ length: Math.max(width, row.length) }, (_, i) => String(row[i] ?? '').trim()));
}
