/** App chrome: top bar, tab bar / rail, and the sticky price bar. */
import { useRef } from 'react';
import { navigate, type Route } from '../state/router';
import { Icon } from './Icon';
import s from './Shell.module.css';

export function TopBar({ right }: { right?: React.ReactNode }) {
  return (
    <header className={s.top}>
      <a
        className={s.brand}
        href="/"
        onClick={(e) => {
          e.preventDefault();
          navigate('/');
        }}
      >
        <img className={s.mark} src="/brand/mark.svg" width={36} height={36} alt="" />
        <span className={s.names}>
          <span className={s.product}>Neon Print</span>
          <span className={s.parent}>a product of Neon Visuals</span>
        </span>
      </a>
      {right ? <div className={s.right}>{right}</div> : null}
    </header>
  );
}

const TABS = [
  { tab: 'quote', href: '/', label: 'Quote', icon: 'quote' },
  { tab: 'prices', href: '/prices', label: 'Price list', icon: 'list' },
  { tab: 'saved', href: '/saved', label: 'Saved', icon: 'saved' },
  { tab: 'settings', href: '/settings', label: 'Settings', icon: 'settings' },
] as const;

export function TabBar({ route, lastQuote }: { route: Route; lastQuote: string }) {
  return (
    <nav className={s.tabs} aria-label="Main">
      {TABS.map((t) => {
        const on = route.tab === t.tab;
        const href = t.tab === 'quote' ? lastQuote : t.href;
        return (
          <a
            key={t.tab}
            href={href}
            className={`${s.tab} ${on ? s.tabOn : ''}`}
            aria-current={on ? 'page' : undefined}
            data-tab={t.tab}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return;
              e.preventDefault();
              navigate(href);
              window.scrollTo({ top: 0 });
            }}
          >
            <Icon name={t.icon} size={24} />
            <span className={s.tabLabel}>{t.label}</span>
          </a>
        );
      })}
    </nav>
  );
}

export function PriceBar({
  piece,
  grand,
  hasQty,
  count,
  onOpen,
  onBasket,
}: {
  piece: string;
  grand: string;
  hasQty: boolean;
  count: number;
  onOpen(): void;
  onBasket(): void;
}) {
  const start = useRef<number | null>(null);
  return (
    <div className={s.priceBar} data-pricebar="">
      <button
        type="button"
        className={s.priceMain}
        onClick={onOpen}
        onPointerDown={(e) => {
          start.current = e.clientY;
        }}
        onPointerUp={(e) => {
          if (start.current != null && start.current - e.clientY > 30) onOpen();
          start.current = null;
        }}
      >
        <span className={s.pieceWrap}>
          <span className={`${s.piece} num`} data-testid="bar-piece">
            {hasQty ? piece : '₹0'}
          </span>
          <span className={s.per}>per piece</span>
        </span>
        <span className={s.totalWrap}>
          <span className={s.totalLabel}>{hasQty ? 'Grand total' : 'Enter a quantity'}</span>
          <span className={`${s.total} num`} data-testid="bar-total">
            {grand}
          </span>
        </span>
        <span className={s.chev} aria-hidden="true">
          <Icon name="up" size={20} />
        </span>
        <span className="visually-hidden">Open the summary</span>
      </button>
      {count > 0 ? (
        <button type="button" className={s.pill} onClick={onBasket} data-testid="basket-pill">
          <Icon name="basket" size={18} />
          <span>
            {count} item{count === 1 ? '' : 's'}
          </span>
        </button>
      ) : null}
    </div>
  );
}
