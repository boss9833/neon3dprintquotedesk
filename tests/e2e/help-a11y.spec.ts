import AxeBuilder from '@axe-core/playwright';
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, isWide, open, openAllSettings, test } from './fixtures';

async function checkHelpOn(page: Page, seen: Set<string>, closeWith: 'escape' | 'outside' | 'swipe') {
  const buttons = page.locator('[data-help]:visible');
  const n = await buttons.count();
  for (let i = 0; i < n; i++) {
    const b = buttons.nth(i);
    const key = (await b.getAttribute('data-help'))!;
    if (seen.has(key)) continue;
    await b.scrollIntoViewIfNeeded();
    await b.click();
    const surface = page.locator('#help-sheet, #help-pop');
    await expect(surface).toBeVisible();
    const txt = (await surface.locator('[data-help-text]').textContent()) ?? '';
    expect(txt.trim().length, `help ${key}`).toBeGreaterThanOrEqual(20);
    expect(txt, `help ${key} never shows the overheads %`).not.toMatch(/overheads.*\d+\s*%|\b10%/);
    const mode = seen.size % 3 === 0 ? closeWith : 'escape';
    if (mode === 'escape') await page.keyboard.press('Escape');
    else if (mode === 'outside') {
      if (await page.locator('#help-sheet').count()) await page.mouse.click(8, 40);
      else await page.mouse.click(5, (page.viewportSize()?.height ?? 800) - 5);
    } else {
      const grab = page.locator('#help-sheet [data-sheet-grab]');
      if (await grab.count()) {
        const box = (await grab.boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + 10);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width / 2, box.y + 60, { steps: 4 });
        await page.mouse.move(box.x + box.width / 2, box.y + 160, { steps: 4 });
        await page.mouse.up();
      } else await page.keyboard.press('Escape');
    }
    await expect(surface).toHaveCount(0);
    seen.add(key);
  }
}

test.describe('help', () => {
  test('every ? opens a real explanation and closes with Escape, a tap outside or a swipe', async ({ page }) => {
    test.slow(); // opens every one of the ~90 help texts
    const seen = new Set<string>();
    const routes = isWide(page) ? ['/'] : ['/', '/quote/item', '/quote/filament', '/quote/extras', '/quote/price'];
    for (const [i, r] of routes.entries()) {
      await open(page, r);
      await checkHelpOn(page, seen, (['outside', 'swipe', 'escape'] as const)[i % 3]);
    }
    await open(page, '/settings');
    await openAllSettings(page);
    await checkHelpOn(page, seen, 'outside');
    // the PDF sheet's reverse-charge help opens above the sheet
    await open(page, isWide(page) ? '/' : '/quote/price');
    await page.getByTestId('make-pdf').first().click();
    await page.locator('#pdf-sheet [data-testid=doc-type] [data-value=inv]').click();
    await page.locator('#pdf-sheet [data-help=rcm]').click();
    await expect(page.locator('#help-sheet [data-help-text=rcm]')).toContainText('Reverse charge');
    await page.keyboard.press('Escape');
    await expect(page.locator('#help-sheet')).toHaveCount(0);
    await expect(page.locator('#pdf-sheet')).toBeVisible();
    expect(seen.size).toBeGreaterThanOrEqual(40);
  });
});

test.describe('help coverage', () => {
  test('every labelled input, select and choice has a ? beside it', async ({ page }) => {
    const missingHelp = () =>
      page.evaluate(() => {
        const out: string[] = [];
        for (const l of document.querySelectorAll('label[for]'))
          if (!l.parentElement?.querySelector('[data-help]')) out.push(l.textContent?.trim() ?? '?');
        for (const g of document.querySelectorAll('[role=radiogroup]')) {
          const lab = document.getElementById(g.getAttribute('aria-labelledby') ?? '');
          if (!lab?.parentElement?.querySelector('[data-help]')) out.push(lab?.textContent?.trim() ?? 'radiogroup');
        }
        return out;
      });
    const routes = isWide(page)
      ? ['/', '/prices', '/settings']
      : ['/', '/quote/item', '/quote/filament', '/quote/extras', '/quote/price', '/prices', '/settings'];
    for (const r of routes) {
      await open(page, r);
      if (r === '/settings') await openAllSettings(page);
      expect(await missingHelp(), r).toEqual([]);
    }
    await open(page, isWide(page) ? '/' : '/quote/price');
    await page.getByTestId('make-pdf').first().click();
    for (const d of ['q', 'inv']) {
      await page.locator(`#pdf-sheet [data-testid=doc-type] [data-value=${d}]`).click();
      expect(await missingHelp(), `pdf sheet ${d}`).toEqual([]);
    }
  });
});

