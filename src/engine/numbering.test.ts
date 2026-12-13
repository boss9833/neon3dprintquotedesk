import { describe, expect, it } from 'vitest';
import { DEF } from './defaults';
import { clone } from './num';
import { addDays, bumpIfAuto, fileName, fy, isoOf, nextNo, setCtr } from './numbering';

describe('financial year and numbering', () => {
  it('financial year boundaries', () => {
    expect(fy('2027-03-31')).toBe('26-27');
    expect(fy('2027-04-01')).toBe('27-28');
    expect(fy('2026-12-12')).toBe('26-27');
  });
  it('local dates, never UTC: 00:30 IST on 1 April is still 1 April', () => {
    // A Date built from local parts must give the same local ISO date.
    expect(isoOf(new Date(2027, 3, 1, 0, 30))).toBe('2027-04-01');
    expect(fy(isoOf(new Date(2027, 3, 1, 0, 30)))).toBe('27-28');
  });
  it('adds days across months and years', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(addDays('2027-03-25', 30)).toBe('2027-04-24');
  });
  it('golden numbers', () => {
    expect(nextNo('inv', '2026-12-12', DEF)).toBe('NV/26-27/0014');
    expect(nextNo('inv', '2027-04-02', DEF)).toBe('NV/27-28/0001');
    expect(nextNo('q', '2026-12-12', DEF)).toBe('NV/Q/26-27/0001');
    expect(nextNo('pi', '2026-12-12', DEF)).toBe('NV/PI/26-27/0001');
  });
  it('counter moves only when the auto-suggested number was used', () => {
    const c = clone(DEF);
    const used = bumpIfAuto(c, 'q', '2026-12-12', 'NV/Q/26-27/0001');
    expect(nextNo('q', '2026-12-12', { num: used })).toBe('NV/Q/26-27/0002');
    const typed = bumpIfAuto(c, 'q', '2026-12-12', 'MY-OWN-7');
    expect(nextNo('q', '2026-12-12', { num: typed })).toBe('NV/Q/26-27/0001');
  });
  it('counters are per type per financial year', () => {
    let n = clone(DEF.num);
    n = setCtr(n, 'inv', '27-28', 5);
    expect(nextNo('inv', '2027-06-01', { num: n })).toBe('NV/27-28/0005');
    expect(nextNo('inv', '2026-12-12', { num: n })).toBe('NV/26-27/0014');
    expect(nextNo('q', '2027-06-01', { num: n })).toBe('NV/Q/27-28/0001');
  });
  it('file names have no slash', () => {
    expect(fileName('NV/26-27/0014 Sample customer') + '.pdf').toBe('NV-26-27-0014 Sample customer.pdf');
    expect(fileName('NV/Q/26-27/0001 <b>A&B</b>: "x"')).toBe('NV-Q-26-27-0001 bAB-b x');
  });
});
