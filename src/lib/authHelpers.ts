import {
  signInWithPopup,
  signInWithRedirect,
  type Auth,
  type GoogleAuthProvider,
} from 'firebase/auth';

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS 13+ reports Macintosh with touch points
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|WhatsApp|BytedanceWebview|TikTok|musical_ly/i.test(
    ua,
  );
}

export function isInsideIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export type GoogleSignInResult =
  | { ok: true; redirected?: boolean }
  | { ok: false; silent?: boolean; message: string };

export async function signInWithGoogleSafe(
  auth: Auth,
  provider: GoogleAuthProvider,
): Promise<GoogleSignInResult> {
  // Always let user pick account cleanly on mobile & multi-account devices
  provider.setCustomParameters({ prompt: 'select_account' });

  if (isInAppBrowser()) {
    const browserName = isIosDevice() ? 'Safari' : 'Chrome';
    return {
      ok: false,
      message: `Google sign-in is not supported inside this in-app browser. Please tap the menu and choose "Open in ${browserName}".`,
    };
  }

  try {
    await signInWithPopup(auth, provider);
    return { ok: true };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';

    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request'
    ) {
      return { ok: false, silent: true, message: '' };
    }

    if (
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment') &&
      !isInsideIframe()
    ) {
      try {
        await signInWithRedirect(auth, provider);
        return { ok: true, redirected: true };
      } catch (redirectErr) {
        const redirectCode =
          typeof redirectErr === 'object' && redirectErr !== null && 'code' in redirectErr
            ? String((redirectErr as { code?: unknown }).code || '')
            : '';
        if (redirectCode === 'auth/unauthorized-domain') {
          return {
            ok: false,
            message: `Domain authorization error (${window.location.hostname}): Add this domain under Firebase Console → Authentication → Settings → Authorized domains.`,
          };
        }
        return {
          ok: false,
          message: isIosDevice()
            ? 'Pop-ups are blocked in iPhone Safari. Turn off Settings → Safari → Block Pop-ups and try again.'
            : 'Pop-ups are blocked in your browser. Please allow pop-ups and try again.',
        };
      }
    }

    if (code === 'auth/popup-blocked') {
      return {
        ok: false,
        message: isIosDevice()
          ? 'Pop-ups are blocked in iPhone Safari. Disable Settings → Safari → Block Pop-ups or open the site directly in Safari.'
          : 'Pop-ups are blocked in your browser. Please allow pop-ups and try again.',
      };
    }

    if (code === 'auth/unauthorized-domain') {
      return {
        ok: false,
        message: `Domain authorization error (${window.location.hostname}): Add this domain under Firebase Console → Authentication → Settings → Authorized domains.`,
      };
    }

    if (code === 'auth/web-storage-unsupported') {
      return {
        ok: false,
        message:
          'Sign-in failed because cookies or storage are blocked in private browsing. Please try again in standard Safari or Chrome.',
      };
    }

    if (code === 'auth/network-request-failed') {
      return {
        ok: false,
        message:
          'Network connection is weak or temporarily disconnected. Please check your internet and try again.',
      };
    }

    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Google sign-in failed. Please try again.',
    };
  }
}

export async function copyTextSafe(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for iOS Safari / iframes / non-HTTPS contexts
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    if (typeof textarea.setSelectionRange === 'function') {
      textarea.setSelectionRange(0, text.length);
    }
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
