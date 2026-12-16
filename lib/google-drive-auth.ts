'use client';

import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

export type DriveAuthErrorCode =
  | 'network'
  | 'popup-closed'
  | 'popup-blocked'
  | 'unauthorized-domain'
  | 'missing-token'
  | 'unknown';

export type DriveSignInResult =
  | { ok: true; user: User; accessToken: string }
  | { ok: false; code: DriveAuthErrorCode; message: string };

let authInstance: Auth | null = null;
let providerInstance: GoogleAuthProvider | null = null;

function getClientAuth(): Auth | null {
  if (typeof window === 'undefined') return null;
  if (!authInstance) {
    const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    authInstance = getAuth(app);
  }
  return authInstance;
}

function getGoogleProvider(): GoogleAuthProvider {
  if (!providerInstance) {
    const provider = new GoogleAuthProvider();
    for (const scope of SCOPES) {
      provider.addScope(scope);
    }
    providerInstance = provider;
  }
  return providerInstance;
}

function mapFirebaseAuthError(err: unknown): {
  code: DriveAuthErrorCode;
  message: string;
} {
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';

  switch (rawCode) {
    case 'auth/network-request-failed':
      return {
        code: 'network',
        message:
          'Network connection to Google Sign-In was interrupted. Check your internet connection (or disable strict ad/tracker blockers) and try again.',
      };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {
        code: 'popup-closed',
        message: 'Google Sign-In was closed before finishing. Tap "Sign in with Google" to try again.',
      };
    case 'auth/popup-blocked':
      return {
        code: 'popup-blocked',
        message: 'Sign-in pop-up was blocked by your browser. Please allow pop-ups for this site and try again.',
      };
    case 'auth/unauthorized-domain':
      return {
        code: 'unauthorized-domain',
        message: 'This preview domain is not authorized for Google Sign-In yet. Open the app from its preview URL and try again.',
      };
    default:
      return {
        code: 'unknown',
        message: 'Could not complete Google Sign-In. Please check your connection and try again.',
      };
  }
}

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function initDriveAuth(
  onAuthSuccess: (user: User, token: string) => void,
  onAuthFailure: () => void
) {
  const auth = getClientAuth();
  if (!auth) {
    onAuthFailure();
    return () => {};
  }

  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure();
    }
  });
}

export async function signInWithGoogleDrive(): Promise<DriveSignInResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      code: 'network',
      message: 'You appear to be offline. Reconnect to the internet and try signing in again.',
    };
  }

  const auth = getClientAuth();
  if (!auth) {
    return {
      ok: false,
      code: 'unknown',
      message: 'Google Sign-In is only available in the browser.',
    };
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, getGoogleProvider());
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      return {
        ok: false,
        code: 'missing-token',
        message: 'Google Sign-In did not return a Drive access token. Please try again and allow Drive access.',
      };
    }
    cachedAccessToken = credential.accessToken;
    return { ok: true, user: result.user, accessToken: cachedAccessToken };
  } catch (err: unknown) {
    const mapped = mapFirebaseAuthError(err);
    return { ok: false, code: mapped.code, message: mapped.message };
  } finally {
    isSigningIn = false;
  }
}

export function getCachedDriveToken(): string | null {
  return cachedAccessToken;
}

export function clearCachedDriveToken(): void {
  cachedAccessToken = null;
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  const auth = getClientAuth();
  if (!auth) return;
  try {
    await auth.signOut();
  } catch {
    // Token is already cleared locally even if network sign-out fails
  }
}
