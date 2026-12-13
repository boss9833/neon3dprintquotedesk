// Dev helper: screenshots of every screen and a list of console errors.
// node scripts/smoke.mjs [width] [scheme]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const W = Number(process.argv[2] || 390);
const scheme = process.argv[3] || 'light';
const base = 'http://127.0.0.1:4173';
mkdirSync('test-results/smoke', { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({
  viewport: { width: W, height: 844 },
  deviceScaleFactor: 1,
  colorScheme: scheme,
  hasTouch: W < 900,
  isMobile: W < 900,
});
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
page.on('pageerror', (e) => errs.push(String(e)));
for (const p of [
  '/',
  '/quote/item',
  '/quote/filament',
  '/quote/extras',
  '/quote/price',
  '/prices',
  '/saved',
  '/settings',
]) {
  await page.goto(base + p);
  await page.waitForSelector('[data-hydrated="1"]');
  await page.waitForTimeout(150);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  await page.screenshot({
    path: `test-results/smoke/${W}-${scheme}${p.replace(/\//g, '_') || '_'}.png`,
    fullPage: true,
  });
  console.log(p, 'scrollWidth', sw);
}
console.log('errors', errs);
await b.close();
