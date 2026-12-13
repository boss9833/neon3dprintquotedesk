import AxeBuilder from '@axe-core/playwright';
import { TEST_EMAIL, TEST_PASSWORD } from './auth-env';
import { expect, isWide, open, openAllSettings, test } from './fixtures';

test.describe('sign-in', () => {
  test.use({ signedIn: false });

  test('a visitor only ever sees the login page; no app file is served', async ({ page, request }) => {
    await page.goto('/quote/price');
    await expect(page).toHaveURL(/\/__auth\/login\?next=%2Fquote%2Fprice$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in to the quote desk');
    await expect(page.locator('#root')).toHaveCount(0);
    // the app's own files, the signature and the PDF fonts are refused without a session
    for (const p of [
      '/',
      '/index.html',
      '/sw.js',
      '/brand/sign.png',
      '/brand/logo_round.png',
      '/pdf-fonts/Inter-700Bold.ttf',
    ]) {
      const r = await request.get(p, { maxRedirects: 0 });
      expect([303, 401], p).toContain(r.status());
    }
    const html = await (await request.get('/__auth/login')).text();
    expect(html).not.toContain('IDFC');
    expect(html).not.toContain('27BZSPV5411Q1ZA');
  });

  test('wrong password is refused; the right one opens the page that was asked for', async ({ page }) => {
    await page.goto('/settings');
    await page.getByLabel('Email').fill(TEST_EMAIL);
    await page.getByLabel('Password').fill('not-the-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toContainText('That email and password do not match');
    await expect(page.getByLabel('Email')).toHaveValue(TEST_EMAIL);
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    // the email is not case sensitive
    await page.context().clearCookies();
    await page.goto('/');
    await page.getByLabel('Email').fill(TEST_EMAIL.toUpperCase());
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByLabel('Password').press('Enter');
    await expect(page.locator('[data-hydrated="1"]')).toBeVisible();
  });

  test('sign out locks the device again', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Email').fill(TEST_EMAIL);
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await open(page, '/settings');
    await openAllSettings(page);
    await page.getByTestId('sign-out').click();
    await expect(page).toHaveURL(/\/__auth\/login$/);
    await page.goto('/quote/price');
    await expect(page).toHaveURL(/\/__auth\/login/);
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  });

  test('a device whose session ended is sent to the login page by the app', async ({ page, context }) => {
    await page.goto('/');
    await page.getByLabel('Email').fill(TEST_EMAIL);
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.locator('[data-hydrated="1"]')).toBeVisible();
    await context.clearCookies();
    // coming back to the app checks the session with the server
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page).toHaveURL(/\/__auth\/login\?next=/);
  });

  test('the login page is accessible, fits a 320 px phone and has 44 px targets', async ({ page }) => {
    await page.goto('/__auth/login');
    const r = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
      .analyze();
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    if (!isWide(page)) {
      for (const el of await page.locator('input:visible, button').all()) {
        const b = (await el.boundingBox())!;
        expect(b.height).toBeGreaterThanOrEqual(44);
      }
    }
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width: 320, height: 700 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(
        0,
      );
    }
  });

  test('a login posted from another site is refused', async ({ request, baseURL }) => {
    const r = await request.post('/__auth/login', {
      form: { email: TEST_EMAIL, password: TEST_PASSWORD },
      headers: { origin: 'https://evil.example' },
      maxRedirects: 0,
    });
    expect(r.status()).toBe(403);
    const ok = await request.post('/__auth/login', {
      form: { email: TEST_EMAIL, password: TEST_PASSWORD, next: 'https://evil.example/x' },
      headers: { origin: new URL(baseURL!).origin },
      maxRedirects: 0,
    });
    expect(ok.status()).toBe(303);
    expect(ok.headers()['location']).toBe('/');
    expect(ok.headers()['set-cookie']).toMatch(/HttpOnly/);
  });
});
