import styles from './ReviewPopup.module.css';

// Google's direct "write a review" link for the business listing: one tap opens
// the star + comment box (Google asks the customer to sign in first if needed).
const GOOGLE_REVIEW_URL = 'https://search.google.com/local/writereview?placeid=ChIJfy1tJfHbJmsRpwIYaODkxxo';

const STAR_PATH = 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z';

/** Review prompt on the order confirmation page. The page decides when it shows. */
export default function ReviewPopup({ onClose }: { onClose: () => void }) {
  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-popup-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} className={`glass-btn ${styles.close}`} aria-label="Close">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>

        {/* Google G logo */}
        <div className={styles.logo}>
          <svg width="34" height="34" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#4285F4" d="M44.5 20H24v8h11.7C34.2 33.6 29.7 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 2.9l6-6C34.5 6.1 29.5 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20c11 0 19.7-8 19.7-20 0-1.3-.1-2.7-.2-4z" />
            <path fill="#34A853" d="M6.3 14.7l6.6 4.8C14.5 16 19 13 24 13c3 0 5.8 1.1 7.9 2.9l6-6C34.5 6.1 29.5 4 24 4c-7.7 0-14.4 4.4-17.7 10.7z" />
            <path fill="#FBBC05" d="M24 44c5.4 0 10.3-1.9 14.1-5l-6.5-5.3C29.8 35.5 27 36.5 24 36.5c-5.7 0-10.5-3.8-12.2-9l-6.6 5.1C8.9 39.8 15.9 44 24 44z" />
            <path fill="#EA4335" d="M44.5 20H24v8h11.7c-.8 2.3-2.3 4.3-4.3 5.7l6.5 5.3C42 35.3 44.5 30 44.5 24c0-1.3-.1-2.7-.2-4z" />
          </svg>
        </div>

        {/* The stars open the same review box as the button below. */}
        <a
          href={GOOGLE_REVIEW_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClose}
          className={styles.stars}
          aria-label="Rate us on Google"
        >
          {/* One set of gradients, shared by all five stars */}
          <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
            <defs>
              <linearGradient id="reviewStarBody" x1="0" y1="0" x2="0.35" y2="1">
                <stop offset="0" stopColor="#FFF3B0" />
                <stop offset="0.45" stopColor="#FACC15" />
                <stop offset="1" stopColor="#D97706" />
              </linearGradient>
              <linearGradient id="reviewStarShine" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
                <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.1" />
              </linearGradient>
              <clipPath id="reviewStarClip">
                <path d={STAR_PATH} />
              </clipPath>
            </defs>
          </svg>
          {[1, 2, 3, 4, 5].map((s) => (
            <svg key={s} className={styles.star} viewBox="0 0 24 24" aria-hidden="true">
              <path d={STAR_PATH} fill="url(#reviewStarBody)" stroke="#B45309" strokeWidth="0.6" strokeLinejoin="round" />
              <g clipPath="url(#reviewStarClip)">
                <ellipse cx="10" cy="6" rx="11" ry="6.5" fill="url(#reviewStarShine)" />
              </g>
              <path d={STAR_PATH} fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="0.7" strokeLinejoin="round" transform="translate(12 12) scale(0.84) translate(-12 -12)" />
            </svg>
          ))}
        </a>

        <h2 id="review-popup-title" className="text-xl font-bold text-gray-900 mb-2">Enjoyed your ordering experience?</h2>
        <p className="text-gray-600 text-sm mb-6">
          Help other customers find us by leaving a quick Google review. It takes less than 30 seconds!
        </p>

        <a
          href={GOOGLE_REVIEW_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClose}
          className={`glass-btn glass-btn-gold ${styles.cta}`}
        >
          Leave a Google Review
        </a>

        <button type="button" onClick={onClose} className={`btn-plain ${styles.later}`}>
          Maybe later
        </button>
      </div>
    </div>
  );
}
