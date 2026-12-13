import { pos } from './num';
import type { Config, QuoteItem, TaxSplit, Totals } from './types';

export const STATES: [string, string][] = [
  ['01', 'Jammu and Kashmir'],
  ['02', 'Himachal Pradesh'],
  ['03', 'Punjab'],
  ['04', 'Chandigarh'],
  ['05', 'Uttarakhand'],
  ['06', 'Haryana'],
  ['07', 'Delhi'],
  ['08', 'Rajasthan'],
  ['09', 'Uttar Pradesh'],
  ['10', 'Bihar'],
  ['11', 'Sikkim'],
  ['12', 'Arunachal Pradesh'],
  ['13', 'Nagaland'],
  ['14', 'Manipur'],
  ['15', 'Mizoram'],
  ['16', 'Tripura'],
  ['17', 'Meghalaya'],
  ['18', 'Assam'],
  ['19', 'West Bengal'],
  ['20', 'Jharkhand'],
  ['21', 'Odisha'],
  ['22', 'Chhattisgarh'],
  ['23', 'Madhya Pradesh'],
  ['24', 'Gujarat'],
  ['26', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['27', 'Maharashtra'],
  ['29', 'Karnataka'],
  ['30', 'Goa'],
  ['31', 'Lakshadweep'],
  ['32', 'Kerala'],
  ['33', 'Tamil Nadu'],
  ['34', 'Puducherry'],
  ['35', 'Andaman and Nicobar Islands'],
  ['36', 'Telangana'],
  ['37', 'Andhra Pradesh'],
  ['38', 'Ladakh'],
  ['97', 'Other Territory'],
];

export const DEFAULT_STATE = '29';

export const stateName = (code: string): string => STATES.find((s) => s[0] === code)?.[1] ?? '';

export const isStateCode = (code: string): boolean => STATES.some((s) => s[0] === code);

export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/;

export const gstinLooksValid = (g: string): boolean => GSTIN_RE.test(String(g || '').toUpperCase());

/** State code from a GSTIN's first two digits, or null when they are not a known state. */
export const stateFromGstin = (g: string): string | null => {
  const sc = String(g || '').slice(0, 2);
  return isStateCode(sc) ? sc : null;
};

/** The seller's state: first two digits of the company GSTIN, 27 when blank. */
export const sellerState = (cfg: Pick<Config, 'biz'>): string => String(cfg.biz.gstin || '').slice(0, 2) || '27';

export const uqcFor = (hsn: string): string => (hsn === '3926' ? 'NOS' : '-');

export function taxSplit(taxable: number, stateCode: string, cfg: Pick<Config, 'gst' | 'biz'>): TaxSplit {
  const g = pos(cfg.gst) / 100;
  const t = Math.max(0, taxable);
  const intra = stateCode === sellerState(cfg);
  return intra
    ? { intra, cgst: (t * g) / 2, sgst: (t * g) / 2, igst: 0, tax: t * g }
    : { intra, cgst: 0, sgst: 0, igst: t * g, tax: t * g };
}

export function totals(
  items: Pick<QuoteItem, 'qty' | 'rate' | 'disc'>[],
  stateCode: string,
  cfg: Pick<Config, 'gst' | 'biz'>,
): Totals {
  const gross = items.reduce((a, x) => a + pos(x.qty) * pos(x.rate), 0);
  const disc = Math.min(
    gross,
    items.reduce((a, x) => a + pos(x.disc), 0),
  );
  const taxable = gross - disc;
  const t = taxSplit(taxable, stateCode, cfg);
  const exact = taxable + t.tax;
  const grand = Math.round(exact);
  return { gross, disc, taxable, ...t, exact, grand, round: grand - exact };
}
