/** Quote tab: a 5-step flow on phones, one long form with a sticky summary on wide screens. */
import { useEffect, useRef, useState } from 'react';
import { taxSplit, totals } from '../../engine/gst';
import { inr, num } from '../../engine/num';
import { navigate, STEPS, type StepId } from '../../state/router';
import { useResult, useStore } from '../../state/store';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { PriceBar } from '../../ui/Shell';
import { Sheet } from '../../ui/Sheet';
import { useMedia, WIDE } from '../../ui/useMedia';
import { useQuoteActions } from '../actions';
import { CustomerStep, ExtrasStep, FilamentStep, ItemStep, PriceStep } from './Steps';
import { Summary } from './Summary';
import s from './Quote.module.css';

const BODY: Record<StepId, () => JSX.Element> = {
  customer: CustomerStep,
  item: ItemStep,
  filament: FilamentStep,
  extras: ExtrasStep,
  price: () => <PriceStep summary={<Summary />} />,
};

const stepHref = (id: StepId) => (id === 'customer' ? '/' : `/quote/${id}`);

function Progress({ step, wide }: { step: StepId; wide: boolean }) {
  const idx = STEPS.findIndex((x) => x.id === step);
  return (
    <nav className={s.progress} aria-label="Quote steps">
      {!wide ? (
        <p className={s.stepOf} aria-live="polite">
          Step {idx + 1} of {STEPS.length}
        </p>
      ) : null}
      <ol className={s.segs}>
        {STEPS.map((x, i) => (
          <li key={x.id}>
            <a
              href={stepHref(x.id)}
              className={`${s.seg} ${i <= idx ? s.segDone : ''} ${i === idx ? s.segOn : ''}`}
              aria-current={i === idx ? 'step' : undefined}
              aria-label={`Step ${i + 1}: ${x.title}`}
              data-step={x.id}
              onClick={(e) => {
                e.preventDefault();
                navigate(stepHref(x.id));
                if (wide) document.getElementById(`step-${x.id}`)?.scrollIntoView({ block: 'start' });
                else window.scrollTo({ top: 0 });
              }}
            >
              <span className={s.segBar} aria-hidden="true" />
              <span className={s.segLabel}>{x.short}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function QuoteScreen({ step }: { step: StepId }) {
  const wide = useMedia(WIDE);
  const { state } = useStore();
  const R = useResult();
  const act = useQuoteActions();
  const [sheet, setSheet] = useState<'summary' | 'basket' | null>(null);
  const idx = STEPS.findIndex((x) => x.id === step);
  const t = taxSplit(R.taxable, state.job.cust.state, state.cfg);
  const d = num(state.cfg.round) ? 0 : 2;
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // Move focus to the step heading when the step changes (not on first load).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (!wide) heading.current?.focus({ preventScroll: true });
  }, [step, wide]);

  useEffect(() => {
    if (wide && step !== 'customer') document.getElementById(`step-${step}`)?.scrollIntoView({ block: 'start' });
    // only on first wide render for deep links
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wide]);

  const go = (i: number) => {
    navigate(stepHref(STEPS[i].id));
    window.scrollTo({ top: 0 });
  };

  const Body = BODY[step];
  const count = state.basket.items.length;
  const T = totals(state.basket.items, state.job.cust.state, state.cfg);

  return (
    <div className={`${s.screen} ${wide ? s.wide : ''}`}>
      {wide ? (
        <div className={s.cols}>
          <div className={s.form}>
            <header className={s.head}>
              <h1 className={s.h1}>Price a print job</h1>
              <p className={s.lead}>
                Slice in Bambu Studio, copy its numbers here, and the fair price updates as you type.
              </p>
              <Progress step={step} wide />
            </header>
            {STEPS.map((x, i) => {
              const B = x.id === 'price' ? () => <PriceStep /> : BODY[x.id];
              return (
                <section key={x.id} id={`step-${x.id}`} className={s.section} aria-labelledby={`h-${x.id}`}>
                  <h2 id={`h-${x.id}`} className={s.h2}>
                    <span className={s.num}>{i + 1}</span>
                    {x.title}
                  </h2>
                  <B />
                </section>
              );
            })}
          </div>
          <aside className={s.side} aria-label="Price and quote">
            <Summary />
            <Basket onEdit={act.editItem} onRemove={act.removeItem} onClear={act.clearQuote} />
          </aside>
        </div>
      ) : (
        <>
          <header className={s.head}>
            <Progress step={step} wide={false} />
            <h1 className={s.h1} ref={heading} tabIndex={-1}>
              {STEPS[idx].title}
            </h1>
          </header>
          <section className={s.section} aria-label={STEPS[idx].title}>
            <Body />
          </section>
          <div className={s.nav}>
            {idx > 0 ? (
              <Button icon="left" onClick={() => go(idx - 1)} data-testid="step-back">
                Back
              </Button>
            ) : (
              <span />
            )}
            {idx < STEPS.length - 1 ? (
              <Button variant="primary" onClick={() => go(idx + 1)} data-testid="step-next" className={s.next}>
                Next: {STEPS[idx + 1].short}
                <Icon name="right" size={20} />
              </Button>
            ) : null}
          </div>
          <PriceBar
            piece={inr(R.piece, d)}
            grand={inr(Math.round(R.taxable + t.tax))}
            hasQty={R.q > 0}
            count={count}
            onOpen={() => setSheet('summary')}
            onBasket={() => setSheet('basket')}
          />
          {sheet === 'summary' ? (
            <Sheet open onClose={() => setSheet(null)} title="Summary" size="tall" id="summary-sheet">
              <Summary />
            </Sheet>
          ) : null}
          {sheet === 'basket' ? (
            <Sheet
              open
              onClose={() => setSheet(null)}
              title={`This quote, ${count} item${count === 1 ? '' : 's'}`}
              sub={count ? `Grand total with GST ${inr(T.grand)}` : undefined}
              id="basket-sheet"
            >
              <Basket
                bare
                onEdit={(i) => {
                  act.editItem(i);
                  setSheet(null);
                  go(1);
                }}
                onRemove={act.removeItem}
                onClear={() => {
                  act.clearQuote();
                  setSheet(null);
                }}
              />
            </Sheet>
          ) : null}
        </>
      )}
    </div>
  );
}

export function Basket({
  bare,
  onEdit,
  onRemove,
  onClear,
}: {
  bare?: boolean;
  onEdit(i: number): void;
  onRemove(i: number): void;
  onClear(): void;
}) {
  const { state } = useStore();
  const items = state.basket.items;
  const T = totals(items, state.job.cust.state, state.cfg);
  if (!items.length) {
    return bare ? (
      <p className={s.lead}>Empty. Press Add to quote to put several items on one quote.</p>
    ) : (
      <div className={s.basket}>
        <h2 className={s.basketTitle}>This quote</h2>
        <p className={s.lead}>
          Empty, so the PDF carries the item in the form. Press Add to quote to put several items on one quote.
        </p>
      </div>
    );
  }
  return (
    <div className={bare ? '' : s.basket} data-testid="basket">
      {!bare ? (
        <h2 className={s.basketTitle}>
          This quote, {items.length} item{items.length === 1 ? '' : 's'}
        </h2>
      ) : null}
      <ul className={s.bList}>
        {items.map((x, i) => (
          <li key={i} className={s.bItem} data-testid={`basket-item-${i}`}>
            <div className={s.bMain}>
              <strong className={s.bName}>{x.name}</strong>
              <span className={`${s.bMeta} num`}>
                {x.qty} × {inr(x.rate, 2)}
                {x.disc > 0.004 ? ` − ${inr(x.disc, 2)} discount` : ''}
              </span>
            </div>
            <strong className={`${s.bAmt} num`}>{inr(x.taxable, 2)}</strong>
            <div className={s.bActs}>
              <Button small icon="edit" onClick={() => onEdit(i)} aria-label={`Edit ${x.name}`}>
                Edit
              </Button>
              <Button small variant="danger" icon="trash" onClick={() => onRemove(i)} aria-label={`Remove ${x.name}`}>
                Remove
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <dl className={s.bTot}>
        <div>
          <dt>Taxable value</dt>
          <dd className="num">{inr(T.taxable, 2)}</dd>
        </div>
        <div className={s.bGrand}>
          <dt>Grand total with GST</dt>
          <dd className="num" data-testid="basket-grand">
            {inr(T.grand)}
          </dd>
        </div>
      </dl>
      <Button block onClick={onClear} data-testid="basket-clear">
        Clear and start a new quote
      </Button>
    </div>
  );
}
