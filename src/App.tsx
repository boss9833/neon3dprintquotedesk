import { lazy, Suspense, useEffect, useRef } from 'react';
import { hrefFor, useRoute } from './state/router';
import { useStore } from './state/store';
import { onUpdateReady } from './pwa';
import { PdfProvider } from './screens/PdfFlow';
import { QuoteScreen } from './screens/Quote/QuoteScreen';
import { HelpProvider } from './ui/Help';
import { TabBar, TopBar } from './ui/Shell';
import { useToast } from './ui/Toast';

// The quote is the first screen; the other tabs load on demand and are prefetched when idle.
const loadPrices = () => import('./screens/PriceList');
const loadSaved = () => import('./screens/Saved');
const loadSettings = () => import('./screens/Settings');
const PriceListScreen = lazy(() => loadPrices().then((m) => ({ default: m.PriceListScreen })));
const SavedScreen = lazy(() => loadSaved().then((m) => ({ default: m.SavedScreen })));
const SettingsScreen = lazy(() => loadSettings().then((m) => ({ default: m.SettingsScreen })));

const TITLES = { quote: 'Quote', prices: 'Price list', saved: 'Saved', settings: 'Settings' } as const;

export function App() {
  const route = useRoute();
  const { state } = useStore();
  const toast = useToast();
  const lastQuote = useRef('/');
  if (route.tab === 'quote') lastQuote.current = hrefFor(route);

  useEffect(() => {
    document.title = `${TITLES[route.tab]} · Neon Print quote desk`;
    document.documentElement.dataset.bar = route.tab === 'quote' ? 'price' : 'tabs';
  }, [route.tab]);

  useEffect(() => {
    if (!state.hydrated) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    const run = () =>
      void Promise.all([loadPrices(), loadSaved(), loadSettings(), import('./screens/PdfSheet')]).catch(() => {});
    const t = w.requestIdleCallback ? w.requestIdleCallback(run) : window.setTimeout(run, 1500);
    return () => {
      if (!w.requestIdleCallback) clearTimeout(t);
    };
  }, [state.hydrated]);

  useEffect(
    () =>
      onUpdateReady(() =>
        toast('Update available, tap to reload', {
          ms: 600000,
          action: { label: 'Reload', run: () => location.reload() },
        }),
      ),
    [toast],
  );

  return (
    <HelpProvider>
      <PdfProvider>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <TopBar />
        <TabBar route={route} lastQuote={lastQuote.current} />
        <main id="main" className="main" tabIndex={-1} data-hydrated={state.hydrated ? '1' : '0'}>
          {!state.hydrated ? (
            <p className="loading" role="status">
              Loading your work…
            </p>
          ) : route.tab === 'quote' ? (
            <QuoteScreen step={route.step} />
          ) : (
            <Suspense
              fallback={
                <p className="loading" role="status">
                  Loading…
                </p>
              }
            >
              {route.tab === 'prices' ? (
                <PriceListScreen />
              ) : route.tab === 'saved' ? (
                <SavedScreen />
              ) : (
                <SettingsScreen />
              )}
            </Suspense>
          )}
        </main>
      </PdfProvider>
    </HelpProvider>
  );
}
