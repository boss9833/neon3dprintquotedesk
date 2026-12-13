/**
 * Service worker registration (production only). The worker updates itself
 * (autoUpdate); when a new version takes control we show a toast instead of
 * reloading under the user's hands.
 */
type Listener = () => void;
const listeners = new Set<Listener>();
let ready = false;

export function onUpdateReady(fn: Listener): () => void {
  listeners.add(fn);
  if (ready) fn();
  return () => {
    listeners.delete(fn);
  };
}

export async function registerSW() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  try {
    const { Workbox } = await import('workbox-window');
    const wb = new Workbox('/sw.js', { scope: '/' });
    const hadController = !!navigator.serviceWorker.controller;
    wb.addEventListener('controlling', (e) => {
      if (e.isUpdate || hadController) {
        ready = true;
        listeners.forEach((l) => l());
      }
    });
    await wb.register();
    // Check for a new version when the app comes back to the foreground.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void wb.update().catch(() => {});
    });
  } catch {
    /* offline support is a bonus; never break the app */
  }
}
