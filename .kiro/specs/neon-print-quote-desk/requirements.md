# Requirements: Neon Print quote desk v3

Neon Print is the 3D printing product line of Neon Visuals ("Neon Print, a product of Neon Visuals"). The business prints on one Bambu Lab H2D in Bengaluru and sells through vendors, at stalls and to corporate gifting clients. This app is the quote and billing desk, used mostly on phones held in one hand. v2.1 (now in `legacy/`) is the source of truth for business logic, numbers, help texts and the PDF layout.

## R1 Pricing engine
- R1.1 WHEN a job is entered THE SYSTEM SHALL price it with v2.1's model (filament, electricity, machine time, reprint allowance, labour, design, add-ons, packaging and delivery, handling and overheads, rounding) and return the same numbers as v2.1.
- R1.2 Every input may be blank, junk or negative. THE SYSTEM SHALL parse with `num`/`pos`, so negatives never lower a price, and SHALL never return NaN, Infinity or a negative money value.
- R1.3 Golden values with default rates: sample job ₹42 a piece, 4 plates, 13.333 h; with 30% room ₹55; `nextNo('inv','2026-12-12')` = NV/26-27/0014; `nextNo('inv','2027-04-02')` = NV/27-28/0001; `taxSplit(1000,'27')` = CGST 90 + SGST 90; `taxSplit(1000,'29')` = IGST 180; words in the Indian system.
- R1.4 Price modes: fair, 10/20/30% room, my own price (0 allowed). Discounts in % or ₹, capped at the order value, taken before GST.
- R1.5 Health: good / thin / cash / loss with the four fixed messages. Quantity 0 shows "Enter a quantity to see a price."

## R2 GST and documents
- R2.1 Seller state = first two digits of the company GSTIN (27). Same state → CGST + SGST, else IGST. Customer GSTIN sets the customer state and is format-checked (warn only). Default customer state 29.
- R2.2 Quote totals: gross, discount, taxable, tax, exact, grand = round(exact), round off shown when ≥ ₹0.005.
- R2.3 Numbers per document type per financial year (Apr–Mar), restarting at 1 each April. Defaults: NV/Q/, NV/PI/, NV/; tax invoice starts at 14 for FY 26-27. A counter moves only after a PDF with the auto-suggested number is created.
- R2.4 Local dates only (never `toISOString`).

## R3 PDFs
- R3.1 Quotation, proforma invoice and tax invoice in v2.1's layout (A4, ivory page, navy frame, header, title band, seller/buyer blocks, items table with multi-page header repeat, HSN summary, totals, amount in words, reverse charge, payment row with UPI QR, certified line, terms, optional cost breakdown, footer).
- R3.2 Options sheet: number, date, valid until / due date, copy label, reverse charge (invoices), ten toggles with per-type defaults, non-blocking warnings (tax-invoice numbering, empty name, GSTIN format, item not in quote, characters outside the PDF font).
- R3.3 Inter TTFs embedded so ₹ prints. No QR when the grand total is ₹0. File name `<no with / → -> <customer>.pdf`.
- R3.4 Price list PDF. WhatsApp text in the fixed format.
- R3.5 jsPDF and qrcode-generator load with dynamic `import()` only when a PDF is made.
- R3.6 Phones share the file when the browser can share files, else download; desktops download. Never `alert()`.

## R4 Mobile-first UI
- R4.1 Designed for 390 × 844 first, then 360 and 320, then tablet and desktop. No horizontal scroll from 320 to 1440 px in light and dark.
- R4.2 Shell: navy top bar with gold rule; bottom tab bar (Quote, Price list, Saved, Settings) that becomes a left rail at ≥ 1024 px; sticky price bar on the Quote tab that opens the Summary sheet by tap or swipe up; basket pill.
- R4.3 Routes `/`, `/quote/:step`, `/prices`, `/saved`, `/settings`; Back works; tabs can be bookmarked.
- R4.4 Quote: five steps on phones (Customer, Item and slicer, Filament, Labour and extras, Price) with progress, direct step access and Next/Back; one long form with a sticky summary at ≥ 960 px.
- R4.5 A "?" beside every input and breakdown line opens the v2.1/brief help text: bottom sheet on phones, popover on desktop; closes with Escape, tap outside or swipe down.
- R4.6 Touch targets ≥ 44 × 44; inputs ≥ 16 px; safe-area insets; 3 px gold focus ring; sheets trap and restore focus; reduced motion respected; WCAG AA contrast in both themes; tabular numbers for money.
- R4.7 Brand tokens (navy, gold, ivory, cream, maroon, status colours, dark theme), Inter, scale 13/15/17/20/24/32/44, 4-pt grid, radii 10/14/999. No gradients blobs, glassmorphism, emoji, purple or all-caps labels in the UI.

## R5 Hidden margin and owner view
- R5.1 Fair price = full cost × (1 + oh/100), oh = 10 by default. The team never sees the percentage anywhere: UI, PDFs, WhatsApp text, settings export or help texts. They see only a rupee line "Handling and overheads".
- R5.2 Owner view: PIN (default 2026, Enter works) turns it on for the browser session; shows an editable overheads % and New PIN in Settings, and a meter, cost floors, safe discount limits and margin in the Summary. Wrong PIN changes nothing. Copy settings excludes pin and oh; load keeps them.

## R6 Data
- R6.1 No backend. IndexedDB via idb-keyval (keys np3_cfg, np3_job, np3_basket, np3_saved), localStorage fallback, then memory. Never crash when storage throws.
- R6.2 First run imports v2.1 `np2_*` and v1 `np_saved`; old keys are never deleted. Corrupt data falls back to defaults.
- R6.3 Every change persists; a reload loses nothing.

## R7 Security, performance, offline
- R7.1 No HTML from data; user text renders as text.
- R7.2 `vercel.json` with the CSP and security headers, immutable caching for /assets and /fonts, no-cache for / and /sw.js, SPA rewrite. robots.txt and meta robots block indexing.
- R7.3 Initial JS ≤ 120 KB gzip; Lighthouse mobile Performance ≥ 95, Accessibility 100, Best Practices 100.
- R7.4 PWA (vite-plugin-pwa, generateSW, autoUpdate) works offline after the first visit, shows "Update available, tap to reload", installable on Android and iOS. Nothing loads from another origin.

## R9 Sign-in
- R9.1 Only someone with the team email and password can open the deployed desk. The check runs on the server before any file is served; credentials live in environment variables, the password only as a salted hash; missing configuration fails closed.
- R9.2 A signed-in device stays signed in for 90 days, keeps working offline, and is sent to the login page when it is online without a valid session. Settings → Sign out locks the device again; saved quotes stay.

## R8 Quality
- R8.1 Vitest for engine and PDF helpers, including a 500-job fuzz. Playwright on iPhone 13, Pixel 7, iPhone SE and Desktop 1440 against the production build served with the vercel.json headers, failing on any outside request, console error or page error.
- R8.2 CI on push and PR: check, build, e2e, Lighthouse CI with thresholds; reports uploaded.
