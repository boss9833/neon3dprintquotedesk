import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
// pdf-parse's index runs a self-test when imported from ESM; the lib file does not.
// @ts-expect-error no types for the internal path
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { DEF, SAMPLE } from '../engine/defaults';
import { clone } from '../engine/num';
import { compute, ladder, snapshot } from '../engine/pricing';
import type { Job, QuoteItem } from '../engine/types';
import { toBase64, type PdfAssets } from './fonts';
import { makePriceListPdf } from './priceList';
import { makeQr, upiLink } from './qr';
import { defaultOptions, makeQuotePdf, type PdfOptions } from './quote';

const pub = (p: string) => new Uint8Array(readFileSync(fileURLToPath(new URL(`../../public/${p}`, import.meta.url))));
const assets: PdfAssets = {
  R: toBase64(pub('pdf-fonts/Inter-400Regular.ttf')),
  S: toBase64(pub('pdf-fonts/Inter-600SemiBold.ttf')),
  B: toBase64(pub('pdf-fonts/Inter-700Bold.ttf')),
  logo: pub('brand/logo_round.png'),
  sign: pub('brand/sign.png'),
};

const item = (m?: (j: Job) => void): QuoteItem => {
  const j = clone(SAMPLE);
  m?.(j);
  return snapshot(j, compute(j, DEF));
};

const opts = (doc: PdfOptions['doc'], over: Partial<PdfOptions> = {}): PdfOptions => ({
  ...defaultOptions(doc),
  no: doc === 'inv' ? 'NV/26-27/0014' : doc === 'pi' ? 'NV/PI/26-27/0001' : 'NV/Q/26-27/0001',
  date: '2026-12-12',
  until: '2026-12-19',
  ...over,
});

async function parse(doc: ReturnType<typeof makeQuotePdf>) {
  const buf = Buffer.from(doc.output('arraybuffer'));
  const r = await pdfParse(buf);
  return { text: r.text as string, flat: (r.text as string).replace(/\s+/g, ''), pages: r.numpages as number };
}

describe('UPI code', () => {
  it('builds the payment link', () => {
    expect(upiLink('9833450699-2@axl', 'Neon Visuals', 4956, 'NV/26-27/0014')).toBe(
      'upi://pay?pa=9833450699-2%40axl&pn=Neon%20Visuals&am=4956&cu=INR&tn=NV%2F26-27%2F0014',
    );
    expect(upiLink('a@b', 'X', 10.5, 'Q1')).toContain('am=10.50');
  });
  it('makes a QR matrix', () => {
    const q = makeQr('upi://pay?pa=a@b');
    expect(q.size).toBeGreaterThanOrEqual(21);
  });
});

describe('default toggles', () => {
  it('quotes and invoices differ only where the brief says', () => {
    const q = defaultOptions('q');
    const inv = defaultOptions('inv');
    expect([q.hsn, q.qr, q.copy]).toEqual([false, false, '']);
    expect([inv.hsn, inv.qr, inv.copy, inv.rcm]).toEqual([true, true, 'ORIGINAL FOR RECIPIENT', 'No']);
    for (const o of [q, inv])
      expect([o.bd, o.spec, o.words, o.bank, o.sign, o.terms, o.disc, o.msme]).toEqual([
        false,
        true,
        true,
        true,
        true,
        true,
        true,
        true,
      ]);
  });
});

