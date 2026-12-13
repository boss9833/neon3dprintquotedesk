# Decisions

Judgement calls made while building v3, where the brief left room. Each one favours a staff member using a phone one-handed at a stall.

## Layout and flow
- **Information is split, never one long page on phones.** The owner asked not to put all the information on one page. The quote is five short steps, each with its own address; the other jobs are separate tabs; Settings is nine collapsible sections, only the first open on phones (all open at ≥ 1024 px). The one long form appears only on screens ≥ 960 px, as the brief asks.
- **Price modes are a stacked list on the Price step**, not a five-way segmented bar: five labels like "With 30% room" do not fit side by side at 320 px with 44 px targets. Each row shows its rupee price, so staff can compare without switching.
- **Next/Back sit at the end of the step**, directly above the price bar, rather than as a second fixed bar. Three stacked fixed bars (Next/Back, price, tabs) would leave too little of an 844 px screen for the form.
- **The left rail starts at 1024 px; the two-column quote at 960 px.** Between 960 and 1023 px the tab bar stays at the bottom and the price bar is hidden (the summary is already on screen).
- **Quick actions "Start a blank job" and "Load the sample"** sit at the top of the Customer step, where a new quote begins.
- **Opening a saved quote goes to the Price step**, because the usual reason is to change the price or make the PDF again.
- **Editing a basket item keeps the current customer**, so editing does not undo a customer typed after the item was added.
- **Health chip at qty 0** shows "Enter a quantity to see a price." instead of a health message, since there is no price to judge.

## Components
- **Sheets use the native `<dialog>` with `showModal()`.** It makes the page behind inert and keeps focus inside without a hand-written trap, and Escape arrives as a `cancel` event. Focus returns to the opener on close.
- **Help opens as a sheet on phones and as a popover at ≥ 768 px**, except when another sheet is open; then it opens as a sheet on top, so it is never hidden behind a modal.
- **Toasts live in a manual popover** (top layer) so they show above open sheets.
- **The time "wheel"** is two columns with the previous and next values above and below the typed value. Tap them, drag up or down, or type. Minutes wrap from 59 to 0 and carry into hours. A true inertial scroll wheel was not worth the size or the accessibility cost.
- **Number fields are `type="text"` with `inputmode`**, not `type="number"`: number inputs drop unfinished values like "1." and change on scroll. Commas typed as decimal marks become dots.
- **Every labelled control has a "?"**, including ones the brief gave no text for (name, phone, item name, brand, PDF options, company fields). Those texts are in `src/engine/help.ts` under a comment and follow v2.1's plain style. None mentions the overheads percentage; an e2e test enforces coverage.
- **Icons are hand-drawn line SVGs** in `src/ui/Icon.tsx`. The top-bar mark is generated from the official vector paths (`public/brand/mark.svg`).

## Business rules
- **"Restore starting values" also keeps the owner PIN and margin**, not only the counters. Otherwise any team member could reset the owner's PIN to 2026 and the margin to 10%.
- **"Load pasted settings" keeps this device's document counters** as well as `pin` and `oh`. Loading a teammate's settings must never make tax-invoice numbers jump back or repeat.
- **Pasted settings accept v2.1's `{np2:1,…}`** as well as `{np3:1,…}`, as the brief says; export always writes `np3`.
- **The seller state falls back to 27 when the company GSTIN is blank** (v2.1 used 29). The brief says "default 27, Maharashtra".
- **Totals cap the summed discount at the gross** and clamp tax inputs at ≥ 0, so a corrupted saved item can never produce a negative bill. With valid items this changes nothing.
- **`amountWords` carries 99.5+ paise into the next rupee** ("Rupees Two Only" for 1.999). v2.1 would print "One and One Hundred Paise"; real totals are whole rupees, so no document changes.
- **Saved drafts are named "Draft <date time>"** like v2.1, and saving again updates the same draft. Every saved record now has a stable `id`, so delete and undo work even when two records share a number.
- **Making a PDF again from a saved document** reopens the sheet with its own number and date (not a new number), and replaces the saved record instead of adding a copy.

