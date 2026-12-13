/** Saved quotes and created documents, newest first. */
import { useMemo, useState } from 'react';
import { inr } from '../engine/num';
import { niceDate } from '../engine/numbering';
import type { SavedDoc } from '../engine/types';
import { fixBasket } from '../state/migrate';
import { navigate } from '../state/router';
import { useStore } from '../state/store';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { useToast } from '../ui/Toast';
import { usePdf } from './PdfFlow';
import s from './Screens.module.css';

const TYPE: Record<string, string> = { q: 'Quotation', pi: 'Proforma', inv: 'Tax invoice', draft: 'Draft' };
const typeOf = (r: SavedDoc) =>
  r.doc === 'draft' || /^Draft\b/.test(r.no) || !r.no ? 'Draft' : (TYPE[r.doc] ?? 'Quotation');

export function SavedScreen() {
  const { state, setSaved, setJob, setBasket } = useStore();
  const toast = useToast();
  const openPdf = usePdf();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return state.saved;
    return state.saved.filter((r) =>
      [r.no, r.cust, typeOf(r), r.date, ...r.items.map((x) => x.name)].join(' ').toLowerCase().includes(t),
    );
  }, [state.saved, q]);

  const open = (r: SavedDoc) => {
    setJob(r.job);
    setBasket(r.basket ? fixBasket(r.basket) : { items: r.items.slice() });
    navigate('/quote/price');
    window.scrollTo({ top: 0 });
    toast(`Opened ${r.no || 'saved quote'}`);
  };

  const del = (r: SavedDoc) => {
    const before = state.saved;
    const at = before.findIndex((x) => x.id === r.id);
    setSaved((l) => l.filter((x) => x.id !== r.id));
    toast(`Deleted ${r.no || 'saved quote'}`, {
      action: {
        label: 'Undo',
        run: () =>
          setSaved((l) => {
            if (l.some((x) => x.id === r.id)) return l;
            const next = l.slice();
            next.splice(Math.min(at < 0 ? 0 : at, next.length), 0, r);
            return next;
          }),
      },
    });
  };

  return (
    <div className={s.screen}>
      <header className={s.head}>
        <h1 className={s.h1}>Saved</h1>
        <p className={s.lead}>
          Quotes and documents saved on this device. A document is saved by itself when its PDF is made.
        </p>
      </header>
      {state.saved.length ? (
        <div className={s.search}>
          <Icon name="search" size={20} />
          <input
            type="search"
            className={s.searchInput}
            placeholder="Search number, customer or item"
            aria-label="Search saved quotes"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            data-testid="saved-search"
          />
        </div>
      ) : null}
      {!state.saved.length ? (
        <div className={s.empty} data-testid="saved-empty">
          <Icon name="saved" size={32} />
          <p>Nothing saved yet. Make a PDF or press Save.</p>
          <Button variant="primary" onClick={() => navigate('/quote/price')}>
            Go to the quote
          </Button>
        </div>
      ) : !list.length ? (
        <p className={s.lead}>Nothing matches “{q}”.</p>
      ) : (
        <ul className={s.savedList} data-testid="saved-list">
          {list.map((r) => (
            <li key={r.id} className={s.savedItem} data-testid="saved-item">
              <div className={s.savedTop}>
                <div className={s.savedId}>
                  <strong className={`${s.docNo} num`}>{r.no || 'Draft'}</strong>
                  <span className={s.typeChip}>{typeOf(r)}</span>
                </div>
                <strong className={`${s.savedGrand} num`}>{inr(r.grand || 0)}</strong>
              </div>
              <p className={s.savedCust}>
                {r.cust || 'No name'}
                {r.date ? <span className={s.savedDate}> · {niceDate(r.date)}</span> : null}
              </p>
              <p className={s.savedItems}>{r.items.map((x) => `${x.qty} × ${x.name}`).join(', ') || 'No items'}</p>
              <div className={s.savedActs}>
                <Button
                  small
                  variant="primary"
                  icon="edit"
                  onClick={() => open(r)}
                  aria-label={`Open ${r.no || 'draft'}`}
                >
                  Open
                </Button>
                <Button
                  small
                  icon="doc"
                  onClick={() => openPdf({ intent: 'make', record: r })}
                  aria-label={`Make PDF again for ${r.no || 'draft'}`}
                >
                  Make PDF again
                </Button>
                <Button
                  small
                  variant="danger"
                  icon="trash"
                  onClick={() => del(r)}
                  aria-label={`Delete ${r.no || 'draft'}`}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
