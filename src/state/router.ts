/** Tiny history router: /, /quote/:step, /prices, /saved, /settings. */
import { useEffect, useState } from 'react';

export const STEPS = [
  { id: 'customer', title: 'Customer', short: 'Customer' },
  { id: 'item', title: 'Item and slicer', short: 'Item' },
  { id: 'filament', title: 'Filament', short: 'Filament' },
  { id: 'extras', title: 'Labour and extras', short: 'Extras' },
  { id: 'price', title: 'Price', short: 'Price' },
] as const;
export type StepId = (typeof STEPS)[number]['id'];

export type Route = { tab: 'quote'; step: StepId } | { tab: 'prices' } | { tab: 'saved' } | { tab: 'settings' };

export function parse(path: string): Route {
  const p = path.replace(/\/+$/, '') || '/';
  if (p === '/prices') return { tab: 'prices' };
  if (p === '/saved') return { tab: 'saved' };
  if (p === '/settings') return { tab: 'settings' };
  const m = /^\/quote\/([a-z]+)$/.exec(p);
  const step = (m && STEPS.find((s) => s.id === m[1])?.id) || 'customer';
  return { tab: 'quote', step };
}

export const hrefFor = (r: Route): string =>
  r.tab === 'quote' ? (r.step === 'customer' ? '/' : `/quote/${r.step}`) : `/${r.tab}`;

const listeners = new Set<() => void>();

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  if (to === location.pathname) return;
  if (opts.replace) history.replaceState(null, '', to);
  else history.pushState(null, '', to);
  listeners.forEach((l) => l());
}

export function useRoute(): Route {
  const [path, setPath] = useState(() => location.pathname);
  useEffect(() => {
    const on = () => setPath(location.pathname);
    listeners.add(on);
    window.addEventListener('popstate', on);
    return () => {
      listeners.delete(on);
      window.removeEventListener('popstate', on);
    };
  }, []);
  return parse(path);
}
