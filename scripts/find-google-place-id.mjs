// scripts/find-google-place-id.mjs
//
// One-off helper: prints the Google Place ID(s) matching our business, so the
// right one can be put in GOOGLE_PLACE_ID. Uses one Places "Text Search" call.
//
//   GOOGLE_PLACES_API_KEY=your-key node scripts/find-google-place-id.mjs
//   GOOGLE_PLACES_API_KEY=your-key node scripts/find-google-place-id.mjs "other search words"
//
// Pick the result whose name is the business (not just the street address)
// and whose rating/review count match what Google Maps shows.

const key = process.env.GOOGLE_PLACES_API_KEY;
if (!key) {
  console.error('Set GOOGLE_PLACES_API_KEY first (see the setup guide).');
  process.exit(1);
}
const query = process.argv[2] || 'FluidPower Group, 44A Murrell St, Wangaratta VIC 3677';

const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Goog-Api-Key': key,
    'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount',
  },
  body: JSON.stringify({ textQuery: query, regionCode: 'AU' }),
});
const data = await res.json();
if (!res.ok) {
  console.error(`Google answered ${res.status}:`, data?.error?.message || data);
  process.exit(1);
}
if (!data.places?.length) {
  console.log('No matches. Try other search words as the first argument.');
  process.exit(0);
}
for (const p of data.places) {
  console.log(`\n${p.displayName?.text}\n  ${p.formattedAddress}\n  rating ${p.rating ?? '-'} from ${p.userRatingCount ?? 0} reviews\n  GOOGLE_PLACE_ID=${p.id}`);
}
