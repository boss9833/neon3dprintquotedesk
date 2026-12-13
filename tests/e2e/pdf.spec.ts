import { expect, isWide, makePdf, open, pdfText, step, test } from './fixtures';

const longItems = Array.from({ length: 22 }, (_, i) => ({
  name: `Corporate gift item ${i + 1} with engraved logo and matte finish, boxed ` + 'X'.repeat(70),
  notes: 'Gift box, engraved',
  spec: '0.4 mm nozzle, 0.20 mm layer',
  hsn: '3926',
  uqc: 'NOS',
  mats: 'Bambu Lab PLA Basic',
  qty: 10,
  rate: 42,
  disc: 0,
  taxable: 420,
  hrs: 1.5,
  plates: 1,
  lines: [['Filament', 100]],
}));

test.describe('PDF documents', () => {
  test('quotation with breakdown', async ({ page }) => {
    await open(page, '/quote/price');
    const d = await makePdf(page, 'q', { toggles: { bd: true } });
    expect(d.suggestedFilename()).toBe('NV-Q-26-27-0001 Sample customer.pdf');
    const { text, flat } = await pdfText(d);
    expect(text).toContain('NV/Q/26-27/0001');
    expect(text).toContain('27BZSPV5411Q1ZA');
    expect(text).toContain('Grand Total');
    expect(flat).toContain('QUOTATION');
    expect(text).toContain('Handling and overheads');
    expect(text).toContain('₹ 4,956.00');
  });

  test('tax invoice NV/26-27/0014 with IGST, reverse charge, bank and words', async ({ page }) => {
    await open(page, '/quote/price');
    const d = await makePdf(page, 'inv', { date: '2026-12-12' });
    expect(d.suggestedFilename()).not.toContain('/');
    const { text } = await pdfText(d);
    expect(text).toContain('NV/26-27/0014');
    expect(text).toContain('IGST');
    expect(text).toContain('reverse charge');
    expect(text).toContain('IDFC FIRST');
    expect(text).toContain('Rupees');
    expect(text).toContain('Scan to pay');
    // the counter moved on: the next suggestion is 0015
    await page.getByTestId('make-pdf').first().click();
    await page.locator('#pdf-sheet [data-testid=doc-type] [data-value=inv]').click();
    await expect(page.getByTestId('pdf-no')).toHaveValue('NV/26-27/0015');
  });

  test('proforma with every toggle off is one page without bank details', async ({ page }) => {
    await open(page, '/quote/price');
    const off = Object.fromEntries(
      ['bd', 'spec', 'hsn', 'words', 'bank', 'qr', 'sign', 'terms', 'disc', 'msme'].map((k) => [k, false]),
    );
    const d = await makePdf(page, 'pi', { toggles: off });
    const { text, pages } = await pdfText(d);
    expect(pages).toBe(1);
    expect(text).not.toContain('IDFC FIRST');
    expect(text).toContain('NV/PI/26-27/0001');
  });

  test.describe('22 long items', () => {
    test.use({ seed: { np2_basket: { items: longItems } } });
    test('flow over 3 or more pages and every item is present', async ({ page }) => {
      await open(page, '/quote/price');
      const d = await makePdf(page, 'q', { toggles: { bd: true } });
      const { flat, pages } = await pdfText(d);
      expect(pages).toBeGreaterThanOrEqual(3);
      for (let i = 1; i <= 22; i++) expect(flat).toContain(`Corporategiftitem${i}with`);
    });
  });

  test('10% discount shows a discount line and the right taxable value', async ({ page }) => {
    await step(page, 'price');
    await page.getByTestId('disc').fill('10');
    const d = await makePdf(page, 'q');
    const { text } = await pdfText(d);
    expect(text).toContain('Less: discount');
    expect(text).toContain('₹ 3,780.00');
  });

  test('a ₹0 item has no scan-to-pay code', async ({ page }) => {
    await step(page, 'price');
    await page.locator('[data-testid=mode] [data-value=manual]').click();
    await page.getByTestId('manual').fill('0');
    const d = await makePdf(page, 'inv');
    const { text } = await pdfText(d);
    expect(text).not.toContain('Scan to pay');
  });

  test('the quotation counter moves only after a PDF is made', async ({ page }) => {
    await step(page, 'price');
    await page.getByTestId('make-pdf').first().click();
    await expect(page.getByTestId('pdf-no')).toHaveValue('NV/Q/26-27/0001');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByTestId('make-pdf').first().click();
    await expect(page.getByTestId('pdf-no')).toHaveValue('NV/Q/26-27/0001');
    await page.keyboard.press('Escape');
    await makePdf(page, 'q');
    await page.getByTestId('make-pdf').first().click();
    await expect(page.getByTestId('pdf-no')).toHaveValue('NV/Q/26-27/0002');
    // a typed number does not move the counter
    await page.getByTestId('pdf-no').fill('Q-SPECIAL-1');
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByTestId('pdf-make').click()]);
    expect(d.suggestedFilename()).toBe('Q-SPECIAL-1 Sample customer.pdf');
    await page.getByTestId('make-pdf').first().click();
    await expect(page.getByTestId('pdf-no')).toHaveValue('NV/Q/26-27/0002');
    await page.keyboard.press('Escape');
    // made documents are saved by themselves
    await page.locator('[data-tab=saved]').click();
    await expect(page.getByTestId('saved-item')).toHaveCount(2);
  });

  test('price list PDF', async ({ page }) => {
    await open(page, '/prices');
    await page.getByTestId('tiers').fill('1, 7, abc, 0, -4, 1000000, 60');
    await expect(page.getByTestId('ladder-row')).toHaveCount(5);
    await expect(page.locator('[data-testid=ladder-row][aria-current=true]')).toContainText('100');
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByTestId('list-pdf').click()]);
    const { flat, text } = await pdfText(d);
    expect(flat).toContain('PRICELIST');
    expect(text).toContain('60 pcs');
    expect(text).toContain('With 18% GST');
  });
});

