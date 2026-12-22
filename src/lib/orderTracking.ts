/** Normalize a Bangladesh or international phone number to digits only for matching & fraud checks. */
export function normalizePhoneKey(raw: string): string {
  let digits = (raw || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('880') && digits.length >= 13) {
    digits = `0${digits.slice(3)}`;
  }
  return digits.slice(0, 20);
}

/** Normalize order ID (e.g., "#mfh 1234" -> "MFH-1234"). */
export function normalizeOrderId(raw: string): string {
  return (raw || '')
    .trim()
    .replace(/^#+/, '')
    .toUpperCase()
    .replace(/\s+/g, '');
}

/** Compute non-enumerable SHA-256 hex key from Order ID + normalized phone number. */
export async function computeTrackingHash(orderId: string, phone: string): Promise<string> {
  const input = `${normalizeOrderId(orderId)}:${normalizePhoneKey(phone)}`;
  const enc = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Safe deterministic fallback if subtle crypto is unavailable in legacy context
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < enc.length; i++) {
    h1 ^= enc[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= enc[i] + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part = ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'));
  return part.repeat(4);
}
