/** Settings merge, export and import. Pure functions. */
import { DEF } from './defaults';
import { clone, num } from './num';
import type { CatalogEntry, Config } from './types';

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

const NUM_KEYS = [
  'printer',
  'resale',
  'life',
  'maint',
  'tariff',
  'fail',
  'labour',
  'drate',
  'round',
  'gst',
  'valid',
  'due',
  'oh',
] as const;

function cleanCat(v: unknown): CatalogEntry[] | null {
  if (!Array.isArray(v)) return null;
  return v.filter(isObj).map((x) => ({
    b: String(x.b ?? ''),
    n: String(x.n ?? ''),
    t: String(x.t ?? 'PLA'),
    p: (x.p as number) ?? 0,
    g: (x.g as number) ?? 1000,
    src: String(x.src ?? ''),
  }));
}

/** Defaults ← stored, deep-merging watts, biz and num. Unknown or corrupt data falls back to defaults. */
export function mergeCfg(stored: unknown): Config {
  const c = clone(DEF);
  if (!isObj(stored)) return c;
  for (const k of NUM_KEYS) {
    const v = stored[k];
    if (typeof v === 'number' || typeof v === 'string') (c as unknown as Record<string, unknown>)[k] = v;
  }
  if (typeof stored.pin === 'string' || typeof stored.pin === 'number') c.pin = String(stored.pin);
  if (typeof stored.pay === 'string') c.pay = stored.pay;
  if (typeof stored.terms === 'string') c.terms = stored.terms;
  if (isObj(stored.watts)) c.watts = { ...c.watts, ...(stored.watts as Record<string, number>) };
  if (isObj(stored.biz)) {
    for (const [k, v] of Object.entries(stored.biz))
      if (k in c.biz && (typeof v === 'string' || typeof v === 'number'))
        (c.biz as unknown as Record<string, string>)[k] = String(v);
  }
  if (isObj(stored.num)) {
    const n = stored.num;
    c.num = {
      ...c.num,
      ...(typeof n.qp === 'string' ? { qp: n.qp } : {}),
      ...(typeof n.pp === 'string' ? { pp: n.pp } : {}),
      ...(typeof n.ip === 'string' ? { ip: n.ip } : {}),
      ...(n.qn != null ? { qn: Math.max(1, Math.round(num(n.qn)) || 1) } : {}),
      ...(n.pn != null ? { pn: Math.max(1, Math.round(num(n.pn)) || 1) } : {}),
      ...(n.in != null ? { in: Math.max(1, Math.round(num(n.in)) || 1) } : {}),
      ...(typeof n.base === 'string' ? { base: n.base } : {}),
      ctr: isObj(n.ctr)
        ? Object.fromEntries(
            Object.entries(n.ctr)
              .filter(([, v]) => Number.isFinite(Number(v)))
              .map(([k, v]) => [k, Math.max(1, Math.round(Number(v)))]),
          )
        : {},
    };
  }
  const cat = cleanCat(stored.cat);
  if (cat) c.cat = cat;
  return c;
}

/** Settings as text for the team. Never includes the owner PIN or the overheads percentage. */
export function exportSettings(cfg: Config): string {
  const rest: Record<string, unknown> = clone(cfg) as unknown as Record<string, unknown>;
  delete rest.pin;
  delete rest.oh;
  return JSON.stringify({ np3: 1, cfg: rest });
}

export type ImportResult = { ok: true; cfg: Config } | { ok: false; reason: string };

/**
 * Read pasted settings ({np3:1,cfg:{…}} or v2.1's {np2:1,cfg:{…}}).
 * Keeps this device's PIN, overheads percentage and document counters.
 */
export function importSettings(text: string, current: Config): ImportResult {
  let v: unknown;
  try {
    v = JSON.parse(String(text || '').trim());
  } catch {
    return { ok: false, reason: 'not-json' };
  }
  if (!isObj(v) || !(v.np3 === 1 || v.np2 === 1) || !isObj(v.cfg)) return { ok: false, reason: 'not-settings' };
  const incoming = { ...v.cfg };
  delete incoming.pin;
  delete incoming.oh;
  const merged = mergeCfg({ ...incoming, pin: current.pin, oh: current.oh });
  merged.pin = current.pin;
  merged.oh = current.oh;
  // Counters belong to this device: tax invoice numbers must not jump or repeat.
  merged.num = {
    ...merged.num,
    qn: current.num.qn,
    pn: current.num.pn,
    in: current.num.in,
    base: current.num.base,
    ctr: clone(current.num.ctr || {}),
  };
  return { ok: true, cfg: merged };
}

/** "Restore starting values": defaults, but keep document numbering, PIN and overheads. */
export function restoreDefaults(current: Config): Config {
  const c = clone(DEF);
  c.num = clone(current.num);
  c.pin = current.pin;
  c.oh = current.oh;
  return c;
}