describe('documents', () => {
  it('quotation with breakdown', async () => {
    const d = makeQuotePdf({ items: [item()], cust: SAMPLE.cust, cfg: DEF, o: opts('q', { bd: true }) }, assets);
    const { text, flat } = await parse(d);
    expect(text).toContain('NV/Q/26-27/0001');
    expect(text).toContain('27BZSPV5411Q1ZA');
    expect(text).toContain('Grand Total');
    expect(flat).toContain('QUOTATION');
    expect(text).toContain('Handling and overheads');
    expect(text).toContain('₹ 4,956.00');
    expect(text).not.toContain('Scan to pay');
    expect(text).toContain('Prices are valid until 2026-12-19.');
  });
  it('tax invoice to Karnataka', async () => {
    const d = makeQuotePdf({ items: [item()], cust: SAMPLE.cust, cfg: DEF, o: opts('inv') }, assets);
    const { text, flat } = await parse(d);
    expect(text).toContain('NV/26-27/0014');
    expect(text).toContain('IGST');
    expect(text).toContain('reverse charge');
    expect(text).toContain('IDFC FIRST');
    expect(text).toContain('Rupees Four Thousand Nine Hundred Fifty Six Only');
    expect(text).toContain('Scan to pay');
    expect(flat).toContain('TAXINVOICE');
    expect(text).toContain('Karnataka / Inter-state');
  });
  it('intra-state shows CGST and SGST', async () => {
    const cust = { ...SAMPLE.cust, state: '27', gstin: '27ABCDE1234F1Z5' };
    const { text } = await parse(makeQuotePdf({ items: [item()], cust, cfg: DEF, o: opts('inv') }, assets));
    expect(text).toContain('CGST @ 9%');
    expect(text).toContain('SGST @ 9%');
    expect(text).not.toContain('IGST');
  });
  it('proforma with every toggle off is one page with no bank details', async () => {
    const off = {
      bd: false,
      spec: false,
      hsn: false,
      words: false,
      bank: false,
      qr: false,
      sign: false,
      terms: false,
      disc: false,
      msme: false,
      copy: '',
    };
    const { text, pages } = await parse(
      makeQuotePdf({ items: [item()], cust: SAMPLE.cust, cfg: DEF, o: opts('pi', off) }, assets),
    );
    expect(pages).toBe(1);
    expect(text).not.toContain('IDFC FIRST');
    expect(text).not.toContain('MSME');
    expect(text).toContain('proforma invoice and is not a tax invoice');
  });
  it('22 long items flow over 3+ pages and every item is present', async () => {
    const items = Array.from({ length: 22 }, (_, i) =>
      item((j) => {
        j.item.name = `Item ${i + 1} long description for a corporate gifting order ` + 'X'.repeat(70);
        j.item.notes = 'Engraved logo on the front, matte finish, gift box';
      }),
    );
    const { flat, pages } = await parse(
      makeQuotePdf({ items, cust: SAMPLE.cust, cfg: DEF, o: opts('q', { bd: true }) }, assets),
    );
    expect(pages).toBeGreaterThanOrEqual(3);
    for (let i = 1; i <= 22; i++) expect(flat).toContain(`Item${i}longdescription`);
  });
  it('10% discount shows Less: discount and the right taxable value', async () => {
    const it10 = item((j) => (j.price.disc = 10));
    const { text } = await parse(makeQuotePdf({ items: [it10], cust: SAMPLE.cust, cfg: DEF, o: opts('q') }, assets));
    expect(text).toContain('Less: discount');
    expect(text).toContain('₹ 3,780.00');
  });
  it('a ₹0 item has no scan-to-pay code', async () => {
    const free = item((j) => (j.price = { mode: 'manual', manual: '0', disc: 0, dt: 'pct' }));
    const { text } = await parse(makeQuotePdf({ items: [free], cust: SAMPLE.cust, cfg: DEF, o: opts('inv') }, assets));
    expect(text).not.toContain('Scan to pay');
    expect(text).toContain('Rupees Zero Only');
  });
  it('price list', async () => {
    const rows = ladder('', SAMPLE, DEF);
    const { text, flat } = await parse(makePriceListPdf({ job: SAMPLE, cfg: DEF, rows, date: '2026-12-12' }, assets));
    expect(flat).toContain('PRICELIST');
    expect(text).toContain('With 18% GST');
    expect(text).toContain('100 pcs');
    expect(text).toContain('₹ 42.00');
  });
});
