// Microsoft Clarity: free, anonymous session replays and heatmaps.
//
// Used to see where Google Ads visitors give up (for example which Hose360 step).
// OFF unless NEXT_PUBLIC_CLARITY_ID is set (the project ID from clarity.microsoft.com,
// Settings > Overview, e.g. "abc123xyz"). Even then it only records on the real site
// (www.fluidpowergroup.com.au), never on localhost or preview deployments, and never
// on staff / supplier browsers (see lib/internalDevice.ts).
//
// Google Ads visits are tagged so they can be filtered in Clarity:
// Filters > Custom tags > traffic_source = google_ads. A visit counts as an ad visit
// when it lands with a gclid / gbraid / wbraid in the URL (Google Ads auto-tagging);
// the tag is kept for the rest of that browser tab's visit.
//
// Privacy: set masking to "Strict" in Clarity (Settings > Masking) so names,
// addresses and other typed text are never recorded.

import { INTERNAL_DEVICE_BOOT_SCRIPT } from './internalDevice';

const rawId = process.env.NEXT_PUBLIC_CLARITY_ID || '';
// Project IDs are short letters/digits; anything else is ignored rather than
// pasted into a script.
export const CLARITY_ID = /^[a-z0-9]{5,20}$/i.test(rawId) ? rawId : '';

export const clarityBootScript = (id: string): string => `
  ${INTERNAL_DEVICE_BOOT_SCRIPT}
  (function () {
    try {
      var host = window.location.hostname;
      var isProd = host === 'www.fluidpowergroup.com.au' || host === 'fluidpowergroup.com.au';
      var debug = false;
      try { debug = localStorage.getItem('clarity_debug') === '1'; } catch (e) {}
      if (window.__fpgInternal || (!isProd && !debug)) return;

      (function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", "${id}");

      var q = new URLSearchParams(window.location.search);
      var fromAds = q.has('gclid') || q.has('gbraid') || q.has('wbraid');
      try {
        if (fromAds) sessionStorage.setItem('fpg_ads_visit', '1');
        fromAds = fromAds || sessionStorage.getItem('fpg_ads_visit') === '1';
      } catch (e) {}
      window.clarity('set', 'traffic_source', fromAds ? 'google_ads' : 'other');
    } catch (e) {
      // Recording must never break the site.
    }
  })();
`;
