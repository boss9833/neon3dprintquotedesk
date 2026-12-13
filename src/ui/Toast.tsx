/**
 * Toasts above the price bar. The region is a manual popover so it stays above
 * open sheets (top layer); it falls back to a fixed element where popovers are
 * not supported.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import s from './Toast.module.css';

interface ToastItem {
  id: number;
  text: string;
  action?: { label: string; run(): void };
  ms: number;
}

type ToastFn = (text: string, opts?: { action?: ToastItem['action']; ms?: number }) => void;

const Ctx = createContext<ToastFn>(() => {});

export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const region = useRef<HTMLDivElement>(null);

  const toast = useCallback<ToastFn>((text, opts = {}) => {
    const id = ++seq.current;
    const ms = opts.ms ?? (opts.action ? 6000 : 3200);
    setItems((l) => [...l.slice(-1), { id, text, action: opts.action, ms }]);
    window.setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), ms);
  }, []);

  // Re-raise the popover so it sits above any sheet opened after it.
  useEffect(() => {
    const el = region.current as (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
    if (!el || typeof el.showPopover !== 'function') return;
    try {
      if (el.matches(':popover-open')) el.hidePopover?.();
      if (items.length) el.showPopover();
    } catch {
      /* ignore */
    }
  }, [items]);

  const value = useMemo(() => toast, [toast]);
  const popoverAttr = { popover: 'manual' } as Record<string, string>;
  return (
    <Ctx.Provider value={value}>
      {children}
      <div ref={region} className={s.region} role="status" aria-live="polite" {...popoverAttr} data-toasts="">
        {items.map((t) => (
          <div key={t.id} className={s.toast}>
            <span className={s.text}>{t.text}</span>
            {t.action ? (
              <button
                type="button"
                className={s.action}
                onClick={() => {
                  t.action?.run();
                  setItems((l) => l.filter((x) => x.id !== t.id));
                }}
              >
                {t.action.label}
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
