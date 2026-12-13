import { pos } from './num';
import type { CatalogEntry, Num } from './types';

/** Filament list, prices incl. GST as seen on Indian stores, Dec 2026. */
export const DEF_CAT: CatalogEntry[] = [
  { b: 'Bambu Lab', n: 'PLA Basic', t: 'PLA', p: 1250, g: 1000, src: 'kspelectronics.in' },
  { b: 'Bambu Lab', n: 'PLA Matte', t: 'PLA', p: 1300, g: 1000, src: 'moglix.com' },
  { b: 'Bambu Lab', n: 'PETG HF', t: 'PETG', p: 1500, g: 1000, src: 'estimate' },
  { b: 'eSUN', n: 'PLA+', t: 'PLA', p: 1299, g: 1000, src: 'robu.in' },
  { b: 'eSUN', n: 'PETG', t: 'PETG', p: 1320, g: 1000, src: 'zbotic.in' },
  { b: 'eSUN', n: 'ABS+', t: 'ABS', p: 1250, g: 1000, src: 'estimate' },
  { b: 'WOL3D', n: 'PLA Pro+', t: 'PLA', p: 849, g: 1000, src: 'amazon.in' },
  { b: '3Idea', n: 'PETG', t: 'PETG', p: 1158, g: 1000, src: 'moglix.com' },
  { b: 'FiLAMONT', n: 'PETG Premium Plus', t: 'PETG', p: 999, g: 1000, src: 'amazon.in' },
  { b: 'SUNLU', n: 'PLA', t: 'PLA', p: 1000, g: 1000, src: 'zbotic.in range' },
  { b: 'SUNLU', n: 'Silk PLA', t: 'PLA', p: 1150, g: 1000, src: 'estimate' },
  { b: 'Creality', n: 'Hyper PLA', t: 'PLA', p: 950, g: 1000, src: 'zbotic.in range' },
  { b: 'Elegoo', n: 'PLA+', t: 'PLA', p: 1200, g: 1000, src: 'estimate' },
  { b: 'Polymaker', n: 'PolyLite PETG', t: 'PETG', p: 2599, g: 1000, src: 'amazon.in' },
  { b: 'Generic', n: 'ASA', t: 'ASA', p: 1800, g: 1000, src: 'estimate' },
  { b: 'Generic', n: 'TPU 95A', t: 'TPU', p: 2000, g: 1000, src: 'estimate' },
  { b: 'Generic', n: 'PC', t: 'PC', p: 3000, g: 1000, src: 'estimate' },
  { b: 'Generic', n: 'PA6-CF', t: 'PA / CF', p: 5500, g: 1000, src: 'estimate' },
  { b: 'Bambu Lab', n: 'Support for PLA', t: 'Support', p: 2000, g: 500, src: 'estimate' },
];

/** ₹ per kg for a spool price and spool size (grams, 1000 when blank). */
export const rate = (f: { p: Num; sg: Num }): number => (pos(f.p) / Math.max(1, pos(f.sg) || 1000)) * 1000;

export const catRate = (x: CatalogEntry): number => rate({ p: x.p, sg: x.g });

/** Group catalog rows by brand, keeping their original index, filtered by a search string. */
export function groupCatalog(
  cat: CatalogEntry[],
  query = '',
): { brand: string; rows: { x: CatalogEntry; i: number }[] }[] {
  const q = query.trim().toLowerCase();
  const groups = new Map<string, { x: CatalogEntry; i: number }[]>();
  cat.forEach((x, i) => {
    const hay = `${x.b} ${x.n} ${x.t}`.toLowerCase();
    if (q && !q.split(/\s+/).every((w) => hay.includes(w))) return;
    const key = x.b || 'Other';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push({ x, i });
  });
  return [...groups.entries()].map(([brand, rows]) => ({ brand, rows }));
}

/** Search links for a filament on Indian stores (opened in a new tab; no live fetching). */
export function priceLinks(f: { b: string; n: string }): { amazon: string; robu: string } {
  const qs = encodeURIComponent(`${f.b} ${f.n} 1.75mm filament`.trim());
  return {
    amazon: `https://www.amazon.in/s?k=${qs}`,
    robu: `https://robu.in/?s=${qs}&post_type=product`,
  };
}

/** Apply an edit to a catalog row. Changing price or grams marks only that row as "your price". */
export function editCatalog(cat: CatalogEntry[], i: number, patch: Partial<CatalogEntry>): CatalogEntry[] {
  return cat.map((x, j) => {
    if (j !== i) return x;
    const next = { ...x, ...patch };
    if (('p' in patch && pos(patch.p) !== pos(x.p)) || ('g' in patch && pos(patch.g) !== pos(x.g))) {
      next.src = 'your price';
    }
    return next;
  });
}
