import { totals } from './gst';
import { inr, num } from './num';
import type { Config, Customer, QuoteItem } from './types';

/** The text behind "Copy for WhatsApp". */
export function quoteText(items: QuoteItem[], cust: Customer, cfg: Config): string {
  const T = totals(items, cust.state, cfg);
  const d = num(cfg.round) ? 0 : 2;
  const who = cust.company || cust.name;
  return [
    `*${cfg.biz.name || 'Neon Visuals'} | Neon Print quotation*`,
    who ? `For: ${who}` : '',
    ...items.map(
      (x, i) =>
        `${i + 1}. ${x.name}${x.mats ? ' (' + x.mats + ')' : ''}\n   ${x.qty} pcs x ${inr(x.rate, d)} = ${inr(x.qty * x.rate)}${
          x.disc > 0.004 ? `\n   Discount: - ${inr(x.disc)}` : ''
        }`,
    ),
    `Taxable value: ${inr(T.taxable, 2)}`,
    num(cfg.gst) ? `GST ${num(cfg.gst)}%: ${inr(T.tax, 2)}` : '',
    `*Grand total: ${inr(T.grand)}*`,
    `Valid for ${num(cfg.valid)} days.`,
  ]
    .filter(Boolean)
    .join('\n');
}
