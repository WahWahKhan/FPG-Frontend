// pages/api/invoices/email.ts
// Staff only: emails an invoice or quote to a customer. The browser cannot call
// the backend for this itself, because that needs the server key; this route
// checks the staff login and passes the request on with the key added.

import type { NextApiRequest, NextApiResponse } from 'next';
import { requireStaff } from '../../../lib/staffAuth';
import { API_BASE_URL } from '../../../lib/checkout/checkout-config';

export const config = { api: { bodyParser: { sizeLimit: '4.5mb' } } };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!requireStaff(req, res)) return;
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const key = process.env.VALID_SERVER_KEY;
  if (!key) {
    return res.status(503).json({ error: 'Email is not set up (VALID_SERVER_KEY missing on the website).' });
  }
  if (req.body?.type !== 'invoice' && req.body?.type !== 'quote') {
    return res.status(400).json({ error: 'Only invoices and quotes can be sent here.' });
  }
  try {
    const response = await fetch(`${API_BASE_URL}/api/send-cart-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-server-key': key },
      body: JSON.stringify(req.body),
    });
    const result = await response.json().catch(() => ({ error: `Email service error (${response.status})` }));
    return res.status(response.status).json(result);
  } catch (error: any) {
    console.error('Invoice email relay failed:', error.message);
    return res.status(502).json({ error: 'Could not reach the email service. Please try again.' });
  }
}
