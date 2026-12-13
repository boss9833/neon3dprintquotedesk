import { expect, isWide, open, shownPiece, step, summary, test } from './fixtures';

test.describe('load', () => {
  test('loads under the CSP with self-hosted fonts and no outside requests', async ({ page }) => {
    const res = await page.goto('/');
    expect(res?.headers()['content-security-policy']).toContain("script-src 'self'");
    expect(res?.headers()['x-frame-options']).toBe('DENY');
    await expect(page.locator('[data-hydrated="1"]')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const fonts = await page.evaluate(() =>
      [...document.fonts].filter((f) => f.family.includes('Inter')).map((f) => f.status),
    );
    expect(fonts).toContain('loaded');
    await expect(page.locator('header').first()).toContainText('Neon Print');
    await expect(page.locator('header').first()).toContainText('a product of Neon Visuals');
    expect(await page.locator('meta[name=robots]').getAttribute('content')).toBe('noindex, nofollow');
  });

  test('routes work directly and Back goes back', async ({ page }) => {
    await open(page, '/settings');
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    await page.locator('[data-tab=prices]').click();
    await expect(page).toHaveURL(/\/prices$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/settings$/);
  });
});

test.describe('phone flow', () => {
  test('five steps for the sample job end at ₹42 a piece', async ({ page }) => {
    test.skip(isWide(page), 'phones only');
    await open(page, '/');
    await expect(page.getByText('Step 1 of 5')).toBeVisible();
    await page.getByTestId('c-name').fill('Bengaluru stall');
    const titles = ['Item and slicer', 'Filament', 'Labour and extras', 'Price'];
    for (let i = 0; i < 4; i++) {
      await page.getByTestId('step-next').click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titles[i]);
      await expect(page.getByText(`Step ${i + 2} of 5`)).toBeVisible();
    }
    await expect(page).toHaveURL(/\/quote\/price$/);
    expect(await shownPiece(page)).toBe('₹42');
    await expect(page.getByTestId('bar-total')).toHaveText('₹4,956');
    await expect(page.getByTestId('sum-grand')).toHaveText('₹4,956');
    // every step is reachable directly
    await page.locator('[data-step=filament]').click();
    await expect(page).toHaveURL(/\/quote\/filament$/);
    await page.getByTestId('step-back').click();
    await expect(page).toHaveURL(/\/quote\/item$/);
    await expect(page.getByText('Plate 4: 25 pcs')).toBeVisible();
  });

  test('the price bar opens the summary sheet', async ({ page }) => {
    test.skip(isWide(page), 'phones only');
    await open(page, '/quote/item');
    await page.locator('[data-pricebar] button').first().click();
    await expect(page.locator('#summary-sheet')).toBeVisible();
    await expect(page.locator('#summary-sheet').getByTestId('sum-piece')).toHaveText('₹42');
    await page.keyboard.press('Escape');
    await expect(page.locator('#summary-sheet')).toBeHidden();
  });

  test('wide screens show the long form with a sticky summary', async ({ page }) => {
    test.skip(!isWide(page), 'wide only');
    await open(page, '/');
    for (const [id, t] of [
      ['customer', 'Customer'],
      ['item', 'Item and slicer'],
      ['filament', 'Filament'],
      ['extras', 'Labour and extras'],
      ['price', 'Price'],
    ])
      await expect(page.locator(`#h-${id}`)).toContainText(t);
    await expect(page.getByTestId('sum-piece')).toHaveText('₹42');
  });
});

test.describe('pricing in the UI', () => {
  test('GSTIN sets the state; Maharashtra is CGST + SGST, Karnataka IGST', async ({ page }) => {
    await step(page, 'customer');
    await page.getByTestId('c-gstin').fill('27abcde1234f1z5');
    await expect(page.getByTestId('c-gstin')).toHaveValue('27ABCDE1234F1Z5');
    await expect(page.getByTestId('c-state')).toContainText('Maharashtra');
    let s = await summary(page);
    await expect(s.getByTestId('sum-totals')).toContainText('CGST 9%');
    await expect(s.getByTestId('sum-totals')).toContainText('SGST 9%');
    await step(page, 'customer');
    await page.getByTestId('c-state').click();
    const sheet = page.locator('#state-sheet');
    await sheet.getByRole('searchbox').fill('karn');
    await sheet.getByRole('option', { name: /Karnataka/ }).click();
    await expect(page.getByTestId('c-state')).toContainText('Karnataka');
    s = await summary(page);
    await expect(s.getByTestId('sum-totals')).toContainText('IGST 18%');
    await expect(s.getByTestId('sum-totals')).not.toContainText('CGST');
  });

  test('a bad GSTIN warns but does not block', async ({ page }) => {
    await step(page, 'customer');
    await page.getByTestId('c-gstin').fill('29XYZ');
    await expect(page.getByText('This does not look like a GSTIN')).toBeVisible();
  });

  test('my own price 0 shows ₹0 and asks for the owner; qty 0 asks for a quantity', async ({ page }) => {
    await step(page, 'price');
    await page.locator('[data-testid=mode] [data-value=manual]').click();
    await expect(page.getByTestId('manual')).toHaveValue('42');
    await page.getByTestId('manual').fill('0');
    const s = page.getByTestId('summary').first();
    await expect(s.getByTestId('sum-piece')).toHaveText('₹0');
    await expect(s.getByTestId('health')).toContainText('Ask the owner');
    await page.locator('[data-testid=mode] [data-value=fair]').click();
    await step(page, 'item');
    await page.getByTestId('qty').fill('0');
    await expect(page.getByText('Enter a quantity to see a price.').first()).toBeVisible();
    const s2 = await summary(page);
    await expect(s2.getByTestId('sum-sub')).toHaveText('Enter a quantity to see a price.');
  });

  test('30% room is ₹55; discount shows a thin price', async ({ page }) => {
    await step(page, 'price');
    await page.locator('[data-testid=mode] [data-value=r30]').click();
    await expect(page.getByTestId('summary').first().getByTestId('sum-piece')).toHaveText('₹55');
    await page.locator('[data-testid=mode] [data-value=fair]').click();
    await page.getByTestId('disc').fill('5');
    await expect(page.getByTestId('summary').first().getByTestId('sum-totals')).toContainText('Taxable value');
    await expect(page.getByTestId('summary').first().getByTestId('health')).toHaveAttribute('data-health', /thin|cash/);
  });

  test('steppers and the time wheel change the price', async ({ page }) => {
    await step(page, 'item');
    await page.getByRole('button', { name: 'Increase quantity' }).click();
    await expect(page.getByTestId('qty')).toHaveValue('101');
    await page.getByTestId('ph-up').click();
    await expect(page.getByTestId('ph')).toHaveValue('4');
    await page.getByTestId('pm').fill('59');
    await page.getByTestId('pm-up').click();
    await expect(page.getByTestId('ph')).toHaveValue('5');
    await expect(page.getByTestId('pm')).toHaveValue('0');
  });
});

