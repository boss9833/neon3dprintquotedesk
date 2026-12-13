/** Price, totals, health, owner figures, plate facts, breakdown and actions. */
import { num, inr } from '../../engine/num';
import { HEALTH, ownerFacts, visibleLines } from '../../engine/pricing';
import { taxSplit } from '../../engine/gst';
import { useResult, useStore } from '../../state/store';
import { Button } from '../../ui/Button';
import { HelpButton } from '../../ui/Help';
import { useQuoteActions } from '../actions';
import { usePdf } from '../PdfFlow';
import s from './Summary.module.css';

export function Summary({ actions = true, compact }: { actions?: boolean; compact?: boolean }) {
  const { state } = useStore();
  const { cfg, job, owner } = state;
  const R = useResult();
  const act = useQuoteActions();
  const openPdf = usePdf();
  const d = num(cfg.round) ? 0 : 2;
  const m = job.price.mode;
  const t = taxSplit(R.taxable, job.cust.state, cfg);
  const grand = Math.round(R.taxable + t.tax);
  const gst = num(cfg.gst);
  const h = HEALTH[R.health];
  const L = visibleLines(R.quoteLines);
  const mx = Math.max(...L.map((l) => Math.abs(l[1])), 1);
  const of = ownerFacts(R);

  return (
    <section className={`${s.sum} ${compact ? s.compact : ''}`} aria-label="Summary" data-testid="summary">
      <div className={s.hero}>
        <p className={s.lbl}>
          {m === 'fair'
            ? 'Fair price per piece'
            : m === 'manual'
              ? 'Your price per piece'
              : 'Price per piece, with room to negotiate'}
        </p>
        <p className={`${s.big} num`} data-testid="sum-piece">
          {inr(R.piece, d)}
        </p>
        <p className={s.subl} data-testid="sum-sub">
          {R.q
            ? `${R.q} pcs of ${job.item.name || 'this item'}${m !== 'fair' ? `, fair price ${inr(R.fairPiece, d)}` : ''}`
            : 'Enter a quantity to see a price.'}
        </p>

        <dl className={s.tl} data-testid="sum-totals">
          <div>
            <dt>Order</dt>
            <dd className="num">{inr(R.gross, 2)}</dd>
          </div>
          {R.disc > 0 ? (
            <>
              <div>
                <dt>Discount</dt>
                <dd className="num">− {inr(R.disc, 2)}</dd>
              </div>
              <div>
                <dt>Taxable value</dt>
                <dd className="num">{inr(R.taxable, 2)}</dd>
              </div>
            </>
          ) : null}
          {gst > 0 ? (
            t.intra ? (
              <>
                <div>
                  <dt>CGST {gst / 2}%</dt>
                  <dd className="num">{inr(t.cgst, 2)}</dd>
                </div>
                <div>
                  <dt>SGST {gst / 2}%</dt>
                  <dd className="num">{inr(t.sgst, 2)}</dd>
                </div>
              </>
            ) : (
              <div>
                <dt>IGST {gst}%</dt>
                <dd className="num">{inr(t.igst, 2)}</dd>
              </div>
            )
          ) : null}
          <div className={s.gt}>
            <dt>Grand total</dt>
            <dd className="num" data-testid="sum-grand">
              {inr(grand)}
            </dd>
          </div>
        </dl>

        <p className={`${s.chip} ${s[h.tone]}`} data-testid="health" data-health={R.health}>
          <i aria-hidden="true" />
          {R.q ? h.text : 'Enter a quantity to see a price.'}
        </p>

        {owner ? (
          <div className={s.owner} data-testid="owner-box">
            <div
              className={s.meter}
              role="img"
              aria-label="Red: below cash spent. Amber: covers cash, not full cost. Green: covers every cost."
              style={{ '--a': `${of.meter.a.toFixed(1)}%`, '--b': `${of.meter.b.toFixed(1)}%` } as React.CSSProperties}
              data-testid="owner-meter"
            >
              <i style={{ left: `${of.meter.at.toFixed(1)}%` }} />
            </div>
            <p>
              Full cost {inr(R.cost)} ({inr(of.perPiece, 2)}/pc). Cash spent {inr(R.cash)}.
            </p>
            <p>
              From this order price you can give up to <b>{of.maxD.toFixed(1)}%</b> and still cover every cost, or{' '}
              {of.maxC.toFixed(1)}% before you lose cash.
            </p>
            <p>
              Margin on this bill: <b>{(of.margin < 0 ? '−' : '+') + inr(Math.abs(of.margin))}</b>
            </p>
          </div>
        ) : null}
      </div>

      <dl className={s.facts}>
        <div>
          <dt>plates</dt>
          <dd className="num">{R.plates}</dd>
        </div>
        <div>
          <dt>print hours</dt>
          <dd className="num">{R.hrs.toFixed(1)}</dd>
        </div>
        <div>
          <dt>filament</dt>
          <dd className="num">{R.grams >= 1000 ? `${(R.grams / 1000).toFixed(2)} kg` : `${Math.round(R.grams)} g`}</dd>
        </div>
        <div>
          <dt>machine days</dt>
          <dd className="num">{(R.hrs / 20).toFixed(1)}</dd>
        </div>
      </dl>

      <div className={s.bd} data-testid="breakdown">
        <h2 className={s.bdTitle}>Where the price comes from</h2>
        <ul>
          {L.map((l) => (
            <li key={l[0]} className={l[1] < 0 ? s.neg : ''}>
              <span className={s.bdName}>
                {l[0]}
                {l[2] ? <HelpButton k={l[2]} label={l[0]} /> : null}
              </span>
              <span className={s.bar} aria-hidden="true">
                <i style={{ width: `${((Math.abs(l[1]) / mx) * 100).toFixed(1)}%` }} />
              </span>
              <span className={`${s.bdVal} num`}>{(l[1] < 0 ? '− ' : '') + inr(Math.abs(l[1]))}</span>
            </li>
          ))}
          <li className={s.bdSum}>
            <span className={s.bdName}>Order before GST</span>
            <span />
            <span className={`${s.bdVal} num`}>{inr(R.taxable)}</span>
          </li>
        </ul>
      </div>

      {actions ? (
        <div className={s.acts}>
          <Button
            variant="primary"
            icon="plus"
            block
            onClick={act.addToQuote}
            className={s.wide}
            data-testid="add-to-quote"
          >
            Add to quote
          </Button>
          <Button icon="doc" onClick={() => openPdf({ intent: 'make' })} data-testid="make-pdf">
            Make PDF
          </Button>
          <Button icon="share" onClick={() => openPdf({ intent: 'share' })} data-testid="share-pdf">
            Share
          </Button>
          <Button icon="copy" onClick={() => void act.copyWhatsApp()} data-testid="copy-wa">
            Copy for WhatsApp
          </Button>
          <Button icon="saved" onClick={act.save} data-testid="save">
            Save
          </Button>
        </div>
      ) : null}
    </section>
  );
}
