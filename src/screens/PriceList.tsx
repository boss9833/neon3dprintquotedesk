/** Bulk price list: the same item at the fair price for a range of quantities. */
import { useMemo, useState } from 'react';
import { inr, num } from '../engine/num';
import { fileName, today } from '../engine/numbering';
import { ladder, materialsOf } from '../engine/pricing';
import { useStore } from '../state/store';
import { Button } from '../ui/Button';
import { TextField } from '../ui/Field';
import { useToast } from '../ui/Toast';
import { deliver, loadPdf, pdfErrorText } from './PdfFlow';
import s from './Screens.module.css';

export function PriceListScreen() {
  const { state } = useStore();
  const { job, cfg } = state;
  const toast = useToast();
  const [tiers, setTiers] = useState('');
  const [busy, setBusy] = useState(false);
  const rows = useMemo(() => ladder(tiers, job, cfg), [tiers, job, cfg]);
  const mx = Math.max(...rows.map((x) => x.r.fairPiece), 1);
  const cq = Math.round(num(job.qty));
  const d = num(cfg.round) ? 0 : 2;

  async function makeList() {
    if (busy) return;
    setBusy(true);
    try {
      const pdf = await loadPdf();
      const blob = await pdf.priceListPdfBlob({ job, cfg, rows, date: today() });
      const name = fileName(`Price list ${job.item.name || 'item'}`).slice(0, 80) + '.pdf';
      let coarse = false;
      try {
        coarse = window.matchMedia('(pointer: coarse)').matches;
      } catch {
        /* ignore */
      }
      const r = await deliver(blob, name, coarse);
      if (r === 'needs-tap') {
        await deliver(blob, name, false);
        toast(`PDF saved: ${name}`);
      } else if (r === 'downloaded') toast(`PDF saved: ${name}`);
      else if (r === 'shared') toast('Price list shared');
    } catch (e) {
      toast(pdfErrorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.screen}>
      <header className={s.head}>
        <h1 className={s.h1}>Price list</h1>
        <p className={s.lead}>
          The item in the quote, at the fair price for each quantity. Setup and plate changes are shared across more
          pieces, so the price per piece drops. Use it at the stall and for bulk enquiries.
        </p>
      </header>

      <div className={s.panel}>
        <p className={s.itemName}>{job.item.name || 'Printed item'}</p>
        <p className={s.itemMeta}>{[materialsOf(job), job.item.spec].filter(Boolean).join(', ')}</p>
        <div className={s.tierRow}>
          <TextField
            label="Your own quantities"
            help="tiers"
            placeholder="1, 5, 10, 25, 50, 100, 250, 500"
            value={tiers}
            onChange={setTiers}
            inputMode="numeric"
            testId="tiers"
            hint="Separate with spaces or commas. Whole numbers up to 100000."
          />
          <Button variant="primary" icon="doc" onClick={makeList} disabled={busy} data-testid="list-pdf">
            {busy ? 'Making…' : 'Price list PDF'}
          </Button>
        </div>
      </div>

      <div className={s.ladder} role="table" aria-label="Price per piece by quantity" data-testid="ladder">
        <div className={`${s.lr} ${s.lhd}`} role="row">
          <span role="columnheader">Quantity</span>
          <span role="columnheader" className={s.barCol}>
            Price per piece
          </span>
          <span role="columnheader" className={s.right}>
            Per piece
          </span>
          <span role="columnheader" className={`${s.right} ${s.hideS}`}>
            Order before GST
          </span>
          <span role="columnheader" className={`${s.right} ${s.hideM}`}>
            Plates, hours
          </span>
        </div>
        {rows.map(({ q, r }) => (
          <div
            key={q}
            role="row"
            className={`${s.lr} ${q === cq ? s.cur : ''}`}
            data-testid="ladder-row"
            aria-current={q === cq ? 'true' : undefined}
          >
            <span role="cell">
              <b className="num">{q}</b> pcs
            </span>
            <span role="cell" className={s.barCol} aria-hidden="true">
              <span className={s.bar}>
                <i style={{ width: `${((r.fairPiece / mx) * 100).toFixed(1)}%` }} />
              </span>
            </span>
            <span role="cell" className={`${s.right} num`}>
              <b>{inr(r.fairPiece, d)}</b>
            </span>
            <span role="cell" className={`${s.right} ${s.hideS} num`}>
              {inr(r.fairTotal)}
            </span>
            <span role="cell" className={`${s.right} ${s.hideM} num`}>
              {r.plates}, {r.hrs.toFixed(1)} h
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
