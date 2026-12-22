declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let initializedPixelId = '';
let initializedGa4Id = '';

const VALID_PIXEL_RE = /^\d{8,20}$/;
const VALID_GA4_RE = /^G-[A-Z0-9]{6,14}$/i;

export function initTrackingScripts(fbPixelId?: string, ga4MeasurementId?: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const cleanPixel = (fbPixelId || '').trim();
  if (cleanPixel && VALID_PIXEL_RE.test(cleanPixel) && initializedPixelId !== cleanPixel) {
    initializedPixelId = cleanPixel;
    try {
      if (!window.fbq) {
        const fbqFn = function (...args: unknown[]) {
          const queue = (fbqFn as unknown as { queue?: unknown[] }).queue || [];
          queue.push(args);
          (fbqFn as unknown as { queue?: unknown[] }).queue = queue;
        } as unknown as NonNullable<Window['fbq']> & {
          push?: unknown;
          loaded?: boolean;
          version?: string;
          queue?: unknown[];
        };
        fbqFn.push = fbqFn;
        fbqFn.loaded = true;
        fbqFn.version = '2.0';
        fbqFn.queue = [];
        window.fbq = fbqFn;
        window._fbq = fbqFn;

        const script = document.createElement('script');
        script.async = true;
        script.src = 'https://connect.facebook.net/en_US/fbevents.js';
        document.head.appendChild(script);
      }
      window.fbq('init', cleanPixel);
      window.fbq('track', 'PageView');
    } catch {
      // Ignore blocked ad-tracker scripts gracefully
    }
  }

  const cleanGa4 = (ga4MeasurementId || '').trim().toUpperCase();
  if (cleanGa4 && VALID_GA4_RE.test(cleanGa4) && initializedGa4Id !== cleanGa4) {
    initializedGa4Id = cleanGa4;
    try {
      window.dataLayer = window.dataLayer || [];
      window.gtag =
        window.gtag ||
        function (...args: unknown[]) {
          window.dataLayer?.push(args);
        };
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanGa4)}`;
      document.head.appendChild(script);
      window.gtag('js', new Date());
      window.gtag('config', cleanGa4);
    } catch {
      // Ignore blocked analytics scripts gracefully
    }
  }
}

export function trackEvent(
  eventName: 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'Purchase',
  params: {
    value?: number;
    currency?: string;
    contentName?: string;
    contentIds?: string[];
    orderId?: string;
  },
): void {
  if (typeof window === 'undefined') return;
  const currency = params.currency || 'BDT';
  try {
    if (typeof window.fbq === 'function') {
      window.fbq('track', eventName, {
        value: params.value || 0,
        currency,
        content_name: params.contentName,
        content_ids: params.contentIds,
        content_type: 'product',
      });
    }
  } catch {
    // Non-blocking
  }
  try {
    if (typeof window.gtag === 'function') {
      const gaEvent =
        eventName === 'ViewContent'
          ? 'view_item'
          : eventName === 'AddToCart'
            ? 'add_to_cart'
            : eventName === 'InitiateCheckout'
              ? 'begin_checkout'
              : 'purchase';
      window.gtag('event', gaEvent, {
        currency,
        value: params.value || 0,
        transaction_id: params.orderId,
        items: (params.contentIds || []).map((id) => ({
          item_id: id,
          item_name: params.contentName || id,
        })),
      });
    }
  } catch {
    // Non-blocking
  }
}
