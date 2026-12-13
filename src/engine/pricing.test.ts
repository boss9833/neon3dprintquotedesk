import { describe, expect, it } from 'vitest';
import { DEF, SAMPLE } from './defaults';
import { totals } from './gst';
import { clone } from './num';
import { compute, fixJob, HEALTH, parseTiers, roundUp, snapshot, tierList } from './pricing';
import type { Job, PriceMode, Result } from './types';

const run = (m: (s: Job) => void): Result => {
  const s = clone(SAMPLE);
  m(s);
  return compute(s, DEF);
};

const finite = (R: Result) =>
  [R.piece, R.taxable, R.cost, R.cash, R.hrs, R.grams, R.fairPiece, R.fairTotal, R.gross, R.disc].every(
    (v) => Number.isFinite(v) && v >= 0,
  ) && R.lines.every((l) => Number.isFinite(l[1]));

describe('sample job (golden values)', () => {
  it('prices the sample at ₹42 a piece on 4 plates and 13.333 h', () => {
    const R = compute(SAMPLE, DEF);
    expect(R.piece).toBe(42);
    expect(R.plates).toBe(4);
    expect(R.hrs).toBeCloseTo(13.333, 3);
    expect(R.health).toBe('good');
  });
  it('with 30% room the sample is ₹55', () => {
    expect(run((s) => (s.price.mode = 'r30')).piece).toBe(55);
  });
  it('rooms 10 and 20 sit between fair and 30%', () => {
    const r10 = run((s) => (s.price.mode = 'r10')).piece;
    const r20 = run((s) => (s.price.mode = 'r20')).piece;
    expect(r10).toBe(roundUp(42 * 1.1, 1));
    expect(r20).toBe(roundUp(42 * 1.2, 1));
  });
  it('fair total covers full cost plus overheads, and the breakdown sums to it', () => {
    const R = compute(SAMPLE, DEF);
    expect(R.fairTotal).toBeGreaterThanOrEqual(R.cost * 1.1 - 0.01);
    const sum = R.lines.reduce((a, l) => a + l[1], 0);
    expect(sum).toBeCloseTo(R.fairTotal, 6);
    expect(R.lines.map((l) => l[0])).toContain('Handling and overheads');
  });
});

