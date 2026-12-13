/**
 * The cost model, ported from v2.1 (`compute`) with the same results.
 * Pure functions: every input may be blank, junk or negative, and no output is
 * ever NaN, Infinity or a negative money value.
 */
import { rate } from './catalog';
import { BLANK, BLANK_FIL, TIERS } from './defaults';
import { clone, num, pos } from './num';
import { uqcFor } from './gst';
import type { AddOn, Config, Filament, Health, Job, Line, PriceMode, QuoteItem, Result } from './types';

type Rates = Pick<
  Config,
  'printer' | 'resale' | 'life' | 'maint' | 'tariff' | 'fail' | 'labour' | 'drate' | 'round' | 'oh' | 'watts'
>;

/** Round a price up to the configured step (0 = exact paise). */
export function roundUp(x: number, stepSetting: unknown): number {
  const s = num(stepSetting);
  const v = Number.isFinite(x) ? Math.max(0, x) : 0;
  const r = s > 0 ? Math.ceil(v / s - 1e-9) * s : Math.ceil(v * 100 - 1e-6) / 100;
  return r > 0 ? r : 0;
}

/** Machine cost per print hour. */
export const machinePerHour = (c: Rates): number =>
  (pos(c.printer) * (1 - Math.min(100, pos(c.resale)) / 100)) / Math.max(1, pos(c.life)) + pos(c.maint);

const roomPct = (m: PriceMode): number => (m === 'r10' ? 10 : m === 'r20' ? 20 : m === 'r30' ? 30 : 0);

export function compute(s: Job, c: Rates, qOver?: number): Result {
  const q = Math.max(0, Math.round(qOver ?? num(s.qty)));
  const qq = Math.max(1, q);
  const pp = Math.max(1, Math.round(num(s.pp)));
  const plates = Math.ceil(q / pp);
  const full = Math.floor(q / pp);
  const rem = q - full * pp;
  const plateMin = pos(s.ph) * 60 + pos(s.pm);
  const prep = Math.min(pos(s.prep), plateMin);
  const per = Math.max(0, (plateMin - prep) / pp);
  const hrs = (full * plateMin + (rem ? prep + per * rem : 0)) / 60;

  let grams = 0;
  let fil = 0;
  let kw = 0;
  for (const f of s.fil || []) {
    const g = (pos(f.g) / pp) * q + pos(f.w) * plates;
    grams += g;
    fil += (g / 1000) * rate(f);
    const w = c.watts?.[f.t];
    kw = Math.max(kw, pos(w ?? 197) / 1000);
  }
  if (!kw) kw = pos(c.watts?.PLA ?? 197) / 1000;

  const power = kw * hrs * pos(c.tariff);
  const mph = machinePerHour(c);
  const machine = hrs * mph;
  const failPct = pos(c.fail) / 100;
  const fail = (fil + power + machine) * failPct;
  const failCash = (fil + power) * failPct;
  const lmin = pos(s.setup) + pos(s.handle) * plates + (pos(s.post) + pos(s.pack)) * q;
  const labour = (lmin / 60) * pos(c.labour);
  const design = pos(s.dh) * pos(c.drate);
  const adds = (s.adds || []).reduce((a, x) => a + pos(x.cost) * pos(x.per) * q, 0);
  const pack = pos(s.pkg) * q + pos(s.del);

  const lines: Line[] = [
    ['Filament', fil, 'fil'],
    ['Electricity', power, 'power'],
    ['Machine time', machine, 'machine'],
    ['Reprint allowance', fail, 'reprint'],
    ['Labour', labour, 'lab'],
    ['Design', design, 'design'],
    ['Add-ons', adds, 'addon'],
    ['Packaging and delivery', pack, 'del'],
  ];
  const cost = lines.reduce((a, l) => a + l[1], 0);
  const cash = fil + power + failCash + adds + pack;
  const oh = pos(c.oh) / 100;
  const fairPiece = q ? roundUp((cost * (1 + oh)) / qq, c.round) : 0;
  const fairTotal = fairPiece * q;
  lines.push(['Handling and overheads', cost * oh, 'oh']);
  if (fairTotal - cost * (1 + oh) > 0.005) lines.push(['Rounding', fairTotal - cost * (1 + oh), '']);

  const m = s.price?.mode ?? 'fair';
  let piece = fairPiece;
  if (m === 'r10' || m === 'r20' || m === 'r30') piece = roundUp(fairPiece * (1 + roomPct(m) / 100), c.round);
  if (m === 'manual') piece = s.price.manual === '' ? fairPiece : pos(s.price.manual);

  const gross = piece * q;
  const dRaw = s.price?.disc;
  const disc = Math.min(gross, s.price?.dt === 'amt' ? pos(dRaw) : (gross * Math.min(100, pos(dRaw))) / 100);
  const taxable = Math.max(0, gross - disc);
  const adj = gross - fairTotal;
  const quoteLines = lines.slice();
  if (Math.abs(adj) > 0.004) quoteLines.push([m === 'manual' ? 'Your price change' : 'Negotiation room', adj, '']);
  if (disc > 0.004) quoteLines.push(['Discount', -disc, '']);

  let health: Health = 'good';
  if (taxable < cash - 0.01) health = 'loss';
  else if (taxable < cost - 0.01) health = 'cash';
  else if (taxable < fairTotal - 0.01) health = 'thin';

  return {
    q,
    pp,
    plates,
    full,
    rem,
    hrs,
    lmin,
    grams,
    kw,
    mph,
    lines,
    quoteLines,
    cost,
    cash,
    fairPiece,
    fairTotal,
    piece,
    gross,
    disc,
    taxable,
    health,
  };
}

