// lib/google-reviews/types.ts
// Shared by the server fetch (getGoogleRating.ts) and the badge component.
// Kept separate so client code never imports the server module.

export type GoogleRating = {
  rating: number; // e.g. 4.9
  count: number; // number of Google reviews
  /** Where the numbers came from (for debugging; not shown on the page). */
  source: 'google' | 'cache' | 'stale' | 'fallback';
};

/** Last hand-checked numbers (2026-12-07, Google Maps listing), shown until Google is set up or if it fails. */
export const FALLBACK_RATING: GoogleRating = { rating: 5.0, count: 22, source: 'fallback' };