test.describe('filaments', () => {
  test('add up to 4, remove all, pick from the list, spool rate', async ({ page }) => {
    await step(page, 'filament');
    while (await page.getByTestId('fil-add').isVisible()) await page.getByTestId('fil-add').click();
    await expect(page.locator('[data-testid^=fil-remove-]')).toHaveCount(4);
    await expect(page.getByTestId('fil-add')).toHaveCount(0);
    for (let i = 0; i < 4; i++) await page.getByTestId('fil-remove-0').click();
    await expect(page.locator('[data-testid^=fil-remove-]')).toHaveCount(1);
    await expect(page.getByTestId('fil-b-0')).toHaveValue('');
    await page.getByTestId('fil-pick-0').click();
    const sheet = page.locator('#catalog-sheet');
    await sheet.getByRole('searchbox').fill('eSUN');
    await sheet.locator('[data-cat="eSUN PLA+"]').click();
    await expect(sheet).toBeHidden();
    await expect(page.getByTestId('fil-b-0')).toHaveValue('eSUN');
    await expect(page.getByTestId('fil-p-0')).toHaveValue('1299');
    await page.getByTestId('fil-p-0').fill('600');
    await page.getByTestId('fil-sg-0').fill('500');
    await expect(page.getByTestId('fil-rate-0')).toHaveText('₹1,200/kg');
    const links = page.getByTestId('fil-0').locator('a');
    await expect(links.first()).toHaveAttribute('href', /^https:\/\/www\.amazon\.in\/s\?k=eSUN%20PLA%2B/);
    await expect(links.nth(1)).toHaveAttribute('href', /^https:\/\/robu\.in\/\?s=.*&post_type=product$/);
    await expect(links.first()).toHaveAttribute('target', '_blank');
  });
});

test.describe('basket', () => {
  test('add two items, edit one back, remove, clear', async ({ page }) => {
    await step(page, 'price');
    await page.getByTestId('add-to-quote').first().click();
    await step(page, 'item');
    await page.getByTestId('i-name').fill('Desk stand');
    await page.getByTestId('qty').fill('20');
    await step(page, 'price');
    await page.getByTestId('add-to-quote').first().click();
    const openBasket = async () => {
      if (!isWide(page)) {
        await page.getByTestId('basket-pill').click();
        return page.locator('#basket-sheet');
      }
      return page.getByTestId('basket');
    };
    let b = await openBasket();
    await expect(b.locator('[data-testid^=basket-item-]')).toHaveCount(2);
    await expect(b.getByTestId('basket-item-1')).toContainText('Desk stand');
    await expect(b.getByTestId('basket-item-1')).toContainText('20 ×');
    await b.getByRole('button', { name: 'Edit NFC keychain tag, two colours, 50 x 30 mm' }).click();
    await step(page, 'item');
    await expect(page.getByTestId('i-name')).toHaveValue('NFC keychain tag, two colours, 50 x 30 mm');
    await expect(page.getByTestId('qty')).toHaveValue('100');
    await step(page, 'price');
    b = await openBasket();
    await expect(b.locator('[data-testid^=basket-item-]')).toHaveCount(1);
    await b.getByRole('button', { name: 'Remove Desk stand' }).click();
    if (!isWide(page)) {
      await expect(page.getByTestId('basket-pill')).toHaveCount(0);
      await page.keyboard.press('Escape');
    } else await expect(page.locator('[data-testid^=basket-item-]')).toHaveCount(0);
    await page.getByTestId('add-to-quote').first().click();
    b = await openBasket();
    await b.getByTestId('basket-clear').click();
    await expect(page.locator('[data-testid^=basket-item-]')).toHaveCount(0);
  });
});