describe('edge cases', () => {
  it('quantity 0 gives ₹0 and no NaN', () => {
    const R = run((s) => (s.qty = 0));
    expect(R.piece).toBe(0);
    expect(R.taxable).toBe(0);
    expect(finite(R)).toBe(true);
  });
  it('0 pieces per plate is treated as 1', () => {
    const R = run((s) => (s.pp = 0));
    expect(R.pp).toBe(1);
    expect(finite(R)).toBe(true);
  });
  it('negative inputs never reduce any line', () => {
    const base = compute(SAMPLE, DEF);
    const R = run((s) => {
      s.setup = -50;
      s.post = -3;
      s.pkg = -9;
      s.del = -100;
      s.adds = [{ name: 'x', cost: -20, per: 2 }];
      s.fil[0].g = -10;
      s.fil[0].p = -500;
      s.dh = -4;
      s.handle = -2;
    });
    expect(R.lines.every((l) => l[1] >= 0)).toBe(true);
    expect(finite(R)).toBe(true);
    // each negative value counts as 0, never as a credit
    const zeroed = run((s) => {
      s.setup = 0;
      s.post = 0;
      s.pkg = 0;
      s.del = 0;
      s.adds = [{ name: 'x', cost: 0, per: 2 }];
      s.fil[0].g = 0;
      s.fil[0].p = 0;
      s.dh = 0;
      s.handle = 0;
    });
    expect(R.cost).toBeCloseTo(zeroed.cost, 9);
    expect(base.cost).toBeGreaterThan(R.cost);
  });
  it('an all-empty form gives finite numbers', () => {
    const R = run((s) => {
      for (const k of ['qty', 'pp', 'ph', 'pm', 'prep', 'setup', 'handle', 'post', 'pack', 'dh', 'pkg', 'del'] as const)
        s[k] = '';
      s.fil = [{ b: '', n: '', t: 'PLA', p: '', sg: '', g: '', w: '', c: '#000000' }];
      s.adds = [{ name: '', cost: '', per: '' }];
      s.price.disc = '';
    });
    expect(finite(R)).toBe(true);
  });
  it('own price ₹0 makes a free item, health "loss"', () => {
    const R = run((s) => (s.price = { mode: 'manual', manual: '0', disc: 0, dt: 'pct' }));
    expect(R.piece).toBe(0);
    expect(R.taxable).toBe(0);
    expect(R.health).toBe('loss');
    expect(HEALTH[R.health].text).toContain('Ask the owner');
  });
  it('own price blank falls back to fair', () => {
    expect(run((s) => (s.price = { mode: 'manual', manual: '', disc: 0, dt: 'pct' })).piece).toBe(42);
  });
  it('150% discount is capped at the order value', () => {
    const R = run((s) => (s.price = { mode: 'fair', manual: '', disc: 150, dt: 'pct' }));
    expect(R.taxable).toBe(0);
    expect(R.disc).toBe(R.gross);
  });
  it('₹ discount larger than the order is capped', () => {
    const R = run((s) => (s.price = { mode: 'fair', manual: '', disc: 999999, dt: 'amt' }));
    expect(R.taxable).toBe(0);
    expect(R.disc).toBe(R.gross);
  });
  it('10% discount gives a thin, still-covered price', () => {
    const R = run((s) => (s.price = { mode: 'fair', manual: '', disc: 5, dt: 'pct' }));
    expect(R.taxable).toBeCloseTo(4200 * 0.95, 6);
    expect(['thin', 'cash']).toContain(R.health);
  });
  it('junk strings ("12abc", "NaN", "Infinity") give finite numbers', () => {
    const R = run((s) => {
      s.qty = '12abc';
      s.pp = '1e1';
      s.ph = 'NaN';
      s.pm = 'Infinity';
      s.prep = 'abc';
      s.fil[0].sg = 'Infinity';
      s.fil[0].p = 'NaN';
      s.price.disc = 'Infinity';
    });
    expect(finite(R)).toBe(true);
    expect(R.q).toBe(12);
  });
  it('quantity is rounded and never negative', () => {
    expect(run((s) => (s.qty = -5)).q).toBe(0);
    expect(run((s) => (s.qty = 2.6)).q).toBe(3);
  });
  it('a partial last plate uses warm-up plus per-piece time', () => {
    const R = run((s) => (s.qty = 30));
    // one full plate (200 min) + 6 warm-up + 5 pieces × (194/25)
    expect(R.hrs).toBeCloseTo((200 + 6 + (194 / 25) * 5) / 60, 9);
    expect(R.rem).toBe(5);
    expect(R.plates).toBe(2);
  });
  it('rounding step settings', () => {
    expect(roundUp(41.01, 1)).toBe(42);
    expect(roundUp(41.01, 5)).toBe(45);
    expect(roundUp(41.01, 10)).toBe(50);
    expect(roundUp(41.011, 0)).toBe(41.02);
    expect(roundUp(42, 1)).toBe(42);
    expect(roundUp(NaN, 1)).toBe(0);
  });
  it('fixJob repairs corrupt jobs', () => {
    const j = fixJob({ fil: 'x', adds: null, price: { mode: 'weird' }, cust: null });
    expect(j.fil).toHaveLength(1);
    expect(j.adds).toEqual([]);
    expect(j.price.mode).toBe('fair');
    expect(j.cust.state).toBe('29');
    expect(finite(compute(j, DEF))).toBe(true);
    expect(fixJob(null).qty).toBe(1);
  });
  it('snapshot freezes rate, qty, discount and visible lines', () => {
    const R = compute(SAMPLE, DEF);
    const it = snapshot(SAMPLE, R);
    expect(it.rate).toBe(42);
    expect(it.qty).toBe(100);
    expect(it.uqc).toBe('NOS');
    expect(it.mats).toBe('Bambu Lab PLA Basic + eSUN PLA+');
    expect(it.lines.every((l) => Math.abs(l[1]) > 0.004)).toBe(true);
  });
});

