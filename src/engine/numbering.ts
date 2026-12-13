/**
 * Dates and document numbers. Local dates only: India is UTC+5:30, so a UTC
 * date (toISOString) is a day behind before 05:30.
 */
import { num } from './num';
import type { Config, DocType, Numbering } from './types';

const pd = (n: number) => String(n).padStart(2, '0');

export const isoOf = (d: Date): string => `${d.getFullYear()}-${pd(d.getMonth() + 1)}-${pd(d.getDate())}`;

export const today = (): string => isoOf(new Date());

const parts = (iso: string): [number, number, number] => {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(iso || ''));
  if (!m) {
    const t = new Date();
    return [t.getFullYear(), t.getMonth() + 1, t.getDate()];
  }
  return [Number(m[1]), Number(m[2]), Number(m[3])];
};

export const addDays = (iso: string, n: number): string => {
  const [y, m, d] = parts(iso);
  return isoOf(new Date(y, m - 1, d + Math.round(num(n))));
};

/** Financial year (April to March) as "26-27". */
export const fy = (iso: string): string => {
  const [y, m] = parts(iso);
  const s = m >= 4 ? y : y - 1;
  return `${String(s).slice(2)}-${String(s + 1).slice(2)}`;
};

/** 2026-12-12 → 12 Dec 2026 */
export const niceDate = (iso: string): string => {
  if (!iso) return '';
  const [y, m, d] = parts(iso);
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] ?? '';
  return `${d} ${mon} ${y}`;
};

const LEG = { q: 'qn', pi: 'pn', inv: 'in' } as const;
const PRE = { q: 'qp', pi: 'pp', inv: 'ip' } as const;

export const DOC_TITLE: Record<DocType, string> = { q: 'QUOTATION', pi: 'PROFORMA INVOICE', inv: 'TAX INVOICE' };
export const DOC_NAME: Record<DocType, string> = { q: 'Quotation', pi: 'Proforma invoice', inv: 'Tax invoice' };

export function getCtr(n: Numbering, doc: DocType, f: string): number {
  const v = (n.ctr || {})[`${doc}|${f}`];
  if (v != null && Number.isFinite(Number(v))) return Math.max(1, Math.round(Number(v)));
  return f === (n.base || '26-27') ? Math.max(1, Math.round(num(n[LEG[doc]])) || 1) : 1;
}

/** Returns a new Numbering with the counter for doc/fy set to v. */
export function setCtr(n: Numbering, doc: DocType, f: string, v: unknown): Numbering {
  const val = Math.max(1, Math.round(num(v)) || 1);
  const next: Numbering = { ...n, ctr: { ...(n.ctr || {}), [`${doc}|${f}`]: val } };
  if (f === (n.base || '26-27')) next[LEG[doc]] = val;
  return next;
}

export function nextNo(doc: DocType, iso: string, cfg: Pick<Config, 'num'>): string {
  const f = fy(iso || today());
  return `${cfg.num[PRE[doc]] ?? ''}${f}/${String(getCtr(cfg.num, doc, f)).padStart(4, '0')}`;
}

/**
 * After a PDF is made: move the counter on only if the auto-suggested number was used.
 * Returns the (possibly unchanged) Numbering.
 */
export function bumpIfAuto(cfg: Pick<Config, 'num'>, doc: DocType, iso: string, usedNo: string): Numbering {
  if (usedNo !== nextNo(doc, iso, cfg)) return cfg.num;
  const f = fy(iso || today());
  return setCtr(cfg.num, doc, f, getCtr(cfg.num, doc, f) + 1);
}

export const prefixKey = (doc: DocType) => PRE[doc];

/** File name: doc number with / replaced by -, keeping letters, digits, spaces and ._- */
export const fileName = (s: string): string =>
  String(s || '')
    .replace(/\//g, '-')
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
