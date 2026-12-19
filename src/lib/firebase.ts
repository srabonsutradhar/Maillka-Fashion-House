import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    // Fallback if Firestore was already initialized during module reload
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();


export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const TRANSIENT_CODES = new Set([
  'unavailable',
  'deadline-exceeded',
  'cancelled',
  'aborted',
  'internal',
]);

export function isTransientFirestoreError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const maybeErr = error as { code?: unknown; message?: unknown };
  const code = typeof maybeErr.code === 'string' ? maybeErr.code.toLowerCase() : '';
  if (TRANSIENT_CODES.has(code)) return true;

  const message =
    typeof maybeErr.message === 'string' ? maybeErr.message.toLowerCase() : '';
  return (
    message.includes('the client is offline') ||
    message.includes('webchannelconnection') ||
    message.includes("rpc 'listen' stream transport errored") ||
    message.includes('transport errored') ||
    message.includes('network error') ||
    message.includes('failed to fetch')
  );
}

export function isPermissionFirestoreError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const maybeErr = error as { code?: unknown; message?: unknown };
  const code = typeof maybeErr.code === 'string' ? maybeErr.code.toLowerCase() : '';
  if (code === 'permission-denied' || code === 'unauthenticated') return true;
  const message =
    typeof maybeErr.message === 'string' ? maybeErr.message.toLowerCase() : '';
  return message.includes('missing or insufficient permissions');
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionCheckStarted = false;

async function testConnection() {
  if (connectionCheckStarted) return;
  connectionCheckStarted = true;
  try {
    await getDocFromServer(doc(db, 'storeSettings', 'published'));
  } catch (error) {
    if (isTransientFirestoreError(error)) {
      console.warn(
        'Firestore temporarily unreachable; real-time sync will resume automatically.',
      );
      return;
    }
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
