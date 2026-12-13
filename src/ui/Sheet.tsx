/**
 * Bottom sheet on phones, centred panel on wider screens. Built on <dialog>
 * (showModal) so the page behind is inert and focus stays inside. Closes with
 * Escape, a tap on the backdrop or a swipe down; focus returns to the opener.
 */
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';
import s from './Sheet.module.css';

let openCount = 0;
export const sheetsOpen = () => openCount > 0;

interface Props {
  open: boolean;
  onClose(): void;
  title: string;
  /** small line under the title */
  sub?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'auto' | 'tall';
  /** id for tests and aria */
  id?: string;
  /** element to focus when opened (defaults to the close button) */
  initialFocus?: () => HTMLElement | null | undefined;
}

export function Sheet({ open, onClose, title, sub, children, footer, size = 'auto', id, initialFocus }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const d = ref.current;
    if (!d || !open) return;
    opener.current = document.activeElement;
    try {
      if (!d.open) d.showModal();
    } catch {
      d.setAttribute('open', '');
    }
    openCount++;
    document.documentElement.classList.add('sheet-open');
    const f = initialFocus?.() || closeBtn.current;
    f?.focus({ preventScroll: true });
    return () => {
      openCount = Math.max(0, openCount - 1);
      if (!openCount) document.documentElement.classList.remove('sheet-open');
      try {
        d.close();
      } catch {
        d.removeAttribute('open');
      }
      const o = opener.current as HTMLElement | null;
      if (o && typeof o.focus === 'function' && document.contains(o)) o.focus({ preventScroll: true });
    };
    // initialFocus is read once on open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Swipe down on the grab area to close.
  const drag = useRef<{ y: number; dy: number; id: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    drag.current = { y: e.clientY, dy: 0, id: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g || !panel.current) return;
    g.dy = Math.max(0, e.clientY - g.y);
    panel.current.style.transform = g.dy ? `translateY(${g.dy}px)` : '';
  };
  const onPointerUp = () => {
    const g = drag.current;
    drag.current = null;
    if (panel.current) panel.current.style.transform = '';
    if (g && g.dy > 70) closeRef.current();
  };

  if (!open) return null;
  return (
    <dialog
      ref={ref}
      id={id}
      className={s.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        closeRef.current();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeRef.current();
      }}
    >
      <div ref={panel} className={`${s.panel} ${size === 'tall' ? s.tall : ''}`} data-sheet-panel="">
        <div
          className={s.head}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          data-sheet-grab=""
        >
          <span className={s.grab} aria-hidden="true" />
          <div className={s.titles}>
            <h2 id={titleId} className={s.title}>
              {title}
            </h2>
            {sub ? <p className={s.sub}>{sub}</p> : null}
          </div>
          <button
            ref={closeBtn}
            type="button"
            className={s.close}
            onClick={() => closeRef.current()}
            aria-label="Close"
          >
            <Icon name="close" />
          </button>
        </div>
        <div className={s.body}>{children}</div>
        {footer ? <div className={s.footer}>{footer}</div> : null}
      </div>
    </dialog>
  );
}
