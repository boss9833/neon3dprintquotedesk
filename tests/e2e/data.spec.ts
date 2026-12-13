import { expect, isWide, makePdf, open, openAllSettings, pdfText, shownPiece, step, summary, test } from './fixtures';

test.describe('owner view', () => {
  test('wrong PIN does nothing; right PIN with Enter shows the meter; off hides it', async ({ page }) => {
    // the team view never shows the percentage
    await open(page, isWide(page) ? '/' : '/quote/price');
    let s = page.getByTestId('summary').first();
    await expect(s.getByTestId('breakdown')).toContainText('Handling and overheads');
    expect(await s.textContent()).not.toContain('10%');
    expect(await page.getByTestId('breakdown').first().textContent()).not.toContain('%');
    await open(page, '/settings');
    await openAllSettings(page);
    const settingsText = (await page.locator('main').textContent()) ?? '';
    expect(settingsText).not.toContain('10%');
    expect(settingsText).not.toContain('Handling and overheads (%)');

    await page.getByTestId('owner-pin').fill('1111');
    await page.getByTestId('owner-on-btn').click();
    await expect(page.getByText('Wrong PIN')).toBeVisible();
    await expect(page.getByTestId('owner-on')).toHaveCount(0);

    await page.getByTestId('owner-pin').fill('2026');
    await page.getByTestId('owner-pin').press('Enter');
    await expect(page.getByTestId('owner-on')).toBeVisible();
    await expect(page.getByTestId('o-oh')).toHaveValue('10');
    s = await summary(page);
    await expect(s.getByTestId('owner-meter')).toBeVisible();
    await expect(s.getByTestId('owner-box')).toContainText('still cover');
    await expect(s.getByTestId('owner-box')).toContainText('Margin on this bill');

    await page.locator('[data-tab=settings]').click();
    await page.getByTestId('owner-off').click();
    await expect(page.getByTestId('owner-pin')).toBeVisible();
    s = await summary(page);
    await expect(s.getByTestId('owner-meter')).toHaveCount(0);
  });

  test('owner view is per session and the margin field changes prices', async ({ page }) => {
    await open(page, '/settings');
    await openAllSettings(page);
    await page.getByTestId('owner-pin').fill('2026');
    await page.getByTestId('owner-pin').press('Enter');
    await page.getByTestId('o-oh').fill('20');
    await step(page, 'price');
    expect(await shownPiece(page)).not.toBe('₹42');
  });
});

test.describe('settings', () => {
  test('copy, restore, paste brings values back; junk is refused; sources stay', async ({ page }) => {
    await open(page, '/settings');
    await openAllSettings(page);
    await page.getByTestId('s-labour').fill('150');
    await page.getByTestId('copy-settings').click();
    await expect(page.getByText('Settings copied')).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    const parsed = JSON.parse(copied);
    expect(parsed.np3).toBe(1);
    expect('pin' in parsed.cfg).toBe(false);
    expect('oh' in parsed.cfg).toBe(false);
    expect(copied).not.toContain('2026"');

    await page.getByTestId('restore-defaults').click();
    await expect(page.getByTestId('s-labour')).toHaveValue('120');
    await page.getByTestId('paste-box').fill(copied);
    await page.getByTestId('load-settings').click();
    await expect(page.getByText('Settings loaded')).toBeVisible();
    await expect(page.getByTestId('s-labour')).toHaveValue('150');

    await page.getByTestId('paste-box').fill('{"hello": 1}');
    await page.getByTestId('load-settings').click();
    await expect(page.getByText('That text is not a settings code')).toBeVisible();
    await expect(page.getByTestId('s-labour')).toHaveValue('150');

    // editing a rate leaves every filament source alone; editing one price marks only that row
    await expect(page.getByTestId('cat-src-0')).toContainText('kspelectronics.in');
    await page.getByTestId('cat-p-3').fill('1100');
    await expect(page.getByTestId('cat-src-3')).toContainText('your price');
    await expect(page.getByTestId('cat-src-4')).toContainText('zbotic.in');
    await expect(page.getByTestId('mach-note')).toContainText('₹25.20 per print hour');
  });

  test('document numbers show the financial year', async ({ page }) => {
    await open(page, '/settings');
    await openAllSettings(page);
    await expect(page.getByTestId('sec-num')).toContainText('Financial year 26-27');
    await expect(page.getByTestId('n-inv')).toHaveValue('14');
    await page.getByTestId('n-inv').fill('20');
    await expect(page.getByTestId('sec-num')).toContainText('NV/26-27/0020');
  });
});