## PDFs
- **`src/pdf/quote.ts` and `priceList.ts` are line-by-line ports of v2.1.** The sample tax invoice from both renders identically (0 of 1,171,170 pixels differ at 110 dpi; `scripts/compare-legacy.ts` and `scripts/render-pdfs.py`). Two small additions: the place-of-supply line wraps if a long state name would cross the margin, and long price-list descriptions wrap instead of running off the page.
- **PDF fonts and images are fetched from `/pdf-fonts/` and `/brand/`** when a PDF is made, not inlined as base64 in the JS. They stay out of the first load and are precached for offline use.
- **jsPDF's optional `html2canvas`, `dompurify` and `canvg` imports are aliased to an empty stub.** They are only used by `doc.html()` and SVG import, which this app never calls. This cuts about 600 KB from the build and removes the DOMPurify security advisories that `npm audit` reports against jsPDF 2.5.1.
- **Delivery:** the Share button shares the file directly. Make PDF on a touch device that can share files shows a "PDF ready" sheet with Share and Download (a second tap is needed because browsers only allow sharing right after a tap). Desktops download.

## Build, tests and deploy
- **Node 24.** Vercel stopped building on Node 20 on 1 Oct 2026 and uses 24.x by default, so `engines` is `24.x`, `.nvmrc` is 24 and CI uses 24. The lockfile was regenerated from scratch with Node 24.24.0 / npm 11.21.3 and checked with `npm ci` in a clean clone.
- **`vite-plugin-pwa` 2.0.0 and `@lhci/cli` 0.17.0**, the latest releases. They were held at 1.3.0 and 0.15.1 only while the project was on Node 20. vite-plugin-pwa 2.0.0 still supports Vite 5; the build and the service worker needed no config change. lhci 0.17.0 runs Lighthouse 13.8 with the same thresholds. Other choices: **`idb-keyval` 6.2.1**, **`globals` 15.15.0**, **`pdf-parse` 1.1.1** (test only).
- **Every other pin is unchanged**, including `@types/node` 20.19.43. It only types the build and test config files, and upgrading it was outside this change.
- **npm 11 install-script allowlist.** npm 11 asks which packages may run install scripts. `allowScripts` in `package.json` allows esbuild (its postinstall checks the native binary Vite uses) and denies core-js (its postinstall only prints a donation message), so local, CI and Vercel installs behave the same.
- **Only the Quote screen is in the first load.** Price list, Saved, Settings and the PDF options sheet are separate chunks, prefetched when the browser is idle and precached for offline use. This took initial JS from 86.7 to 79.8 KB gzip and Total Blocking Time from 150–280 ms to 0–10 ms.
- **Settings sections mount their fields when first opened.** The filament list alone is about 100 inputs; rendering it hidden cost about 500 ms of main-thread time on a mid-range phone.
- **The 8 KB stylesheet is inlined into `index.html`** by a small Vite plugin, so the first paint does not wait for a CSS request on slow 4G.
- **The test server compresses with brotli/gzip** like Vercel, so Lighthouse measures what production serves. Without compression the score was 0.88; with it, 0.98–0.99.
- **All Playwright projects run in Chromium** with each device's viewport, touch and user agent (iPhone 13, Pixel 7, iPhone SE, Desktop 1440). The team uses Android Chrome and installed PWAs; WebKit on Windows does not support service workers in Playwright, which the offline test needs.
- **The 320/360/390/430/768/1024/1440 overflow check runs once**, on the desktop project, by resizing through each width in light and dark, instead of repeating it on every device.
- **Tests fix the clock at 12 Dec 2026, 10:00 IST**, so document numbers are predictable (the offline test uses the real clock, because the service worker needs real timers).
- **The PDF comparison against v2.1 is a script**, not part of `test:e2e`, because it needs Python and PyMuPDF.
- **Screenshots** of every tab (and the PDF sheet) on iPhone 13 and desktop are written to `test-results/screens/` by the accessibility test and uploaded by CI; they are not committed.
- **`legacy/` is excluded from Vercel uploads** (`.vercelignore`); it is kept in the repo for reference only.
