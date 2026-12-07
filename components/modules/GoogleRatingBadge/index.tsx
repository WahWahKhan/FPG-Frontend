// components/modules/GoogleRatingBadge/index.tsx
//
// The "★★★★★ 5.0 · 22 Google reviews" pill used on the home page hero and the
// Wangaratta page. The numbers come from getGoogleRating() in each page's
// getStaticProps, so both places always show the same, current values.

import React from "react";
import { FALLBACK_RATING, type GoogleRating } from "../../../lib/google-reviews/types";

// Opens the "FluidPower Group Pty Ltd" business listing (with its reviews) by its
// fixed Google Maps ID (CID), checked 2026-12-07. The older short link
// maps.app.goo.gl/GDww... opens the bare "44A Murrell St" address pin instead.
export const GOOGLE_MAPS_LISTING_URL = "https://www.google.com/maps?cid=1929762617821758119";

type Props = {
  /** From getGoogleRating() in getStaticProps. Missing = last hand-checked numbers. */
  rating?: GoogleRating;
  className?: string;
};

export default function GoogleRatingBadge({ rating = FALLBACK_RATING, className }: Props) {
  const value = rating.rating.toFixed(1);
  const filled = Math.max(0, Math.min(5, Math.round(rating.rating)));
  const reviews = `${rating.count} Google review${rating.count === 1 ? "" : "s"}`;

  return (
    <a
      href={GOOGLE_MAPS_LISTING_URL}
      target="_blank"
      rel="noreferrer"
      aria-label={`${value} stars from ${reviews}. Opens our Google Maps listing`}
      className={className}
      data-rating-source={rating.source}
    >
      <span aria-hidden="true" className="tracking-wider">
        <span className="text-amber-500">{"★".repeat(filled)}</span>
        <span className="text-slate-300">{"★".repeat(5 - filled)}</span>
      </span>
      <span className="font-semibold text-black">{value}</span>
      <span className="text-slate-400" aria-hidden="true">·</span>
      <span>{reviews}</span>
    </a>
  );
}