test.describe('saved', () => {
  test('save, search, open, delete with undo', async ({ page }) => {
    await open(page, '/saved');
    await expect(page.getByTestId('saved-empty')).toContainText('Nothing saved yet. Make a PDF or press Save.');
    await step(page, 'price');
    await page.getByTestId('save').first().click();
    await expect(page.getByText('Saved', { exact: true }).last()).toBeVisible();
    await step(page, 'item');
    await page.getByTestId('qty').fill('9');
    await page.locator('[data-tab=saved]').click();
    await expect(page.getByTestId('saved-item')).toHaveCount(1);
    await expect(page.getByTestId('saved-item')).toContainText('Draft');
    await expect(page.getByTestId('saved-item')).toContainText('Sample customer');
    await expect(page.getByTestId('saved-item')).toContainText('₹4,956');
    await page.getByTestId('saved-search').fill('keychain');
    await expect(page.getByTestId('saved-item')).toHaveCount(1);
    await page.getByTestId('saved-search').fill('zzz');
    await expect(page.getByTestId('saved-item')).toHaveCount(0);
    await page.getByTestId('saved-search').fill('');
    await page.getByRole('button', { name: /^Open/ }).click();
    await expect(page).toHaveURL(/\/quote\/price$/);
    await step(page, 'item');
    await expect(page.getByTestId('qty')).toHaveValue('100');
    await page.locator('[data-tab=saved]').click();
    await page.getByRole('button', { name: /^Delete/ }).click();
    await expect(page.getByTestId('saved-item')).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByTestId('saved-item')).toHaveCount(1);
  });

  test('make PDF again from a saved document', async ({ page }) => {
    await open(page, '/quote/price');
    await makePdf(page, 'inv');
    await page.locator('[data-tab=saved]').click();
    await expect(page.getByTestId('saved-item')).toContainText('Tax invoice');
    await page.getByRole('button', { name: /^Make PDF again/ }).click();
    await expect(page.getByTestId('pdf-no')).toHaveValue('NV/26-27/0014');
    const d = await makePdf(page, 'inv', { from: 'none' });
    expect((await pdfText(d)).text).toContain('NV/26-27/0014');
    await expect(page.getByTestId('saved-item')).toHaveCount(1);
  });
});

test.describe('persistence', () => {
  test('a changed quantity survives a reload', async ({ page }) => {
    await open(page, '/quote/item');
    await page.getByTestId('qty').fill('77');
    await page.waitForTimeout(400);
    await page.reload();
    await expect(page.locator('[data-hydrated="1"]')).toBeVisible();
    await expect(page.getByTestId('qty')).toHaveValue('77');
  });
});

const np2Job = {
  cust: { name: 'Migrated person', company: 'Migrated Co', phone: '', email: '', addr: 'Pune', gstin: '', state: '27' },
  item: { name: 'Old stand', notes: '', spec: '0.4 mm nozzle, 0.20 mm layer', hsn: '3926' },
  qty: 33,
  pp: 11,
  ph: 2,
  pm: 0,
  prep: 6,
  fil: [{ b: 'Bambu Lab', n: 'PLA Basic', t: 'PLA', p: 1250, sg: 1000, g: 40, w: 0, c: '#1d2126' }],
  setup: 10,
  handle: 4,
  post: 0,
  pack: 0.3,
  dh: 0,
  adds: [],
  pkg: 0,
  del: 0,
  price: { mode: 'fair', manual: '', disc: 0, dt: 'pct' },
};

