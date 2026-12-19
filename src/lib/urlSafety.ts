const SAFE_RELATIVE_PATH_RE = /^\/(?!\/)[^\s<>"]*$/;
const SAFE_EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

/**
 * Validates URLs used in <img src> attributes.
 * Allows same-origin relative paths (/...), http(s) URLs, and strictly raster base64 data URIs.
 * Blocks javascript:, vbscript:, data:text/html, data:image/svg+xml, and protocol-relative URLs.
 */
export function sanitizeSafeImageUrl(raw: string | undefined | null): string {
  const value = (raw || '').trim();
  if (!value) return '';
  if (SAFE_RELATIVE_PATH_RE.test(value)) {
    return value;
  }
  if (/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(value)) {
    return value;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

/**
 * Validates external or same-origin navigation URLs (blocks javascript:, data:, vbscript:).
 */
export function sanitizeSafeHref(raw: string | undefined | null): string {
  const value = (raw || '').trim();
  if (!value) return '';
  if (SAFE_RELATIVE_PATH_RE.test(value)) {
    return value;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

/**
 * Builds a safe mailto: href only for valid email addresses.
 */
export function sanitizeSafeMailto(rawEmail: string | undefined | null): string {
  const cleaned = (rawEmail || '').trim();
  if (!SAFE_EMAIL_RE.test(cleaned)) return '';
  return `mailto:${cleaned}`;
}

/**
 * Builds a safe tel: href containing only dialable phone characters.
 */
export function sanitizeSafeTel(rawPhone: string | undefined | null): string {
  const cleaned = (rawPhone || '').replace(/[^0-9+]/g, '').slice(0, 20);
  if (cleaned.replace(/[^0-9]/g, '').length < 6) return '';
  return `tel:${cleaned}`;
}
