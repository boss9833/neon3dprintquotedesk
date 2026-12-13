import { describe, expect, it } from 'vitest';
import { DEF } from './defaults';
import { gstinLooksValid, sellerState, stateFromGstin, stateName, STATES, taxSplit, totals, uqcFor } from './gst';

describe('GST', () => {
  it('same state as the seller GSTIN → CGST 90 + SGST 90', () => {
    const t = taxSplit(1000, '27', DEF);
    expect(t.intra).toBe(true);
    expect(t.cgst).toBe(90);
    expect(t.sgst).toBe(90);
    expect(t.igst).toBe(0);
  });
  it('other state → IGST 180', () => {
    const t = taxSplit(1000, '29', DEF);
    expect(t.intra).toBe(false);
    expect(t.igst).toBe(180);
    expect(t.cgst + t.sgst).toBe(0);
  });
  it('seller state comes from the GSTIN, 27 when blank', () => {
    expect(sellerState(DEF)).toBe('27');
    expect(sellerState({ biz: { ...DEF.biz, gstin: '' } })).toBe('27');
    expect(sellerState({ biz: { ...DEF.biz, gstin: '29ABCDE1234F1Z5' } })).toBe('29');
  });
  it('totals round to whole rupees and report the round off', () => {
    const T = totals(
      [
        { qty: 3, rate: 33.33, disc: 0 },
        { qty: 1, rate: 10, disc: 1 },
      ],
      '29',
      DEF,
    );
    expect(T.gross).toBeCloseTo(109.99, 6);
    expect(T.taxable).toBeCloseTo(108.99, 6);
    expect(T.exact).toBeCloseTo(108.99 * 1.18, 6);
    expect(T.grand).toBe(Math.round(108.99 * 1.18));
    expect(T.round).toBeCloseTo(T.grand - T.exact, 9);
  });
  it('the sample order of 100 × ₹42 to Karnataka is ₹4,956', () => {
    expect(totals([{ qty: 100, rate: 42, disc: 0 }], '29', DEF).grand).toBe(4956);
  });
  it('GSTIN format and state lookup', () => {
    expect(gstinLooksValid('27BZSPV5411Q1ZA')).toBe(true);
    expect(gstinLooksValid('29ABCDE1234F1Z5')).toBe(true);
    expect(gstinLooksValid('29ABCDE1234F1X5')).toBe(false);
    expect(gstinLooksValid('12')).toBe(false);
    expect(stateFromGstin('29ABCDE1234F1Z5')).toBe('29');
    expect(stateFromGstin('25XXXX')).toBe(null);
    expect(stateName('29')).toBe('Karnataka');
    expect(stateName('97')).toBe('Other Territory');
    expect(STATES).toHaveLength(37);
  });
  it('UQC', () => {
    expect(uqcFor('3926')).toBe('NOS');
    expect(uqcFor('9989')).toBe('-');
    expect(uqcFor('998898')).toBe('-');
  });
});
