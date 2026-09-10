import { usePathname } from 'expo-router';
import { useEffect } from 'react';

/** GA4 web stream — measurement IDs are public client identifiers. */
const MEASUREMENT_ID = (process.env.EXPO_PUBLIC_GA_MEASUREMENT_ID || 'G-2ED1GVZ9WR').trim();

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function ensureGtag(id: string) {
  if (typeof window === 'undefined' || typeof window.gtag === 'function') return;

  window.dataLayer = window.dataLayer || [];
  // GA expects the Arguments object, not a rest-args array.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

/** GA4 web stream for https://www.worldgist.app/ */
export function GoogleAnalytics() {
  const pathname = usePathname();

  useEffect(() => {
    if (!MEASUREMENT_ID) return;
    ensureGtag(MEASUREMENT_ID);
  }, []);

  useEffect(() => {
    if (!MEASUREMENT_ID || typeof window.gtag !== 'function') return;
    window.gtag('event', 'page_view', {
      page_path: pathname || '/',
      page_title: typeof document !== 'undefined' ? document.title : undefined,
      page_location: typeof window !== 'undefined' ? window.location.href : undefined,
    });
  }, [pathname]);

  return null;
}
