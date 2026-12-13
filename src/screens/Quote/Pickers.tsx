/** Searchable bottom-sheet pickers: GST state, and the filament list. */
import { useMemo, useRef, useState } from 'react';
import { catRate, groupCatalog } from '../../engine/catalog';
import { STATES } from '../../engine/gst';
import { inr } from '../../engine/num';
import type { CatalogEntry } from '../../engine/types';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import s from './Pickers.module.css';

function Search({
  value,
  onChange,
  label,
  inputRef,
}: {
  value: string;
  onChange(v: string): void;
  label: string;
  inputRef: React.RefObject<HTMLInputElement>;
}) {
  return (
    <div className={s.search}>
      <Icon name="search" size={20} />
      <input
        ref={inputRef}
        type="search"
        className={s.searchInput}
        placeholder={label}
        aria-label={label}
        value={value}
        enterKeyHint="search"
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function StatePicker({
  value,
  onPick,
  onClose,
}: {
  value: string;
  onPick(code: string): void;
  onClose(): void;
}) {
  const [q, setQ] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return STATES.filter(([c, n]) => !t || n.toLowerCase().includes(t) || c.startsWith(t));
  }, [q]);
  return (
    <Sheet
      open
      onClose={onClose}
      title="State (place of supply)"
      size="tall"
      id="state-sheet"
      initialFocus={() => ref.current}
    >
      <Search value={q} onChange={setQ} label="Search states or codes" inputRef={ref} />
      <ul className={s.list} role="listbox" aria-label="States">
        {list.map(([c, n]) => (
          <li key={c} role="presentation">
            <button
              type="button"
              role="option"
              aria-selected={c === value}
              className={`${s.row} ${c === value ? s.on : ''}`}
              onClick={() => {
                onPick(c);
                onClose();
              }}
            >
              <span>{n}</span>
              <span className={`${s.meta} num`}>{c}</span>
            </button>
          </li>
        ))}
        {!list.length ? <li className={s.empty}>No state matches “{q}”.</li> : null}
      </ul>
    </Sheet>
  );
}

export function CatalogPicker({
  cat,
  onPick,
  onClose,
}: {
  cat: CatalogEntry[];
  onPick(x: CatalogEntry): void;
  onClose(): void;
}) {
  const [q, setQ] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const groups = useMemo(() => groupCatalog(cat, q), [cat, q]);
  return (
    <Sheet
      open
      onClose={onClose}
      title="Pick from your filament list"
      sub="Prices include GST, for one spool. Edit the list under Settings."
      size="tall"
      id="catalog-sheet"
      initialFocus={() => ref.current}
    >
      <Search value={q} onChange={setQ} label="Search brand, name or material" inputRef={ref} />
      {groups.map((g) => (
        <section key={g.brand} className={s.group} aria-label={g.brand}>
          <h3 className={s.groupTitle}>{g.brand}</h3>
          <ul className={s.list}>
            {g.rows.map(({ x, i }) => (
              <li key={i}>
                <button
                  type="button"
                  className={s.row}
                  data-cat={`${x.b} ${x.n}`}
                  onClick={() => {
                    onPick(x);
                    onClose();
                  }}
                >
                  <span className={s.rowMain}>
                    <span>{x.n}</span>
                    <span className={s.meta}>
                      {x.t} · {inr(Number(x.p) || 0)} for {Number(x.g) || 1000} g
                    </span>
                  </span>
                  <span className={`${s.rate} num`}>{inr(catRate(x))}/kg</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!groups.length ? (
        <p className={s.empty}>
          Nothing matches “{q}”. Type the brand and price straight into the filament card instead.
        </p>
      ) : null}
    </Sheet>
  );
}
