// lib/notice/types.ts
// The site-wide announcement shown by the corner card (components/modules/SiteNotice).

export const NOTICE_THEMES = ['christmas', 'newyear', 'easter', 'holiday', 'delivery', 'sale', 'info'] as const;
export type NoticeTheme = (typeof NOTICE_THEMES)[number];

export interface SiteNotice {
  /** Changes when the wording or dates change, so the card pops up again. */
  id: string;
  theme: NoticeTheme;
  title: string;
  /** Plain paragraphs. */
  text: string[];
  /** "Label: value" lines, drawn as a small date table. */
  rows: { label: string; value: string }[];
  /** Optional button. Without it the card just says "Got it". */
  link: { href: string; label: string } | null;
  /** Optional sentence shown on the checkout page. */
  checkoutText: string;
}
