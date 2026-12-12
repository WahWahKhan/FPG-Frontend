// components/invoice/StaffGate.tsx
// Staff passphrase screen in front of the invoice builder (see lib/staffAuth.ts).
// Once unlocked, an HttpOnly cookie (14 days) is sent automatically with every
// same-origin fetch, so the customer autocomplete and Customer Directory keep
// working in real time with no further prompts on that browser.

import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { markInternalDevice } from '../../lib/internalDevice';

type GateState = 'checking' | 'locked' | 'open' | 'unconfigured';

export default function StaffGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GateState>('checking');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/staff/session', { credentials: 'same-origin' })
      .then(r => r.json())
      .then((d: { staff?: boolean; configured?: boolean }) => {
        if (d.configured === false) setState('unconfigured');
        else {
          // Staff device: stop GA4 / Meta tracking here from now on.
          if (d.staff) markInternalDevice();
          setState(d.staff ? 'open' : 'locked');
        }
      })
      .catch(() => setState('locked'));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/staff/session', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      if (r.ok) {
        markInternalDevice();
        setPin('');
        setState('open');
      } else {
        const d = await r.json().catch(() => ({}));
        setError(d.error || 'That passphrase did not work. Try again.');
      }
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  if (state === 'open') return <>{children}</>;

  return (
    <div className="min-h-screen bg-[#191919] flex items-center justify-center px-4 py-16">
      <Head>
        <title>Staff access - FluidPower Group</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-black/60 p-8 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-yellow-400">FluidPower Group</p>
        <h1 className="mt-2 text-2xl font-bold text-white">Staff access</h1>

        {state === 'checking' && <p className="mt-4 text-sm text-gray-300">Checking access…</p>}

        {state === 'unconfigured' && (
          <p className="mt-4 text-sm text-gray-300">
            Staff access is not set up on this deployment yet. Add the <code className="text-yellow-400">STAFF_PIN</code> environment variable in Vercel and redeploy.
          </p>
        )}

        {state === 'locked' && (
          <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
            <label htmlFor="staff-pin" className="text-sm text-gray-300">
              Enter the staff passphrase to open the invoice and quote builder.
            </label>
            <input
              id="staff-pin"
              type="password"
              autoComplete="current-password"
              autoFocus
              value={pin}
              onChange={e => setPin(e.target.value)}
              className="w-full rounded-full border border-white/20 bg-white/10 px-5 py-3 text-white placeholder-gray-500 outline-none focus:border-yellow-400"
              placeholder="Staff passphrase"
            />
            {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
            <button
              type="submit"
              disabled={busy || !pin.trim()}
              className="rounded-full border border-yellow-300 bg-yellow-400 px-6 py-3 font-bold text-black shadow-[0_10px_30px_rgba(250,204,21,0.4),inset_0_2px_0_rgba(255,255,255,0.8)] transition hover:-translate-y-0.5 hover:bg-black hover:text-white hover:border-white/20 disabled:opacity-50 disabled:hover:translate-y-0"
            >
              {busy ? 'Checking…' : 'Unlock'}
            </button>
            <p className="text-xs text-gray-500">Stays unlocked on this browser for 14 days.</p>
          </form>
        )}
      </div>
    </div>
  );
}
