// Staff / supplier device flag: keeps our own activity out of GA4 and the Meta Pixel.
//
// Staff build carts to make invoices and run "dev:" test orders through checkout,
// which fired add_to_cart, begin_checkout and even purchase (at the FULL cart
// value) as if a customer had done it. Once a browser is marked here it sends no
// GA4 hits at all (page views included) and no Meta Pixel events, for good.
//
// A browser is marked when it:
//   - unlocks the Invoice Builder staff screen (StaffGate), or opens it with an
//     existing staff session,
//   - types the Invoice Builder code or a "dev:" code at checkout (ShippingForm),
//   - opens any page with ?fpg_internal=1 (do this once on each staff/supplier
//     phone and computer). ?fpg_internal=0 unmarks it.
// The flag lives in localStorage, so it is per browser: clearing site data or a
// private window starts unmarked again.

export const INTERNAL_DEVICE_KEY = 'fpg_internal_device';
export const GA4_MEASUREMENT_ID = 'G-1868GVBDGX';

export const isInternalDevice = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(INTERNAL_DEVICE_KEY) === '1';
  } catch {
    return false;
  }
};

export const markInternalDevice = (): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(INTERNAL_DEVICE_KEY, '1');
  } catch {
    // Storage blocked: nothing to remember, tracking just stays as it was.
  }
  // Google's own opt-out switch: gtag stops sending anything from this page on.
  (window as unknown as Record<string, unknown>)[`ga-disable-${GA4_MEASUREMENT_ID}`] = true;
};

export const unmarkInternalDevice = (): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(INTERNAL_DEVICE_KEY);
  } catch {
    // ignore
  }
  (window as unknown as Record<string, unknown>)[`ga-disable-${GA4_MEASUREMENT_ID}`] = false;
};

// Inline snippet for _app.tsx, run before gtag('config') and the pixel init so
// even the first page view of a marked browser is never sent. Also applies the
// ?fpg_internal=1 / =0 switch. Kept as a string because it runs as a plain
// <Script>, before React.
export const INTERNAL_DEVICE_BOOT_SCRIPT = `
  try {
    var __fpgQ = new URLSearchParams(window.location.search).get('fpg_internal');
    if (__fpgQ === '1') localStorage.setItem('${INTERNAL_DEVICE_KEY}', '1');
    if (__fpgQ === '0') localStorage.removeItem('${INTERNAL_DEVICE_KEY}');
    window.__fpgInternal = localStorage.getItem('${INTERNAL_DEVICE_KEY}') === '1';
    if (window.__fpgInternal) window['ga-disable-${GA4_MEASUREMENT_ID}'] = true;
  } catch (e) { window.__fpgInternal = false; }
`;
