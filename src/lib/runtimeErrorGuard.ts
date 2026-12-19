const TRANSIENT_LOG_COOLDOWN_MS = 15_000;
const lastLogAt = new Map<string, number>();

function logThrottled(key: string, level: 'warn' | 'debug', message: string): void {
  const now = Date.now();
  const prev = lastLogAt.get(key) ?? 0;
  if (now - prev < TRANSIENT_LOG_COOLDOWN_MS) return;
  lastLogAt.set(key, now);
  if (level === 'warn') {
    console.warn(message);
  } else {
    console.debug(message);
  }
}

function extractMessage(reason: unknown): string {
  if (!reason) return '';
  if (typeof reason === 'string') return reason;
  if (reason instanceof Error) {
    return `${reason.message}\n${reason.stack || ''}`;
  }
  try {
    return JSON.stringify(reason);
  } catch {
    return String(reason);
  }
}

function isBenignViteWsError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('websocket closed without opened') ||
    lower.includes('failed to connect to websocket') ||
    (lower.includes('@vite/client') && lower.includes('websocket'))
  );
}

function isTransientFirestoreTransportError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('webchannelconnection') ||
    lower.includes("rpc 'listen' stream transport errored") ||
    lower.includes("rpc 'write' stream transport errored") ||
    lower.includes('the client is offline') ||
    lower.includes('network-request-failed')
  );
}

let installed = false;

export function installRuntimeErrorGuard(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  window.addEventListener('unhandledrejection', (event: PromiseRejectionEvent) => {
    const msg = extractMessage(event.reason);
    if (!msg) return;

    if (isBenignViteWsError(msg)) {
      event.preventDefault();
      logThrottled(
        'vite-ws',
        'debug',
        '[dev] Live-reload WebSocket unavailable in this environment; continuing without HMR.',
      );
      return;
    }

    if (isTransientFirestoreTransportError(msg)) {
      event.preventDefault();
      logThrottled(
        'firestore-transport',
        'warn',
        'Temporary Firestore connection interruption detected; retrying automatically.',
      );
    }
  });

  window.addEventListener('error', (event: ErrorEvent) => {
    const combined = `${event.message || ''}\n${event.filename || ''}\n${extractMessage(event.error)}`;
    if (isBenignViteWsError(combined)) {
      event.preventDefault();
      logThrottled(
        'vite-ws',
        'debug',
        '[dev] Live-reload WebSocket error suppressed; app continues normally.',
      );
      return;
    }

    if (isTransientFirestoreTransportError(combined)) {
      event.preventDefault();
      logThrottled(
        'firestore-transport',
        'warn',
        'Temporary Firestore transport error detected; reconnecting.',
      );
    }
  });
}
