// components/invoice/SectionCard.tsx
//
// Collapsible section shell used by every panel on the Invoice Builder page
// (tracking table, invoice/quote builder, customer directory). Website palette:
// brand gold #ecb444 (tailwind `primary`) on near-black #18181b, white cards.

import React from 'react';

export type SectionIcon = 'chart' | 'document' | 'quote' | 'users' | 'box';

const ICON_PATHS: Record<SectionIcon, string> = {
  chart: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
  document: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  quote: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
  users: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z',
  box: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
};

export function SvgIcon({ path, className = 'w-5 h-5' }: { path: string; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={path} />
    </svg>
  );
}

interface SectionCardProps {
  icon: SectionIcon;
  title: string;
  subtitle?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  /** Controls shown on the right of the header (clicks do not toggle the section). */
  actions?: React.ReactNode;
  /** 'dark' marks quotation mode so it is obvious which document is being built. */
  tone?: 'light' | 'dark';
  className?: string;
  children?: React.ReactNode;
}

export default function SectionCard({
  icon, title, subtitle, open, onToggle, actions, tone = 'light', className = '', children,
}: SectionCardProps) {
  const dark = tone === 'dark';
  return (
    <section
      className={`rounded-2xl bg-white shadow-sm ring-1 ${dark ? 'ring-zinc-800' : 'ring-zinc-200'} overflow-hidden ${className}`}
    >
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={onToggle}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(); }
        }}
        className={`relative flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6 sm:py-4 cursor-pointer select-none transition-colors ${
          dark ? 'bg-zinc-900 hover:bg-zinc-800' : 'bg-white hover:bg-amber-50/60'
        }`}
      >
        <span className="absolute left-0 top-0 bottom-0 w-1.5 bg-primary" aria-hidden="true" />
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            dark ? 'bg-primary text-zinc-900' : 'bg-zinc-900 text-primary'
          }`}
        >
          <SvgIcon path={ICON_PATHS[icon]} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={`text-lg sm:text-xl font-bold leading-tight ${dark ? 'text-white' : 'text-zinc-900'}`}>{title}</h2>
          {subtitle && (
            <p className={`text-xs sm:text-sm mt-0.5 ${dark ? 'text-zinc-300' : 'text-zinc-500'}`}>{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-2 sm:gap-3 ml-auto">
          {actions && (
            <div className="flex items-center gap-2" onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
              {actions}
            </div>
          )}
          <svg
            className={`w-5 h-5 shrink-0 transition-transform ${open ? 'rotate-180' : ''} ${dark ? 'text-primary' : 'text-zinc-700'}`}
            fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>
      {open && <div className={`border-t ${dark ? 'border-zinc-800' : 'border-zinc-200'}`}>{children}</div>}
    </section>
  );
}