test.describe('migration from v2.1', () => {
  test.use({
    seed: {
      np2_cfg: {
        labour: 130,
        num: { qp: 'NV/Q/', qn: 5, pp: 'NV/PI/', pn: 1, ip: 'NV/', in: 21, base: '26-27', ctr: {} },
      },
      np2_job: np2Job,
      np2_basket: { items: [] },
      np2_saved: [
        {
          no: 'NV/26-27/0013',
          doc: 'inv',
          date: '2026-11-30',
          cust: 'Migrated Co',
          grand: 23730,
          job: np2Job,
          items: [
            {
              name: 'Old stand',
              qty: 33,
              rate: 610,
              disc: 0,
              taxable: 20130,
              hsn: '3926',
              mats: 'Bambu Lab PLA Basic',
              hrs: 6,
              plates: 3,
              lines: [],
              job: np2Job,
            },
          ],
        },
      ],
    },
  });
  test('imports np2 settings, job and saved documents', async ({ page }) => {
    await open(page, '/quote/item');
    await expect(page.getByTestId('qty')).toHaveValue('33');
    await open(page, '/saved');
    await expect(page.getByTestId('saved-item')).toContainText('NV/26-27/0013');
    await expect(page.getByTestId('saved-item')).toContainText('₹23,730');
    await page.getByRole('button', { name: /^Open/ }).click();
    await open(page, '/settings');
    await expect(page.getByTestId('s-labour')).toHaveValue('130');
    await openAllSettings(page);
    await expect(page.getByTestId('n-inv')).toHaveValue('21');
    // old keys are never deleted
    expect(await page.evaluate(() => localStorage.getItem('np2_job'))).not.toBeNull();
  });
});

test.describe('migration from v1', () => {
  test.use({
    seed: {
      np_saved: [
        {
          no: 'NP-0007',
          date: '2025-06-01',
          cust: 'First version customer',
          grand: 1180,
          job: {
            cust: { name: 'First version customer', item: 'Coaster' },
            qty: 10,
            pp: 10,
            ph: 1,
            pm: 0,
            prep: 6,
            fil: [{ name: 'PLA', type: 'PLA', rate: 1200, g: 50, w: 0, color: '#ff0000' }],
            setup: 10,
            handle: 4,
            post: 0,
            pack: 0,
            dh: 0,
            adds: [],
            pkg: 0,
            del: 0,
          },
          items: [{ item: 'Coaster', qty: 10, piece: 100, total: 1000, hrs: 1, plates: 1, job: null }],
        },
      ],
    },
  });
  test('imports v1 saved quotes and opens them', async ({ page }) => {
    await open(page, '/saved');
    await expect(page.getByTestId('saved-item')).toContainText('NP-0007');
    await expect(page.getByTestId('saved-item')).toContainText('10 × Coaster');
    await page.getByRole('button', { name: /^Open/ }).click();
    await step(page, 'item');
    await expect(page.getByTestId('qty')).toHaveValue('10');
  });
});

test.describe('storage blocked', () => {
  test.use({ blockStorage: true });
  test('a quote and a PDF still work in memory', async ({ page }) => {
    await open(page, '/quote/price');
    expect(await shownPiece(page)).toBe('₹42');
    await step(page, 'item');
    await page.getByTestId('qty').fill('50');
    const d = await makePdf(page, 'q');
    expect((await pdfText(d)).text).toContain('Grand Total');
  });
});

test.describe('offline', () => {
  test.use({ fixedClock: false });
  test('after the first visit it reloads and makes a PDF with the network off', async ({ page, context }) => {
    await open(page, '/');
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      return !!reg.active;
    });
    // make sure the page is controlled, then go offline
    if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('[data-hydrated="1"]')).toBeVisible();
    await page.locator('[data-tab=settings]').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    await step(page, 'price');
    const d = await makePdf(page, 'q');
    expect((await pdfText(d)).text).toContain('Grand Total');
    await context.setOffline(false);
  });
});
