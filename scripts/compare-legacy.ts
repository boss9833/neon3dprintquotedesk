/**
 * Builds the same sample tax invoice with v2.1 (legacy/index.html) and with this app,
 * so the two can be compared page by page.
 *   npx vite-node scripts/compare-legacy.ts
 *   python scripts/render-pdfs.py      (renders both to PNG with PyMuPDF and writes a diff)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { DEF, SAMPLE } from '../src/engine/defaults';
import { compute, snapshot } from '../src/engine/pricing';
import { toBase64 } from '../src/pdf/fonts';
import { defaultOptions, makeQuotePdf } from '../src/pdf/quote';

const out = 'test-results/compare';
mkdirSync(out, { recursive: true });
const o = { ...defaultOptions('inv'), no: 'NV/26-27/0014', date: '2026-12-12', until: '2027-01-11' };

// this app
const pub = (p: string) => new Uint8Array(readFileSync(`public/${p}`));
const assets = {
  R: toBase64(pub('pdf-fonts/Inter-400Regular.ttf')),
  S: toBase64(pub('pdf-fonts/Inter-600SemiBold.ttf')),
  B: toBase64(pub('pdf-fonts/Inter-700Bold.ttf')),
  logo: pub('brand/logo_round.png'),
  sign: pub('brand/sign.png'),
};
const items = [snapshot(SAMPLE, compute(SAMPLE, DEF))];
const mine = makeQuotePdf({ items, cust: SAMPLE.cust, cfg: DEF, o }, assets);
writeFileSync(`${out}/v3-tax-invoice.pdf`, Buffer.from(mine.output('arraybuffer')));

// v2.1
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL('legacy/index.html').href);
await page.waitForFunction(() => (window as unknown as { NeonPrint?: unknown }).NeonPrint);
const b64 = await page.evaluate((opts) => {
  const w = window as unknown as { NeonPrint: { makePDF(o: unknown): { output(t: string): string } } };
  return w.NeonPrint.makePDF(opts).output('datauristring').split(',')[1];
}, o);
writeFileSync(`${out}/v21-tax-invoice.pdf`, Buffer.from(b64, 'base64'));
await browser.close();
console.log('wrote', `${out}/v21-tax-invoice.pdf`, `${out}/v3-tax-invoice.pdf`);
