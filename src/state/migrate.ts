/**
 * First-run load. Reads np3_* keys; if they are empty, imports v2.1's np2_*
 * (localStorage) and, like v2.1's migrateV1, v1's np_saved. Old keys are never deleted.
 */
import { SAMPLE } from '../engine/defaults';
import { clone } from '../engine/num';
import { fixJob } from '../engine/pricing';
import { mergeCfg } from '../engine/settings';
import type { Basket, Config, Job, QuoteItem, SavedDoc } from '../engine/types';
import { KEYS, kvGet, local } from './persistence';

export interface Loaded {
  cfg: Config;
  job: Job;
  basket: Basket;
  saved: SavedDoc[];
  migrated: boolean;
}

type V1Job = {
  cust?: { name?: string; phone?: string; item?: string; notes?: string; spec?: string };
  qty?: unknown;
  pp?: unknown;
  ph?: unknown;
  pm?: unknown;
  prep?: unknown;
  fil?: { name?: string; type?: string; rate?: unknown; g?: unknown; w?: unknown; color?: string }[];
  setup?: unknown;
  handle?: unknown;
  post?: unknown;
  pack?: unknown;
  dh?: unknown;
  adds?: unknown[];
  pkg?: unknown;
  del?: unknown;
};

const convV1Job = (j: V1Job | null | undefined): Job =>
  fixJob(
    j
      ? {
          cust: { name: j.cust?.name || '', phone: j.cust?.phone || '', state: '29' },
          item: { name: j.cust?.item || '', notes: j.cust?.notes || '', spec: j.cust?.spec, hsn: '3926' },
          qty: j.qty,
          pp: j.pp,
          ph: j.ph,
          pm: j.pm,
          prep: j.prep,
          fil: (j.fil || []).map((f) => ({
            b: '',
            n: f.name,
            t: f.type,
            p: f.rate,
            sg: 1000,
            g: f.g,
            w: f.w,
            c: f.color,
          })),
          setup: j.setup,
          handle: j.handle,
          post: j.post,
          pack: j.pack,
          dh: j.dh,
          adds: j.adds || [],
          pkg: j.pkg,
          del: j.del,
        }
      : null,
  );

/** v1 saved quotes → v2/v3 records (same conversion as v2.1's migrateV1). */
export function convertV1Saved(old: unknown): SavedDoc[] {
  if (!Array.isArray(old)) return [];
  return old
    .filter((q) => q && typeof q === 'object')
    .map((q: Record<string, unknown>) => {
      const items = Array.isArray(q.items) ? q.items : [];
      return {
        no: String(q.no ?? ''),
        doc: 'q' as const,
        date: String(q.date ?? ''),
        cust: String(q.cust ?? ''),
        grand: Number(q.grand) || 0,
        job: convV1Job(q.job as V1Job),
        items: items.map((x: Record<string, unknown>) => ({
          name: String(x.item ?? ''),
          notes: String(x.notes ?? ''),
          spec: String(x.spec ?? ''),
          mats: String(x.mats ?? ''),
          hsn: '3926',
          uqc: 'NOS',
          qty: Number(x.qty) || 0,
          rate: Number(x.piece) || 0,
          disc: 0,
          taxable: Number(x.total) || 0,
          hrs: Number(x.hrs) || 0,
          plates: Number(x.plates) || 0,
          lines: Array.isArray(x.lines) ? (x.lines as [string, number][]) : [],
          job: convV1Job(x.job as V1Job),
        })),
      };
    });
}

const fixItem = (x: Partial<QuoteItem>): QuoteItem => ({
  name: String(x.name ?? 'Printed item'),
  notes: String(x.notes ?? ''),
  spec: String(x.spec ?? ''),
  hsn: String(x.hsn ?? '3926'),
  uqc: String(x.uqc ?? (String(x.hsn ?? '3926') === '3926' ? 'NOS' : '-')),
  mats: String(x.mats ?? ''),
  qty: Number(x.qty) || 0,
  rate: Number(x.rate) || 0,
  disc: Number(x.disc) || 0,
  taxable: Number(x.taxable) || 0,
  hrs: Number(x.hrs) || 0,
  plates: Number(x.plates) || 0,
  lines: Array.isArray(x.lines)
    ? x.lines.filter((l) => Array.isArray(l)).map((l) => [String(l[0]), Number(l[1]) || 0])
    : [],
  job: fixJob(x.job),
});

export const fixBasket = (b: unknown): Basket => {
  const o = (b && typeof b === 'object' ? b : {}) as Partial<Basket>;
  return {
    items: Array.isArray(o.items) ? o.items.filter((x) => x && typeof x === 'object').map(fixItem) : [],
    ...(typeof o.no === 'string' ? { no: o.no } : {}),
  };
};

let seq = 0;
export const newId = () =>
  `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const fixSaved = (s: unknown): SavedDoc[] =>
  Array.isArray(s)
    ? s
        .filter((r) => r && typeof r === 'object')
        .map((r: Partial<SavedDoc>) => ({
          id: typeof r.id === 'string' ? r.id : newId(),
          no: String(r.no ?? ''),
          doc: (['q', 'pi', 'inv', 'draft'].includes(String(r.doc)) ? r.doc : 'q') as SavedDoc['doc'],
          date: String(r.date ?? ''),
          cust: String(r.cust ?? ''),
          items: Array.isArray(r.items) ? r.items.map(fixItem) : [],
          grand: Number(r.grand) || 0,
          job: fixJob(r.job),
          ...(r.basket ? { basket: fixBasket(r.basket) } : {}),
        }))
    : [];

export async function loadAll(): Promise<Loaded> {
  const [c, j, b, s] = await Promise.all([kvGet(KEYS.cfg), kvGet(KEYS.job), kvGet(KEYS.basket), kvGet(KEYS.saved)]);
  let migrated = false;
  const pick = (v3: unknown, v2key: string) => {
    if (v3 !== undefined && v3 !== null) return v3;
    const v2 = local.get(v2key);
    if (v2 !== undefined && v2 !== null) migrated = true;
    return v2;
  };
  const cfgRaw = pick(c, 'np2_cfg');
  const jobRaw = pick(j, 'np2_job');
  const basketRaw = pick(b, 'np2_basket');
  let savedRaw = pick(s, 'np2_saved');
  if (savedRaw === undefined || savedRaw === null) {
    const v1 = local.get('np_saved');
    if (Array.isArray(v1) && v1.length) {
      savedRaw = convertV1Saved(v1);
      migrated = true;
    }
  }
  return {
    cfg: mergeCfg(cfgRaw),
    job: jobRaw ? fixJob(jobRaw) : clone(SAMPLE),
    basket: fixBasket(basketRaw),
    saved: fixSaved(savedRaw),
    migrated,
  };
}
