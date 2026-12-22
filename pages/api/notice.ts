// pages/api/notice.ts
// Public, read-only: the current corner-card notice from the news banner sheet.
// It only ever returns popup rows, which are meant to be seen by every visitor.
import type { NextApiRequest, NextApiResponse } from 'next';
import { BANNER_SHEET_ID } from '../../lib/banner/sheetId';
import { parseNotice } from '../../lib/notice/parseNotice';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).end();
  }

  const preview = req.query.preview === '1';
  try {
    const response = await fetch(`https://docs.google.com/spreadsheets/d/${BANNER_SHEET_ID}/export?format=csv`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const notice = parseNotice(await response.text(), preview);

    res.setHeader(
      'Cache-Control',
      preview ? 'public, s-maxage=30' : 'public, s-maxage=300, stale-while-revalidate=600'
    );
    return res.status(200).json({ notice });
  } catch (err) {
    console.error('api/notice: could not read the sheet:', err);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ notice: null });
  }
}
