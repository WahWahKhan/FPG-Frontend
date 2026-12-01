// pages/api/staff/session.ts
// Staff login for the invoice builder (see lib/staffAuth.ts).
//   GET    -> { staff: boolean, configured: boolean }
//   POST   -> body { pin } ; sets the HttpOnly staff cookie on success
//   DELETE -> logs this browser out

import type { NextApiRequest, NextApiResponse } from 'next';
import {
  checkStaffPin,
  createStaffToken,
  isStaffConfigured,
  isStaffRequest,
  staffCookieHeader,
} from '../../../lib/staffAuth';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');

  if (req.method === 'GET') {
    return res.status(200).json({ staff: isStaffRequest(req), configured: isStaffConfigured() });
  }

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', staffCookieHeader(null));
    return res.status(200).json({ staff: false });
  }

  if (req.method === 'POST') {
    if (!isStaffConfigured()) {
      return res.status(503).json({ error: 'Staff access is not configured (STAFF_PIN missing).' });
    }
    const pin = (req.body && typeof req.body === 'object') ? req.body.pin : undefined;
    if (!checkStaffPin(pin)) {
      // Slow down guessing; a long passphrase is the real protection.
      await sleep(1000);
      return res.status(401).json({ error: 'Incorrect staff passphrase.' });
    }
    res.setHeader('Set-Cookie', staffCookieHeader(createStaffToken()));
    return res.status(200).json({ staff: true });
  }

  res.setHeader('Allow', 'GET, POST, DELETE');
  return res.status(405).json({ error: 'Method not allowed' });
}
