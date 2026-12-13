import type { Num } from './types';

/** parseFloat, or 0 when the result is not a finite number. */
export const num = (v: unknown): number => {
  const n = parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : 0;
};

/** A non-negative number: negatives and junk become 0. */
export const pos = (v: unknown): number => Math.max(0, num(v));

export const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o)) as T;

const fmt = (v: number, d: number) =>
  Number(Number.isFinite(v) ? v : 0).toLocaleString('en-IN', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

/** ₹1,234 (UI style, no space). */
export const inr = (v: number, d = 0): string => '₹' + fmt(v, d);

/** ₹ 1,234.00 (document style, a space after ₹, always 2 decimals). */
export const inr2 = (v: number): string => '₹ ' + fmt(v, 2);

/** Format a plain number with Indian grouping. */
export const grp = (v: number, d = 0): string => fmt(v, d);

export const isNumLike = (v: Num): boolean => String(v).trim() !== '' && Number.isFinite(parseFloat(String(v)));
