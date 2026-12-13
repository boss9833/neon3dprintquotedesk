# Neon Print quote desk

Quotation, proforma and tax-invoice desk for Neon Print, a product of Neon Visuals. Staff enter the numbers Bambu Studio shows after slicing (print time, grams, pieces per plate), and the page works out a fair price per piece, a bulk price list, discounts and GST, then downloads PDFs in the Neon Visuals invoice layout.

It is one static page with no server, database or build step on Vercel. Everything a person types stays in their own browser.

## Deploy on Vercel

1. On vercel.com: **Add New → Project → Import** this repository.
2. Leave every setting as it is (Framework preset: Other, no build command, output directory: the repo root). Press **Deploy**.
3. Optional: **Settings → Domains → add `print.neonvisuals.in`**, then add the CNAME record Vercel shows at your domain registrar.

Every push to `main` redeploys by itself. `vercel.json` sets the security headers (no framing, no search indexing, a strict content security policy) and long caching for the fonts and libraries.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The site. Built from `src/template.html`; don't edit it by hand. |
| `src/template.html` | The source: page, styles, pricing model, PDF layout. |
| `src/assets/` | Logo, signature and the Inter font files that get embedded in PDFs. |
| `build.py` | Puts the assets into `src/template.html` and writes `index.html`. |
| `vendor/`, `fonts/` | jsPDF, the QR code library and the Inter web font, served from the site itself so it never depends on a CDN. |
| `tests/test_site.py` | 81 automated checks: pricing maths, 500 random jobs, every button, every PDF type, phone and desktop layouts, blocked browser storage. |
| `.github/workflows/test.yml` | Runs the build check and all tests on GitHub for every push. |

## Changing things

**Rates, filament prices, company details, terms, invoice numbers**: change them on the site under *Rates and company*. They save in that browser. Press *Copy settings* and send the text to the team; they paste it and press *Load pasted settings*.

**Starting values for everyone** (used by a new browser): edit the `DEF` and `DEF_CAT` objects near the top of the script in `src/template.html`, then:

```
python3 build.py
python3 tests/test_site.py
git commit -am "Update starting rates" && git push
```

**Margin**: the handling-and-overheads percentage is `oh:10` in `DEF`. The owner can also change it in *Owner view* (PIN in `DEF.pin`, starting value 2026; change it).

## Running the tests on your computer

```
pip install playwright
python -m playwright install chromium
# pdftotext and pdfinfo come from poppler: brew install poppler, or apt install poppler-utils
python3 tests/test_site.py
```

The run ends with `81 passed, 0 failed` and prints a folder holding every PDF it made.

## Keep this repository private

The page source holds the bank details, the UPI ID, the signature image, the owner PIN and the margin percentage. Anyone who can open the deployed site can read them in the page source too, so share the link only with the team.

## Good to know

- Tax invoice numbers must run in order with no gaps or repeats. Numbers are counted per browser, so make tax invoices from one computer only.
- Invoice numbering starts again at 1 every April (financial year in the number, e.g. NV/27-28/0001).
- PDFs print English letters, ₹ and common punctuation. Names in Kannada or Hindi script print blank; the PDF window warns when it sees them.
- The GSTIN in the starting settings is registered in Maharashtra (27), so Karnataka customers are billed IGST. Enter a Karnataka GSTIN under *Rates and company* if you get one, and the bills switch to CGST + SGST for Karnataka customers.
