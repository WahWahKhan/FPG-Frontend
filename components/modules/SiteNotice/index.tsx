// Site-wide announcement: a corner card that shrinks into a small tab.
// The words, dates and theme come from the news banner Google Sheet (rows of
// type "popup", see lib/notice/parseNotice.ts), so no code change is needed.
import { useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { AnimatePresence, motion } from 'framer-motion';
import { CartContext } from 'context/CartWrapper';
import Emblem from './Emblem';
import { isNoticePreview, useSiteNotice } from './useSiteNotice';
import styles from './SiteNotice.module.css';

const OPEN_AFTER_MS = 2000;
const SHRINK_AFTER_MS = 12000;
// Remembers only which notice this browser has already popped up. No personal data.
const SEEN_KEY = 'fpg-notice-seen';
// Checkout has its own line; the confirmation page has the review popup.
const HIDDEN_ON = ['/checkout', '/order-confirmation', '/invoice-builder'];

export default function SiteNotice() {
  const { pathname } = useRouter();
  const { open: isCartOpen } = useContext(CartContext);
  const notice = useSiteNotice();
  const [view, setView] = useState<'waiting' | 'card' | 'tab'>('waiting');
  // Once the visitor touches or hovers the card, it stays until they close it.
  const [engaged, setEngaged] = useState(false);
  const hidden = isCartOpen || HIDDEN_ON.includes(pathname);

  useEffect(() => {
    if (!notice || hidden || view !== 'waiting') return;
    let seen = false;
    try {
      seen = !isNoticePreview() && localStorage.getItem(SEEN_KEY) === notice.id;
    } catch {
      // Storage blocked: just show it.
    }
    const timer = window.setTimeout(
      () => {
        setView(seen ? 'tab' : 'card');
        try {
          localStorage.setItem(SEEN_KEY, notice.id);
        } catch {
          // Nothing to do.
        }
      },
      seen ? 0 : OPEN_AFTER_MS
    );
    return () => window.clearTimeout(timer);
  }, [notice, hidden, view]);

  useEffect(() => {
    if (view !== 'card' || engaged || hidden) return;
    const timer = window.setTimeout(() => setView('tab'), SHRINK_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [view, engaged, hidden]);

  if (!notice || hidden) return null;
  const shrink = () => {
    setView('tab');
    setEngaged(false);
  };

  return (
    <AnimatePresence mode="wait">
      {view === 'card' && (
        <motion.aside
          key="card"
          className={`${styles.card} ${styles[notice.theme]}`}
          aria-labelledby="site-notice-title"
          initial={{ opacity: 0, y: 80, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 40, scale: 0.6, x: -60 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          style={{ originX: 0, originY: 1 }}
          onPointerEnter={() => setEngaged(true)}
          onPointerDown={() => setEngaged(true)}
          onFocus={() => setEngaged(true)}
          onKeyDown={(e) => e.key === 'Escape' && shrink()}
        >
          <button type="button" onClick={shrink} className={`glass-btn ${styles.close}`} aria-label="Close">
            <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>

          <div className={styles.banner} aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <span
                key={i}
                className={styles.speck}
                style={{ left: `${(i * 37) % 97}%`, animationDelay: `-${(i * 1.3) % 5}s` }}
              />
            ))}
          </div>
          <div className={styles.medallion}>
            <Emblem theme={notice.theme} className={styles.emblem} />
          </div>

          <div className={styles.body}>
            <h2 id="site-notice-title" className="text-xl font-bold text-gray-900 mb-2">
              {notice.title}
            </h2>
            {notice.text.map((line) => (
              <p key={line} className="text-gray-600 text-sm mb-3">
                {line}
              </p>
            ))}
            {notice.rows.length > 0 && (
              <dl className={styles.rows}>
                {notice.rows.map((row) => (
                  <div key={row.label + row.value} className={styles.row}>
                    <dt>{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {notice.link && (
              <a href={notice.link.href} onClick={shrink} className={`glass-btn glass-btn-gold ${styles.cta}`}>
                {notice.link.label}
              </a>
            )}
            <button type="button" onClick={shrink} className={`btn-plain ${styles.later}`}>
              Got it
            </button>
          </div>
        </motion.aside>
      )}
      {view === 'tab' && (
        <motion.button
          key="tab"
          type="button"
          className={`glass-btn ${styles.tab} ${styles[notice.theme]}`}
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
          onClick={() => {
            setEngaged(true);
            setView('card');
          }}
        >
          <span className={styles.tabIcon}>
            <span>
              <Emblem theme={notice.theme} />
            </span>
          </span>
          <span className={styles.tabText}>{notice.title}</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
