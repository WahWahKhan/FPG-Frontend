import { useId } from 'react';
import type { NoticeTheme } from '../../../lib/notice/types';

const STAR = 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z';

/** The glossy picture on the card and tab, one per theme. */
export default function Emblem({ theme, className }: { theme: NoticeTheme; className?: string }) {
  // Unique per instance, so the card's and the tab's gradients never clash.
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gold = `url(#g${id})`;
  const green = `url(#e${id})`;
  const red = `url(#r${id})`;

  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#FFF3B0" />
          <stop offset="0.5" stopColor="#FACC15" />
          <stop offset="1" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id={`e${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4ADE80" />
          <stop offset="1" stopColor="#166534" />
        </linearGradient>
        <linearGradient id={`r${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F87171" />
          <stop offset="1" stopColor="#B91C1C" />
        </linearGradient>
      </defs>

      {theme === 'christmas' && (
        <>
          <rect x="21" y="37" width="6" height="7" rx="1.5" fill="#92400E" />
          <path d="M24 9l10 13h-5l8 10h-6l7 8H10l7-8h-6l8-10h-5z" fill={green} stroke="#14532D" strokeWidth="1" strokeLinejoin="round" />
          <circle cx="20" cy="24" r="2.2" fill={red} />
          <circle cx="29" cy="30" r="2.2" fill={gold} />
          <circle cx="18" cy="35" r="2.2" fill={gold} />
          <circle cx="28" cy="37" r="2.2" fill={red} />
          <path d={STAR} transform="translate(16.8 1) scale(0.6)" fill={gold} stroke="#B45309" strokeWidth="1" />
        </>
      )}
      {theme === 'newyear' && (
        <>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <g key={a} transform={`rotate(${a} 24 24)`}>
              <path d="M24 5v10" stroke={a % 90 ? '#A855F7' : '#F59E0B'} strokeWidth="3.2" strokeLinecap="round" />
              <circle cx="24" cy="19" r="1.4" fill="#F43F5E" />
            </g>
          ))}
          <path d={STAR} transform="translate(16.8 16.8) scale(0.6)" fill={gold} />
        </>
      )}
      {theme === 'easter' && (
        <>
          <path d="M24 5c9 0 15 14 15 23 0 9-6.700 15-15 15S9 37 9 28C9 19 15 5 24 5z" fill="#A78BFA" stroke="#6D28D9" strokeWidth="1.2" />
          <path d="M10.500 21l4.500 4 4.500-4 4.500 4 4.500-4 4.500 4 4.500-4" fill="none" stroke={gold} strokeWidth="3" strokeLinejoin="round" />
          <path d="M9.500 31c5 3 9 3 14.500 0s10-3 14.500 0" fill="none" stroke="#F9A8D4" strokeWidth="3" />
          <ellipse cx="18" cy="13" rx="3" ry="5" transform="rotate(30 18 13)" fill="#fff" opacity="0.55" />
        </>
      )}
      {theme === 'holiday' && (
        <>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <path key={a} d="M24 4v6" transform={`rotate(${a} 24 24)`} stroke="#F59E0B" strokeWidth="3.500" strokeLinecap="round" />
          ))}
          <circle cx="24" cy="24" r="10.500" fill={gold} stroke="#B45309" strokeWidth="1" />
        </>
      )}
      {theme === 'delivery' && (
        <>
          <rect x="4" y="13" width="24" height="20" rx="3" fill={gold} stroke="#B45309" strokeWidth="1" />
          <path d="M28 19h9l7 8v6H28z" fill="#3F3F46" />
          <path d="M32 22h4l3.500 4.500H32z" fill="#BAE6FD" />
          <circle cx="13" cy="35" r="4.500" fill="#18181B" stroke="#fff" strokeWidth="2" />
          <circle cx="35" cy="35" r="4.500" fill="#18181B" stroke="#fff" strokeWidth="2" />
        </>
      )}
      {theme === 'sale' && (
        <>
          <path d="M6 8a2 2 0 0 1 2-2h15l19 19-17 17L6 23z" fill={red} stroke="#7F1D1D" strokeWidth="1" strokeLinejoin="round" />
          <circle cx="14" cy="14" r="3" fill="#fff" />
          <path d={STAR} transform="translate(17 17) scale(0.7)" fill={gold} />
        </>
      )}
      {theme === 'info' && (
        <>
          <path d="M24 6c-8 0-12 6-12 14v8l-4 7h32l-4-7v-8c0-8-4-14-12-14z" fill={gold} stroke="#B45309" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M19 39a5 5 0 0 0 10 0z" fill="#B45309" />
          <ellipse cx="18.500" cy="17" rx="2.500" ry="6" transform="rotate(20 18.500 17)" fill="#fff" opacity="0.6" />
        </>
      )}
    </svg>
  );
}
