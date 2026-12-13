/**
 * The round "?" help button and the single help surface it opens:
 * a bottom sheet on phones, a popover on wider screens (a sheet again when
 * another sheet is already open, so it is never stuck behind a modal).
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { HELP, type HelpEntry } from '../engine/help';
import { Icon } from './Icon';
import { Sheet, sheetsOpen } from './Sheet';
import { TABLET, useMedia } from './useMedia';
import s from './Help.module.css';

interface Open {
  entry: HelpEntry;
  key: string;
  anchor: HTMLElement;
  mode: 'sheet' | 'pop';
}

const Ctx = createContext<(key: string, anchor: HTMLElement, entry?: HelpEntry) => void>(() => {});

export function HelpProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const wide = useMedia(TABLET);
  const show = useCallback(
    (key: string, anchor: HTMLElement, entry?: HelpEntry) => {
      const e = entry ?? HELP[key];
      if (!e) return;
      setOpen((cur) =>
        cur && cur.anchor === anchor ? null : { entry: e, key, anchor, mode: wide && !sheetsOpen() ? 'pop' : 'sheet' },
      );
    },
    [wide],
  );
  const close = useCallback(() => setOpen(null), []);
  return (
    <Ctx.Provider value={show}>
      {children}
      {open?.mode === 'sheet' ? (
        <Sheet open onClose={close} title={open.entry.title} id="help-sheet">
          <p className={s.text} data-help-text={open.key}>
            {open.entry.text}
          </p>
        </Sheet>
      ) : null}
      {open?.mode === 'pop' ? <Popover open={open} onClose={close} /> : null}
    </Ctx.Provider>
  );
}

function Popover({ open, onClose }: { open: Open; onClose(): void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: -9999, top: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = open.anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let left = r.left + r.width / 2 - 28;
    left = Math.max(12, Math.min(left, window.innerWidth - w - 12));
    let top = r.bottom + 8;
    if (top + h > window.innerHeight - 12) top = Math.max(12, r.top - h - 8);
    setPos({ left, top });
    el.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    const anchor = open.anchor;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        anchor.focus({ preventScroll: true });
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor.contains(t)) return;
      onClose();
    };
    const onScroll = () => onClose();
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [open, onClose]);

  return (
    <div
      ref={ref}
      className={s.pop}
      role="dialog"
      aria-modal="false"
      aria-label={open.entry.title}
      tabIndex={-1}
      style={{ left: pos.left, top: pos.top }}
      id="help-pop"
    >
      <div className={s.popHead}>
        <strong className={s.popTitle}>{open.entry.title}</strong>
        <button
          type="button"
          className={s.popClose}
          aria-label="Close"
          onClick={() => {
            onClose();
            open.anchor.focus({ preventScroll: true });
          }}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
      <p className={s.popText} data-help-text={open.key}>
        {open.entry.text}
      </p>
    </div>
  );
}

export function HelpButton({ k, label, entry }: { k: string; label: string; entry?: HelpEntry }) {
  const show = useContext(Ctx);
  return (
    <button
      type="button"
      className={s.q}
      aria-label={`About ${label}`}
      data-help={k}
      onClick={(e) => show(k, e.currentTarget, entry)}
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="10.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M9.4 9.3a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.3-2.6 3.9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <circle cx="12" cy="17.1" r="1.15" fill="currentColor" />
      </svg>
    </button>
  );
}