describe('fuzz: 500 random jobs', () => {
  it('every money value finite and ≥ 0; totals add up; fair covers cost × 1.10', () => {
    let seed = 20261212;
    const rnd = (a: number, b: number) => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return a + (seed / 4294967296) * (b - a);
    };
    const pick = <T>(a: T[]): T => a[Math.floor(rnd(0, a.length))];
    const bad: unknown[] = [];
    for (let i = 0; i < 500; i++) {
      const s = fixJob({
        cust: { state: pick(['27', '29', '07']) },
        qty: Math.floor(rnd(0, 2000)),
        pp: Math.floor(rnd(0, 120)),
        ph: Math.floor(rnd(0, 30)),
        pm: Math.floor(rnd(0, 59)),
        prep: rnd(-2, 15),
        fil: Array.from({ length: 1 + Math.floor(rnd(0, 4)) }, () => ({
          b: 'x',
          n: 'y',
          t: pick(['PLA', 'PETG', 'PC', 'TPU', 'PA / CF', 'Unknown']),
          p: rnd(-100, 8000),
          sg: pick([250, 500, 1000, 3000, 0, '']),
          g: rnd(-5, 900),
          w: rnd(0, 80),
          c: '#000000',
        })),
        setup: rnd(0, 60),
        handle: rnd(0, 10),
        post: rnd(0, 10),
        pack: rnd(0, 5),
        dh: rnd(0, 8),
        adds: [{ name: 'a', cost: rnd(-10, 200), per: Math.floor(rnd(0, 4)) }],
        pkg: rnd(0, 50),
        del: rnd(0, 800),
        price: {
          mode: pick<PriceMode>(['fair', 'r10', 'r20', 'r30', 'manual']),
          manual: pick([String(Math.floor(rnd(0, 500))), '', '-3']),
          disc: rnd(-5, 160),
          dt: pick(['pct', 'amt']),
        },
      });
      const cfg = { ...DEF, round: pick([0, 1, 5, 10]) };
      const R = compute(s, cfg);
      const t = totals([{ qty: R.q, rate: R.piece, disc: R.disc }], s.cust.state, cfg);
      const nums = [R.piece, R.taxable, R.cost, R.cash, R.hrs, R.grams, R.fairPiece, R.fairTotal, t.grand, t.tax];
      if (nums.some((v) => !Number.isFinite(v) || v < 0)) bad.push({ i, nums });
      if (R.lines.some((l) => !Number.isFinite(l[1]) || l[1] < 0)) bad.push({ i, lines: R.lines });
      if (Math.abs(t.taxable + t.tax - t.exact) > 0.01 || Math.abs(t.grand - t.exact) > 0.5) bad.push({ i, t });
      if (s.price.mode === 'fair' && R.q > 0 && R.fairTotal < R.cost * 1.1 - 0.01) bad.push({ i, under: true });
    }
    expect(bad).toEqual([]);
  });
});

describe('price list quantities', () => {
  it('accepts positive whole numbers ≤ 100000 and ignores junk', () => {
    expect(parseTiers('1, 7, abc, 0, -4, 1000000, 60')).toEqual([1, 7, 60]);
    expect(parseTiers('5;10 25,,  100000')).toEqual([5, 10, 25, 100000]);
    expect(parseTiers('2.5 1e3 −4')).toEqual([]);
    expect(parseTiers('')).toEqual([]);
  });
  it('adds the job quantity and pieces per plate, sorted and unique', () => {
    expect(tierList('1, 7, abc, 0, -4, 1000000, 60', SAMPLE)).toEqual([1, 7, 25, 60, 100]);
    expect(tierList('', SAMPLE)).toEqual([1, 5, 10, 25, 50, 100, 250, 500]);
  });
});
