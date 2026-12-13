/**
 * Shared test setup. Every test fails on: a request to another origin, a console
 * error, a page error, or an alert/confirm dialog. Time is fixed at
 * 12 Dec 2026, 10:00 IST so document numbers are predictable.
 */
import { readFileSync } from 'node:fs';
import { test as base, expect, type APIRequestContext, type Download, type Page } from '@playwright/test';
import { TEST_EMAIL, TEST_PASSWORD } from './auth-env';
// @ts-expect-error no types for the internal path
import pdfParse from 'pdf-parse/lib/pdf-parse.js';

export const NOW = new Date('2026-12-12T10:00:00+05:30');

type Opts = {
  allowShare: boolean;
  seed: Record<string, unknown> | null;
  blockStorage: boolean;
  fixedClock: boolean;
  signedIn: boolean;
};

export const test = base.extend<Opts & { guard: { errors: string[]; outside: string[] } }>({
  allowShare: [false, { option: true }],
  seed: [null, { option: true }],
  blockStorage: [false, { option: true }],
  fixedClock: [true, { option: true }],
  signedIn: [true, { option: true }],
  guard: [
    async ({ page, context, baseURL, allowShare, seed, blockStorage, fixedClock, signedIn }, use) => {
      const origin = new URL(baseURL!).origin;
      const errors: string[] = [];
      const outside: string[] = [];
      context.on('request', (r) => {
        const u = r.url();
        if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) outside.push(u);
      });
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('dialog', (d) => {
        errors.push('dialog: ' + d.message());
        void d.dismiss();
      });
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
      // Sign in the way the login form does; the cookie lands in this browser context.
      if (signedIn) await signInWithRequest(context.request, origin);
      if (fixedClock) await page.clock.setFixedTime(NOW);
      if (!allowShare)
        await page.addInitScript(() => {
          try {
            Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true });
            Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true });
          } catch {
            /* ignore */
          }
        });
      if (seed)
        await page.addInitScript((s) => {
          try {
            if (sessionStorage.getItem('__seeded')) return;
            for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v));
            sessionStorage.setItem('__seeded', '1');
          } catch {
            /* ignore */
          }
        }, seed);
      if (blockStorage)
        await page.addInitScript(() => {
          const boom = () => {
            throw new Error('storage blocked');
          };
          for (const k of ['localStorage', 'sessionStorage', 'indexedDB'])
            Object.defineProperty(window, k, { get: boom, configurable: true });
        });
      await use({ errors, outside });
      expect(outside, 'requests to other origins').toEqual([]);
      expect(errors, 'console or page errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function signInWithRequest(request: APIRequestContext, origin: string) {
  const r = await request.post('/__auth/login', {
    form: { email: TEST_EMAIL, password: TEST_PASSWORD, next: '/' },
    headers: { origin },
    maxRedirects: 0,
  });
  expect(r.status(), 'test sign-in').toBe(303);
}

export const isWide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 960;

export async function open(page: Page, path = '/') {
  await page.goto(path);
  await expect(page.locator('[data-hydrated="1"]')).toBeVisible();
  // lazily loaded tabs: wait until the screen (not the loading line) is on screen
  await expect(page.locator('main h1')).toBeVisible();
}

/** The price per piece as shown to the user (price bar on phones, summary on wide screens). */
export async function shownPiece(page: Page): Promise<string> {
  const loc = isWide(page) ? page.getByTestId('sum-piece').first() : page.getByTestId('bar-piece');
  return (await loc.textContent())?.trim() ?? '';
}

/** Open the summary: inline on the price step (phones) or the sticky column (wide). */
export async function summary(page: Page) {
  if (!isWide(page)) await step(page, 'price');
  else if ((await page.getByTestId('summary').count()) === 0) await page.locator('[data-tab=quote]').click();
  return page.getByTestId('summary').first();
}

export async function pdfText(d: Download): Promise<{ text: string; flat: string; pages: number }> {
  const p = await d.path();
  const r = await pdfParse(readFileSync(p));
  return { text: r.text as string, flat: (r.text as string).replace(/\s+/g, ''), pages: r.numpages as number };
}

/** Make a PDF from the options sheet. Returns the download. */
export async function makePdf(
  page: Page,
  doc: 'q' | 'pi' | 'inv',
  opts: { toggles?: Record<string, boolean>; date?: string; from?: 'summary' | 'none' } = {},
): Promise<Download> {
  if (opts.from !== 'none') {
    if (!isWide(page) && !page.url().endsWith('/quote/price')) await step(page, 'price');
    await page.getByTestId('make-pdf').first().click();
  }
  const sheet = page.locator('#pdf-sheet');
  await expect(sheet).toBeVisible();
  await sheet.locator(`[data-testid=doc-type] [data-value=${doc}]`).click();
  if (opts.date) await sheet.getByTestId('pdf-date').fill(opts.date);
  for (const [k, v] of Object.entries(opts.toggles ?? {})) await sheet.getByTestId(`opt-${k}`).setChecked(v);
  const [d] = await Promise.all([page.waitForEvent('download'), sheet.getByTestId('pdf-make').click()]);
  await expect(page.locator('#pdf-sheet')).toBeHidden();
  return d;
}

/** Go to a quote step. On wide screens all steps are on one page. */
export async function step(page: Page, id: 'customer' | 'item' | 'filament' | 'extras' | 'price') {
  const loaded = page.url().startsWith('http') && (await page.locator('[data-hydrated="1"]').count()) > 0;
  if (!loaded) return open(page, id === 'customer' ? '/' : `/quote/${id}`);
  // Navigate inside the app (no reload), as a person would.
  if ((await page.locator('[data-step]').count()) === 0) await page.locator('[data-tab=quote]').click();
  await page.locator(`[data-step=${id}]`).click();
  if (!isWide(page)) await expect(page).toHaveURL(id === 'customer' ? /\/$/ : new RegExp(`/quote/${id}$`));
}

export async function openAllSettings(page: Page) {
  await expect(page.getByTestId('sec-owner')).toBeVisible();
  const closed = page.locator('details:not([open]) > summary');
  while ((await closed.count()) > 0) await closed.first().click();
}
