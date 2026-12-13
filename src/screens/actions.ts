/** Actions shared by the Summary, the price bar sheets and the Saved tab. */
import { useCallback, useMemo } from 'react';
import { totals } from '../engine/gst';
import { clone } from '../engine/num';
import { today } from '../engine/numbering';
import { snapshot } from '../engine/pricing';
import { quoteText } from '../engine/whatsapp';
import type { Job, QuoteItem, SavedDoc } from '../engine/types';
import { newId } from '../state/migrate';
import { useResult, useStore } from '../state/store';
import { copyText } from '../ui/download';
import { useToast } from '../ui/Toast';

/** The items a PDF or WhatsApp text carries: the basket, or the form's item when the basket is empty. */
export function useQuoteItems(): QuoteItem[] {
  const { state } = useStore();
  const R = useResult();
  return useMemo(
    () => (state.basket.items.length ? state.basket.items : [snapshot(state.job, R)]),
    [state.basket.items, state.job, R],
  );
}

const withoutCust = (j: Job) => JSON.stringify({ ...j, cust: null });

/** True when the basket has items but none of them is the item now in the form. */
export function useFormItemMissing(): boolean {
  const { state } = useStore();
  return useMemo(() => {
    if (!state.basket.items.length) return false;
    const cur = withoutCust(state.job);
    return !state.basket.items.some((x) => withoutCust(x.job) === cur);
  }, [state.basket.items, state.job]);
}

export function useQuoteActions() {
  const { state, setBasket, setSaved, setJob } = useStore();
  const R = useResult();
  const toast = useToast();
  const items = useQuoteItems();

  const addToQuote = useCallback(() => {
    setBasket((b) => ({ ...b, items: [...b.items, snapshot(state.job, R)] }));
    toast(`Added to quote: ${state.job.item.name || 'item'}`);
  }, [setBasket, state.job, R, toast]);

  const copyWhatsApp = useCallback(async () => {
    const ok = await copyText(quoteText(items, state.job.cust, state.cfg));
    toast(ok ? 'Copied. Paste it into WhatsApp.' : 'The browser blocked copying.');
  }, [items, state.job.cust, state.cfg, toast]);

  const save = useCallback(() => {
    const T = totals(items, state.job.cust.state, state.cfg);
    const no =
      state.basket.no ||
      'Draft ' + new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }).replace(/,/g, '');
    const basket = { ...state.basket, no };
    setBasket(basket);
    setSaved((list) => {
      const at = list.findIndex((x) => x.no === no);
      const rec: SavedDoc = {
        id: at >= 0 ? list[at].id : newId(),
        no,
        doc: 'draft',
        date: today(),
        cust: state.job.cust.company || state.job.cust.name,
        items: clone(items),
        grand: T.grand,
        job: clone(state.job),
        basket: clone(basket),
      };
      if (at >= 0) {
        const next = list.slice();
        next.splice(at, 1);
        return [rec, ...next];
      }
      return [rec, ...list];
    });
    toast('Saved');
  }, [items, state.job, state.cfg, state.basket, setBasket, setSaved, toast]);

  const editItem = useCallback(
    (i: number) => {
      const x = state.basket.items[i];
      if (!x) return;
      setBasket((b) => ({ ...b, items: b.items.filter((_, j) => j !== i) }));
      setJob({ ...clone(x.job), cust: state.job.cust });
      toast('Item moved back to the form. Add it to the quote again when done.');
    },
    [state.basket.items, state.job.cust, setBasket, setJob, toast],
  );

  const removeItem = useCallback(
    (i: number) => {
      const x = state.basket.items[i];
      setBasket((b) => ({ ...b, items: b.items.filter((_, j) => j !== i) }));
      if (x) toast(`Removed ${x.name}`);
    },
    [state.basket.items, setBasket, toast],
  );

  const clearQuote = useCallback(() => {
    setBasket({ items: [] });
    toast('Quote cleared. Start the next one.');
  }, [setBasket, toast]);

  return { items, addToQuote, copyWhatsApp, save, editItem, removeItem, clearQuote };
}