test.describe('sheets and focus', () => {
  test('Escape closes a sheet and focus returns to the opener', async ({ page }) => {
    await open(page, '/');
    const opener = page.getByTestId('c-state');
    await opener.click();
    await expect(page.locator('#state-sheet')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#state-sheet')).toHaveCount(0);
    await expect(opener).toBeFocused();
    await open(page, isWide(page) ? '/' : '/quote/price');
    const pdf = page.getByTestId('make-pdf').first();
    await pdf.click();
    await expect(page.locator('#pdf-sheet')).toBeVisible();
    // focus is trapped inside: tabbing never reaches the page behind
    for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('#pdf-sheet'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator('#pdf-sheet')).toHaveCount(0);
    await expect(pdf).toBeFocused();
  });
});

const TABS = [
  { path: '/', name: 'quote' },
  { path: '/quote/price', name: 'quote-price' },
  { path: '/prices', name: 'price-list' },
  { path: '/saved', name: 'saved' },
  { path: '/settings', name: 'settings' },
];

test.describe('accessibility', () => {
  test('no serious or critical axe violations on any tab, and screenshots', async ({ page }, info) => {
    test.slow(); // axe on six screens
    const shots = ['iphone-13', 'desktop'].includes(info.project.name);
    if (shots) mkdirSync('test-results/screens', { recursive: true });
    for (const t of TABS) {
      await open(page, t.path);
      if (t.name === 'settings') await openAllSettings(page);
      const r = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
        .analyze();
      const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(
        bad.map(
          (v) =>
            `${v.id}: ${v.nodes
              .map((n) => n.target.join(' '))
              .slice(0, 3)
              .join(', ')}`,
        ),
        t.path,
      ).toEqual([]);
      if (shots)
        await page.screenshot({ path: `test-results/screens/${info.project.name}-${t.name}.png`, fullPage: true });
    }
    // a sheet too
    await open(page, isWide(page) ? '/' : '/quote/price');
    await page.getByTestId('make-pdf').first().click();
    const r = await new AxeBuilder({ page }).include('#pdf-sheet').analyze();
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    if (shots) await page.screenshot({ path: `test-results/screens/${info.project.name}-pdf-sheet.png` });
  });
});

test.describe('layout', () => {
  test('no horizontal scroll at any width, light or dark', async ({ page }) => {
    test.slow(); // 7 widths x 2 themes x 8 screens
    test.skip(!isWide(page), 'runs once, on the desktop project, resizing through every width');
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const w of [320, 360, 390, 430, 768, 1024, 1440]) {
        await page.setViewportSize({ width: w, height: 844 });
        for (const t of TABS) {
          await open(page, t.path);
          if (t.name === 'settings') await openAllSettings(page);
          const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(over, `${t.path} at ${w}px ${scheme}`).toBeLessThanOrEqual(0);
        }
        for (const p of ['/quote/item', '/quote/filament', '/quote/extras']) {
          await open(page, p);
          const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(over, `${p} at ${w}px ${scheme}`).toBeLessThanOrEqual(0);
        }
      }
    }
  });

  test('every tap target is at least 44 × 44 on phones', async ({ page }) => {
    test.skip(isWide(page), 'phones only');
    const paths = [
      '/',
      '/quote/item',
      '/quote/filament',
      '/quote/extras',
      '/quote/price',
      '/prices',
      '/saved',
      '/settings',
    ];
    for (const p of paths) {
      await open(page, p);
      if (p === '/settings') await openAllSettings(page);
      const small = await page.evaluate(() => {
        const out: string[] = [];
        const els = document.querySelectorAll<HTMLElement>(
          'button, input, select, textarea, a[href], [role=radio], summary',
        );
        for (const el of els) {
          if (el.closest('.visually-hidden') || el.classList.contains('skip')) continue;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') continue;
          if (r.width < 44 - 0.5 || r.height < 44 - 0.5)
            out.push(
              `${el.tagName.toLowerCase()}[${el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 30) || el.getAttribute('type')}] ${Math.round(r.width)}×${Math.round(r.height)}`,
            );
        }
        return out;
      });
      expect(small, p).toEqual([]);
    }
  });
});
