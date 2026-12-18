// lib/staffAuth.ts
// Staff-only access for the invoice builder and the customer data APIs.
//
// How it works:
//   - The staff passphrase lives ONLY in the server env var STAFF_PIN (never
//     NEXT_PUBLIC_*), so it never reaches the browser bundle.
//   - POST /api/staff/login checks it and sets an HttpOnly cookie holding a
//     signed expiry ("<expiresAtMs>.<hmac>"). The browser then sends that
//     cookie automatically with every same-origin fetch, so components such as
//     the autocomplete and Customer Directory need no changes and stay real-time.
//   - Each protected API route calls requireStaff(req, res) first.
//   - Changing STAFF_PIN (or STAFF_SESSION_SECRET) logs every device out.
//   - If STAFF_PIN is not set the protected routes fail CLOSED (503).

import crypto from 'crypto';
import type { NextApiRequest, NextApiResponse } from 'next';

export const STAFF_COOKIE = 'fpg_staff';
export const STAFF_SESSION_DAYS = 14;

function signingKey(): string | null {
  const pin = process.env.STAFF_PIN;
  if (!pin) return null;
  // Optional separate secret; falls back to the PIN itself.
  return `${process.env.STAFF_SESSION_SECRET || ''}:${pin}`;
}

function hmac(value: string, key: string): string {
  return crypto.createHmac('sha256', key).update(value).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export function isStaffConfigured(): boolean {
  return !!process.env.STAFF_PIN;
}

/** Constant-time check of a submitted passphrase against STAFF_PIN. */
export function checkStaffPin(submitted: unknown): boolean {
  const pin = process.env.STAFF_PIN;
  if (!pin || typeof submitted !== 'string') return false;
  // Hash both sides so lengths match and timingSafeEqual can be used.
  const a = crypto.createHash('sha256').update(submitted.trim()).digest('hex');
  const b = crypto.createHash('sha256').update(pin).digest('hex');
  return safeEqual(a, b);
}

export function createStaffToken(): string | null {
  const key = signingKey();
  if (!key) return null;
  const expiresAt = Date.now() + STAFF_SESSION_DAYS * 24 * 60 * 60 * 1000;
  return `${expiresAt}.${hmac(String(expiresAt), key)}`;
}

export function isStaffRequest(req: NextApiRequest): boolean {
  const key = signingKey();
  const token = req.cookies?.[STAFF_COOKIE];
  if (!key || !token) return false;
  const [expires, sig] = token.split('.');
  if (!expires || !sig) return false;
  const expiresAt = Number(expires);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  return safeEqual(sig, hmac(expires, key));
}

/**
 * Call at the top of a protected API route:
 *   if (!requireStaff(req, res)) return;
 * Sends 503 when staff access isn't configured, 401 when not logged in.
 */
export function requireStaff(req: NextApiRequest, res: NextApiResponse): boolean {
  if (!isStaffConfigured()) {
    res.status(503).json({ error: 'Staff access is not configured (STAFF_PIN missing).' });
    return false;
  }
  if (!isStaffRequest(req)) {
    res.status(401).json({ error: 'Please sign in again: open the invoice builder in a new tab, sign in, then retry.' });
    return false;
  }
  res.setHeader('Cache-Control', 'private, no-store');
  return true;
}

export function staffCookieHeader(token: string | null): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  if (!token) {
    return `${STAFF_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`;
  }
  const maxAge = STAFF_SESSION_DAYS * 24 * 60 * 60;
  return `${STAFF_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
