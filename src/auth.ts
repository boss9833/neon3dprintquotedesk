/**
 * Client side of the sign-in gate (auth/core.js runs on the server).
 * The service worker serves the app from its cache, so the server never sees those
 * page loads. Whenever the app starts or returns to the foreground with signal, it
 * asks the server whether this device is still signed in; offline it keeps working.
 */
const LOGIN = '/__auth/login';

/** Resolves false when the device is signed out (and is being sent to the login page). */
export async function ensureSignedIn(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  try {
    const r = await fetch('/__auth/check', { cache: 'no-store', credentials: 'same-origin' });
    if (!r.ok || !(r.headers.get('content-type') || '').includes('application/json')) return true;
    const body = (await r.json()) as { signedIn?: boolean };
    if (body.signedIn === false) {
      location.replace(`${LOGIN}?next=${encodeURIComponent(location.pathname + location.search)}`);
      return false;
    }
  } catch {
    /* no signal, or no gate in local development: stay in the app */
  }
  return true;
}

export function watchSession(): Promise<boolean> {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void ensureSignedIn();
  });
  return ensureSignedIn();
}

/** Sign out: drop the offline copy so the desk cannot open again without signing in. Quotes stay on the device. */
export async function signOut(): Promise<void> {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations()) ?? [];
    await Promise.all(regs.map((r) => r.unregister()));
  } catch {
    /* ignore */
  }
  try {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  } catch {
    /* ignore */
  }
  location.href = '/__auth/logout';
}
