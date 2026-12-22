import Emblem from './Emblem';
import { useSiteNotice } from './useSiteNotice';
import styles from './SiteNotice.module.css';

/** The current notice's "checkoutText" sentence (column J), if it has one. */
export default function CheckoutNotice() {
  const notice = useSiteNotice();
  if (!notice?.checkoutText) return null;
  return (
    <div className={`${styles.checkout} ${styles[notice.theme]}`} role="note">
      <Emblem theme={notice.theme} />
      <p className="text-sm font-semibold text-gray-900">{notice.checkoutText}</p>
    </div>
  );
}
