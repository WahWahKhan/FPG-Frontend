// lib/google-reviews/getGoogleRating.ts
//
// Server-side only (call it from getStaticProps). Reads the business's star
// rating and review count from the Google Places API (New) so the review
// badges on the home page and the Wangaratta page stay current by themselves.
//
// Cost control: Google is asked at most once every REFRESH_HOURS, across every
// server, build and preview deploy, because the answer is kept in Upstash.
// That is about 60 calls a month. The rating and userRatingCount fields fall
// under Google's "Place Details Enterprise" SKU, which has a free monthly cap
// (1,000 calls when this was written, Dec 2026), so 60 calls stays well inside it.
//
// Google is ONLY asked when Upstash answered. Without the shared cache, every
// server copy on Vercel would ask Google on each page rebuild (the home page can
// rebuild every 5 minutes), which could pass the free cap. So no Upstash means
// no Google calls: the badge keeps the last numbers it has.
//
// Never fails: if the key or Place ID is missing, or Google or Upstash is down,
// it returns the last good numbers, and FALLBACK as the final resort.
//
// Env (server only, never NEXT_PUBLIC_):
//   GOOGLE_PLACES_API_KEY  API key restricted to "Places API (New)"
//   GOOGLE_PLACE_ID        the business listing's Place ID (starts "ChIJ...")
//   UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN  (already set for the site)

import { Redis } from '@upstash/redis';
import { FALLBACK_RATING, type GoogleRating } from './types';

export type { GoogleRating } from './types';

const REFRESH_HOURS = 12;
const CACHE_KEY = 'google-rating:v1';
const GOOGLE_TIMEOUT_MS = 4000;

type Stored = { rating: number; count: number; fetchedAt: number };

let redis: Redis | null | undefined;
function getRedis(): Redis | null {
  if (redis !== undefined) return redis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  // One quick retry only: the badge has a fallback, so a slow Upstash must not
  // hold up the page (the client's default is 5 retries with backoff).
  redis = url && token ? new Redis({ url, token, retry: { retries: 1, backoff: () => 200 } }) : null;
  return redis;
}

// Per-server copy, so pages regenerating every few minutes don't hit Upstash each time.
let memory: Stored | null = null;

// Not a type guard on purpose: a stale value is still a Stored we may fall back to.
const isFresh = (s: Stored | null): boolean =>
  !!s && Date.now() - s.fetchedAt < REFRESH_HOURS * 3600 * 1000;

const toRating = (s: Stored, source: GoogleRating['source']): GoogleRating => ({
  rating: s.rating,
  count: s.count,
  source,
});

/** reachable=false when Upstash isn't configured or didn't answer. */
async function readStored(): Promise<{ reachable: boolean; value: Stored | null }> {
  try {
    const r = getRedis();
    if (!r) {
      console.warn('google-rating: Upstash not configured, so Google is not asked');
      return { reachable: false, value: null };
    }
    const s = await r.get<Stored>(CACHE_KEY);
    const ok = s && typeof s.rating === 'number' && typeof s.count === 'number';
    return { reachable: true, value: ok ? s : null };
  } catch (err) {
    console.warn('google-rating: Upstash read failed, so Google is not asked:', (err as Error).message);
    return { reachable: false, value: null };
  }
}

async function writeStored(s: Stored): Promise<void> {
  try {
    // No expiry: an old value is still the best fallback if Google is down.
    await getRedis()?.set(CACHE_KEY, s);
  } catch (err) {
    console.warn('google-rating: Upstash write failed:', (err as Error).message);
  }
}

async function fetchFromGoogle(apiKey: string, placeId: string): Promise<Stored | null> {
  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
      headers: {
        'X-Goog-Api-Key': apiKey,
        // Only these two fields, which keeps the call on the cheapest SKU that has them.
        'X-Goog-FieldMask': 'rating,userRatingCount',
      },
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    });
    if (!res.ok) {
      // Google's error body can be long; the status and first line are enough.
      const body = (await res.text()).slice(0, 200).replace(/\s+/g, ' ');
      console.warn(`google-rating: Places API ${res.status}: ${body}`);
      return null;
    }
    const data = (await res.json()) as { rating?: number; userRatingCount?: number };
    if (typeof data.rating !== 'number' || typeof data.userRatingCount !== 'number') {
      console.warn('google-rating: Places API answer had no rating/userRatingCount');
      return null;
    }
    return { rating: data.rating, count: data.userRatingCount, fetchedAt: Date.now() };
  } catch (err) {
    console.warn('google-rating: Places API request failed:', (err as Error).message);
    return null;
  }
}

export async function getGoogleRating(): Promise<GoogleRating> {
  if (memory && isFresh(memory)) return toRating(memory, 'cache');

  const { reachable, value: stored } = await readStored();
  if (stored && isFresh(stored)) {
    memory = stored;
    return toRating(stored, 'cache');
  }

  if (!reachable) {
    // No shared cache: don't ask Google (see top of file). Keep what we have.
    return memory ? toRating(memory, 'stale') : FALLBACK_RATING;
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  const placeId = process.env.GOOGLE_PLACE_ID;
  if (apiKey && placeId) {
    const fresh = await fetchFromGoogle(apiKey, placeId);
    if (fresh) {
      memory = fresh;
      await writeStored(fresh);
      return toRating(fresh, 'google');
    }
  }

  // Google not set up or not answering: last good numbers, then the hand-checked ones.
  if (stored) {
    memory = { ...stored, fetchedAt: Date.now() - (REFRESH_HOURS - 1) * 3600 * 1000 }; // retry in ~1h
    return toRating(stored, 'stale');
  }
  return FALLBACK_RATING;
}