/** Lines worth showing (₹0 lines hidden). */
export const visibleLines = (lines: Line[]): Line[] => lines.filter((l) => Math.abs(l[1]) > 0.004);

export const HEALTH: Record<Health, { tone: 'good' | 'warn' | 'bad'; text: string }> = {
  good: { tone: 'good', text: 'At or above the fair price' },
  thin: { tone: 'warn', text: 'Discounted, still covers every cost' },
  cash: { tone: 'warn', text: 'Below full cost. Ask the owner first' },
  loss: { tone: 'bad', text: 'Below what you spend on materials. Ask the owner first' },
};

/** Owner-only figures. */
export function ownerFacts(R: Result) {
  const maxD = R.gross > 0 ? Math.max(0, (1 - R.cost / R.gross) * 100) : 0;
  const maxC = R.gross > 0 ? Math.max(0, (1 - R.cash / R.gross) * 100) : 0;
  const top = Math.max(R.fairTotal * 1.35, R.taxable * 1.05, 1);
  return {
    maxD,
    maxC,
    margin: R.taxable - R.cost,
    perPiece: R.q ? R.cost / R.q : 0,
    meter: {
      a: Math.min(100, (R.cash / top) * 100),
      b: Math.min(100, (R.cost / top) * 100),
      at: Math.min(100, (R.taxable / top) * 100),
    },
  };
}

/** Repair a stored/partial job so every field exists. */
export function fixJob(j: unknown): Job {
  const src = (j && typeof j === 'object' ? j : {}) as Partial<Job>;
  const b = clone(BLANK);
  const o: Job = { ...b, ...src } as Job;
  o.cust = { ...b.cust, ...(src.cust || {}) };
  o.item = { ...b.item, ...(src.item || {}) };
  o.price = { ...b.price, ...(src.price || {}) };
  if (!['fair', 'r10', 'r20', 'r30', 'manual'].includes(o.price.mode)) o.price.mode = 'fair';
  if (o.price.dt !== 'amt') o.price.dt = 'pct';
  if (!Array.isArray(o.fil) || !o.fil.length) o.fil = [clone(BLANK_FIL)];
  o.fil = o.fil.slice(0, 4).map((f) => ({ ...clone(BLANK_FIL), g: 0, w: 0, ...((f || {}) as Partial<Filament>) }));
  if (!Array.isArray(o.adds)) o.adds = [];
  o.adds = o.adds.map((a) => ({ name: '', cost: 0, per: 1, ...((a || {}) as Partial<AddOn>) }));
  for (const k of ['name', 'company', 'phone', 'email', 'addr', 'gstin', 'state'] as const)
    o.cust[k] = String(o.cust[k] ?? '');
  for (const k of ['name', 'notes', 'spec', 'hsn'] as const) o.item[k] = String(o.item[k] ?? '');
  return o;
}

export const materialsOf = (job: Job): string =>
  [...new Set((job.fil || []).map((f) => `${f.b} ${f.n}`.trim()).filter(Boolean))].join(' + ');

/** Freeze the current form into a quote item. */
export function snapshot(job: Job, R: Result): QuoteItem {
  return {
    name: job.item.name || 'Printed item',
    notes: job.item.notes,
    spec: job.item.spec,
    hsn: job.item.hsn,
    uqc: uqcFor(job.item.hsn),
    mats: materialsOf(job),
    qty: R.q,
    rate: R.piece,
    disc: R.disc,
    taxable: R.taxable,
    hrs: R.hrs,
    plates: R.plates,
    lines: visibleLines(R.quoteLines).map((l) => [l[0], l[1]]),
    job: clone(job),
  };
}

/** Parse a typed list of quantities. Only positive whole numbers up to 100000 count. */
export function parseTiers(text: string): number[] {
  return String(text || '')
    .split(/[\s,;]+/)
    .filter((v) => /^\d+$/.test(v))
    .map(Number)
    .filter((n) => n > 0 && n <= 100000);
}

/** The price-list quantities: typed list (or defaults) plus the job's qty and pp, sorted, unique. */
export function tierList(text: string, job: Job): number[] {
  const t = parseTiers(text);
  const base = t.length ? t : TIERS;
  return [
    ...new Set([...base, Math.round(num(job.qty)), Math.round(num(job.pp))].filter((n) => n > 0 && n <= 100000)),
  ].sort((a, b) => a - b);
}

export const ladder = (text: string, job: Job, c: Rates) =>
  tierList(text, job).map((q) => ({ q, r: compute(job, c, q) }));
