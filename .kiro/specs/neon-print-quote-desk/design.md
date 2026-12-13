# Design: Neon Print quote desk v3

## Stack
Vite 5, React 18, TypeScript strict, plain CSS (one `tokens.css`, `base.css`, `app.css` and a CSS module per component), React context + `useReducer`, idb-keyval, jsPDF 2.5.1 and qrcode-generator 1.4.4 (lazy), vite-plugin-pwa (generateSW, autoUpdate), workbox-window, Vitest, Playwright, ESLint + Prettier. Node 20, exact versions, Vercel.

## Layers

```
src/engine   pure TypeScript, no DOM: the business rules
src/pdf      jsPDF drawing; imported only through dynamic import('../pdf')
src/state    store (context + reducer), persistence (IDB → localStorage → memory), migration, router
src/ui       hand-built components: Sheet, Help, Field, Stepper, Segmented, TimeField, PlateDrawing, Shell, Toast, Button, Icon
src/screens  Quote (steps, summary, pickers), PriceList, Saved, Settings, PdfFlow, shared actions
```

### Engine (`src/engine`)
- `num.ts` – `num`, `pos`, `clone`, `inr` (₹1,234), `inr2` (₹ 1,234.00).
- `pricing.ts` – `compute(job, rates, qOver?)` (v2.1's `compute`, rates passed in), `roundUp`, `machinePerHour`, `HEALTH`, `ownerFacts`, `fixJob`, `snapshot`, `parseTiers`, `tierList`, `ladder`.
- `gst.ts` – `STATES`, `taxSplit`, `totals`, `sellerState`, GSTIN check, `uqcFor`.
- `words.ts` – `words`, `amountWords` (lakh/crore).
- `numbering.ts` – local-date `today`, `addDays`, `fy`, `getCtr`, `setCtr`, `nextNo`, `bumpIfAuto`, `fileName`.
- `catalog.ts` – default filament list, `rate`, `groupCatalog` (search), `priceLinks`, `editCatalog` (marks only the edited row "your price").
- `settings.ts` – `mergeCfg` (defaults ← stored, deep-merge watts/biz/num), `exportSettings` (no pin, no oh), `importSettings` (np3 or np2; keeps local pin, oh and counters), `restoreDefaults` (keeps counters, pin, oh).
- `help.ts` – every help text, verbatim from the brief; `whatsapp.ts`; `fontcheck.ts`.

### State
`StoreProvider` holds `{hydrated, cfg, job, basket, saved, owner}`. On mount `loadAll()` reads np3 keys, else imports np2/v1, then dispatches `hydrate`. Each slice is written to storage in its own effect after hydration. The owner flag lives in sessionStorage. Nothing renders the form before hydration, so stored work is never overwritten by defaults.

`persistence.ts` probes IndexedDB (with timeouts), then localStorage, then memory, and swallows every error; a failed write switches to memory for the session.

### Routing
History API (`pushState`/`popstate`) with `/`, `/quote/:step` (customer, item, filament, extras, price), `/prices`, `/saved`, `/settings`. Vercel rewrites every path to `/index.html`; the service worker's navigate fallback does the same offline.

### UI shell
- Top bar 56 px + 3 px gold rule, round mark (`/brand/mark.svg` from the official paths), "Neon Print" / "a product of Neon Visuals".
- Tab bar fixed at the bottom (60 px + safe area); left rail at ≥ 1024 px.
- Price bar (64 px) above the tab bar on the Quote tab below 960 px: piece price in gold, grand total, basket pill. Tap or swipe up opens the Summary sheet.
- Toasts in a manual popover (top layer) so they show above open sheets; positioned with `--chrome-b` above the bars.

### Sheets and help
`Sheet` uses `<dialog>.showModal()` (page behind inert, focus contained), closes on `cancel` (Escape), backdrop click, swipe down on the grab area (> 70 px), and restores focus to the opener. Bottom sheet on phones, centred panel ≥ 768 px; slide-up 220 ms ease-out, disabled by reduced motion.
`HelpProvider` renders one help surface: a sheet on phones or when another sheet is open, a popover anchored to the "?" on wider screens. The "?" is a 24 px gold-outline SVG inside a 44 px button.

### Quote flow
Phones: one step per route with a 5-segment progress nav ("Step n of 5"), Next/Back at the end of the step, price bar below. ≥ 960 px: all five sections in one column, Summary + basket sticky on the right. The price step uses a stacked choice list for the five price modes, each showing its rupee price.

### PDF flow
`PdfProvider` exposes `open({intent, record?})`. The sheet suggests `nextNo`, tracks whether the number is still auto, shows warnings, and on Make: `await import('../pdf')`, fetch fonts/images from `/pdf-fonts` and `/brand` (precached), build a Blob, then bump the counter (auto only) and upsert the saved record. Delivery: Share intent → Web Share with the file; phones with file sharing → "PDF ready" with Share and Download; otherwise download via a blob link.

`src/pdf/quote.ts` is a line-by-line port of v2.1's `makePDF`; `priceList.ts` of `makeList`. Verified by rendering the same sample tax invoice from v2.1 and v3 with PyMuPDF: 0 pixels differ.

### Hidden margin
`oh` is used only in `compute` and in the Owner view field. Help texts and labels never mention it; the export removes it; the e2e tests check the team view and help texts never contain it.

### Build and deploy
- Only the Quote screen is in the main chunk; Price list, Saved, Settings and the PDF sheet are lazy chunks prefetched when idle. Settings sections mount their fields on first open.
- A small Vite plugin inlines the 8 KB stylesheet into `index.html` (no render-blocking CSS request).
- jsPDF's optional `html2canvas`, `dompurify` and `canvg` imports are aliased to a stub (never used).
- `vercel.json`: framework vite, build `npm run build`, output `dist`, headers, caching, rewrite.
- `tests/serve-with-vercel-headers.mjs` serves `dist` with the same headers, rewrite and brotli/gzip, for Playwright and Lighthouse CI.

## Testing
- Vitest: engine golden values, edge cases, 500-job fuzz, parser, settings import/export, WhatsApp text, and PDFs built in Node and read back with pdf-parse.
- Playwright (Chromium with iPhone 13, Pixel 7, iPhone SE and Desktop 1440 device settings): every scenario in the brief, plus axe on each tab, tap-target sizes, overflow at 7 widths × 2 themes, offline via the service worker, blocked storage, migration, Web Share. A shared fixture fails any test with an outside request, console error, page error or dialog. Clock fixed at 12 Dec 2026 10:00 IST.
- Lighthouse CI: mobile, simulated throttling, 5 URLs × 3 runs, thresholds 0.95 / 1 / 1.
