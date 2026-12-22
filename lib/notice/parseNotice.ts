// lib/notice/parseNotice.ts
// Picks the corner-card notice out of the news banner sheet. No code change is
// needed for a new announcement: add a row with type "popup".
//
// Columns (A to H are the banner's own, I and J are only used by popup rows):
//   A type         popup
//   B title        e.g. Christmas despatch dates
//   C description  lines separated by |   A line "Label: value" becomes a table row
//   D href         optional button link: /contact, https://..., tel:..., mailto:...
//   E ctaText      optional button text
//   F active       TRUE = live, PREVIEW = only with ?notice=preview, FALSE = off
//   G startDate    YYYY-MM-DD, optional, Melbourne date
//   H endDate      YYYY-MM-DD, optional, last day it shows
//   I theme        christmas, newyear, easter, holiday, delivery, sale, info
//                  (optional: guessed from the title)
//   J checkoutText optional sentence shown on the checkout page

import { parseCsvLine } from '../banner/fetchBannerItems';
import { NOTICE_THEMES, type NoticeTheme, type SiteNotice } from './types';

export function melbourneDate(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Melbourne' }).format(now);
}

function guessTheme(title: string): NoticeTheme {
  if (/christmas|xmas/i.test(title)) return 'christmas';
  if (/new year/i.test(title)) return 'newyear';
  if (/easter/i.test(title)) return 'easter';
  if (/holiday|closed|closure|break/i.test(title)) return 'holiday';
  if (/sale|deal|% off|discount/i.test(title)) return 'sale';
  if (/despatch|dispatch|delivery|courier|shipping/i.test(title)) return 'delivery';
  return 'info';
}

/** Only links that cannot run script; anything else is dropped. */
function safeHref(href: string): string {
  return /^(\/(?![/\\])|https:\/\/|tel:|mailto:)/i.test(href) ? href : '';
}

/** Short stable hash of the visible content. */
function hash(value: string): string {
  let h = 5381;
  for (let i = 0; i < value.length; i++) h = ((h << 5) + h + value.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** A date cell that is filled in but not YYYY-MM-DD hides the notice. */
const isDate = (v: string) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v);

/**
 * The first popup row that is current. In preview mode, rows marked PREVIEW win
 * and dates are ignored, so a future notice can be checked before it goes live.
 */
export function parseNotice(csv: string, preview = false, now: Date = new Date()): SiteNotice | null {
  const today = melbourneDate(now);
  const rows = csv
    .split('\n')
    .slice(1)
    .map((line) => parseCsvLine(line.trim()))
    .filter((v) => (v[0] || '').toLowerCase() === 'popup' && v[1]);

  const status = (v: string[]) => (v[5] || '').toLowerCase();
  const isCurrent = (v: string[]) => {
    const start = v[6] || '';
    const end = v[7] || '';
    if (!isDate(start) || !isDate(end)) return false;
    return (!start || start <= today) && (!end || end >= today);
  };

  const row =
    (preview ? rows.find((v) => status(v) === 'preview') : undefined) ||
    rows.find((v) => status(v) === 'true' && isCurrent(v));
  if (!row) return null;

  const [, title, description = '', href = '', ctaText = ''] = row;
  const theme = (row[8] || '').toLowerCase().replace(/[^a-z]/g, '') as NoticeTheme;
  const checkoutText = row[9] || '';

  const text: string[] = [];
  const table: SiteNotice['rows'] = [];
  for (const line of description.split('|').map((l) => l.trim()).filter(Boolean)) {
    const match = line.match(/^([^:]{1,32}):\s+(.+)$/);
    if (match) table.push({ label: match[1].trim(), value: match[2].trim() });
    else text.push(line);
  }

  const link = safeHref(href) && ctaText ? { href: safeHref(href), label: ctaText } : null;

  return {
    id: hash([title, description, row[6], row[7]].join('|')),
    theme: NOTICE_THEMES.includes(theme) ? theme : guessTheme(title),
    title,
    text,
    rows: table,
    link,
    checkoutText,
  };
}