test.describe('PDF warnings', () => {
  test('Kannada text warns about the font; HTML in names stays text', async ({ page }) => {
    await open(page, '/');
    await page.getByTestId('c-name').fill('ಕನ್ನಡ ಗ್ರಾಹಕ');
    await page.getByTestId('c-company').fill('<img src=x onerror=alert(1)>');
    await step(page, 'price');
    await page.getByTestId('make-pdf').first().click();
    const w = page.getByTestId('pdf-warnings');
    await expect(w).toContainText('Write names and addresses in English letters, or they will print blank.');
    await expect(page.locator('#pdf-sheet')).toContainText('<img src=x onerror=alert(1)>');
    expect(await page.locator('img[src=x]').count()).toBe(0);
    await page.locator('#pdf-sheet [data-testid=doc-type] [data-value=inv]').click();
    await expect(w).toContainText('Tax invoice numbers must run in order');
  });

  test('items in the basket but not the form item warns', async ({ page }) => {
    await step(page, 'price');
    await page.getByTestId('add-to-quote').first().click();
    await step(page, 'item');
    await page.getByTestId('qty').fill('7');
    await step(page, 'price');
    await page.getByTestId('make-pdf').first().click();
    await expect(page.getByTestId('pdf-warnings')).toContainText('The item now in the form is not on this quote.');
  });
});

test.describe('sharing', () => {
  test.use({ allowShare: true });
  test('on phones the PDF is offered to the share sheet', async ({ page }) => {
    test.skip(isWide(page), 'phones only');
    await page.addInitScript(() => {
      const w = window as unknown as { __shared: { name: string; type: string }[] };
      w.__shared = [];
      Object.defineProperty(Navigator.prototype, 'canShare', { value: () => true, configurable: true });
      Object.defineProperty(Navigator.prototype, 'share', {
        value: async (d: { files: File[] }) => {
          w.__shared.push(...d.files.map((f) => ({ name: f.name, type: f.type })));
        },
        configurable: true,
      });
    });
    await open(page, '/quote/price');
    await page.getByTestId('make-pdf').first().click();
    await page.getByTestId('pdf-make').click();
    await expect(page.locator('#pdf-sheet')).toContainText('PDF ready');
    await page.getByRole('button', { name: 'Share PDF' }).click();
    await expect(page.locator('#pdf-sheet')).toBeHidden();
    const shared = await page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared);
    expect(shared).toEqual([{ name: 'NV-Q-26-27-0001 Sample customer.pdf', type: 'application/pdf' }]);
  });
});
