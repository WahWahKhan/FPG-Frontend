import { useEffect, useState } from 'react';
import type { SiteNotice } from '../../../lib/notice/types';

// One request per page load, shared by the corner card and the checkout line.
let request: Promise<SiteNotice | null> | null = null;

export const isNoticePreview = () => new URLSearchParams(window.location.search).get('notice') === 'preview';

function load(): Promise<SiteNotice | null> {
  if (!request) {
    request = fetch(isNoticePreview() ? '/api/notice?preview=1' : '/api/notice')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => data.notice as SiteNotice | null)
      .catch(() => {
        request = null; // try again on the next page
        return null;
      });
  }
  return request;
}

export function useSiteNotice() {
  const [notice, setNotice] = useState<SiteNotice | null>(null);
  useEffect(() => {
    let cancelled = false;
    load().then((n) => !cancelled && setNotice(n));
    return () => {
      cancelled = true;
    };
  }, []);
  return notice;
}
