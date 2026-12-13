# Neon Print quote desk

Quotation, proforma and tax-invoice desk for **Neon Print, a product of Neon Visuals**. Staff copy what Bambu Studio shows after slicing (print time, grams of each filament, pieces per plate) and the app works out a fair price per piece from every real cost, a bulk price list, discounts and GST (IGST or CGST + SGST), with several items per quote. It makes PDF quotations, proforma invoices and tax invoices in the company's own invoice layout, and shares them to WhatsApp or Gmail from the phone.

It is built for a phone held in one hand at a stall: a five-step quote, a sticky price bar, a "?" beside every number that explains where it comes from. On a computer it becomes one long form with the price beside it.

Only people with the team email and password can open it: Vercel checks the sign-in before it sends any file of the app. There is no database. Everything people type stays in their own browser (IndexedDB). After the first visit it works with no signal, and it can be installed on the home screen (Android: Install app; iPhone: Share → Add to Home Screen).

## Run, test, build

Needs **Node 24** (`engines: 24.x` in `package.json`, `.nvmrc`). With nvm: `nvm use`. npm 11 runs only the install scripts listed under `allowScripts` in `package.json` (esbuild yes, core-js no).

```
npm ci
npm run dev          # http://localhost:5173
npm run check        # typecheck + lint + unit tests (Vitest)
npm run build        # production build in dist/
npm run test:e2e     # Playwright on iPhone 13, Pixel 7, iPhone SE and desktop (needs a build)
npx playwright install chromium   # once, before the first e2e run
npm run lhci         # Lighthouse CI, mobile (needs a build and Google Chrome)
```

`npm run test:e2e` serves `dist/` with `tests/serve-with-vercel-headers.mjs`, which applies the same security headers, caching and rewrite as `vercel.json`, so a broken Content-Security-Policy fails locally before it fails on Vercel. The tests fail on any request to another site, any console error and any page error. Screenshots of each tab land in `test-results/screens/`.

## Deploy on Vercel

1. On vercel.com: **Add New → Project → Import** this repository.
2. Keep the defaults (Framework preset: Vite, build command `npm run build`, output directory `dist`). Vercel picks Node 24 from `engines` in `package.json`; if the project settings show a Node.js version, set it to 24.x. Press **Deploy**.
3. Add the three sign-in variables (see **Sign-in** below) and redeploy. Without them the site stays locked.
4. Optional: **Settings → Domains → add `print.neonvisuals.in`**, then add the CNAME record Vercel shows at your domain registrar.

Every push to `main` redeploys. `vercel.json` sets the security headers (strict CSP, no framing, no search indexing), long caching for `/assets` and `/fonts`, `no-cache` for `/` and `/sw.js`, and sends every path to `index.html` so links like `/settings` work. When a new version is deployed, open apps show "Update available, tap to reload".

## Sign-in

The deployed desk asks for an email and password before it sends anything. The check runs on Vercel (`proxy.js` → `auth/core.js`), so the app's files, including the bank details and the signature, never reach a browser that hasn't signed in. A signed-in phone stays signed in for 90 days and keeps working offline. **Settings → Sign out** locks a shared phone again.

The login is set with three environment variables. Their values are not in this repository:

| Variable | What it is |
| --- | --- |
| `NP_LOGIN_EMAIL` | The email to sign in with (not case sensitive). |
| `NP_LOGIN_PASSWORD_HASH` | The password, hashed (PBKDF2-SHA256). Never the password itself. |
| `NP_SESSION_SECRET` | A long random string that signs the session cookie. |

To set or change the login:

1. Run `npm run auth:hash -- --write`, type the email and password. It writes the three lines to `.env.local`, which git ignores.
2. In Vercel: **Project → Settings → Environment Variables**, add the three lines for **Production** and **Preview**.
3. **Deployments → … → Redeploy.** Changing the password or the secret signs every device out.

Until the three variables are set, the site shows "Sign-in is not set up" and serves nothing else. Locally (`npm run dev`, or the test server without the variables) sign-in is off.
## Changing the starting values

Rates, filament prices, company details, terms and document numbers can all be changed in the app under **Settings**. They save on that device. Press **Copy settings**, send the text to the team, and they paste it and press **Load pasted settings**.

The starting values for a new device are in **`src/engine/defaults.ts`** (rates, company, bank, numbering, sample job) and `src/engine/catalog.ts` (filament list). Help texts are in `src/engine/help.ts`. After editing:

```
npm run check && npm run build && npm run test:e2e
git commit -am "Update starting rates" && git push
```

The handling-and-overheads percentage is `oh: 10` in `defaults.ts`, and the owner PIN is `pin: '2026'`. The owner can change both in **Settings → Owner view**. Change the PIN.

## Keep this repository private

It contains the bank details, the UPI ID, the signature image, the owner PIN and the margin percentage. Anyone who signs in can also read them in the app's files, so give the login only to the team. The login itself is not in the repository.

## Good to know

- **Tax invoice numbers must come from one device only.** They must run in order with no gaps or repeats, and each phone or computer keeps its own counter. Let the team send quotations and proformas; make tax invoices from one device.
- Numbering restarts at 1 every April (the financial year is part of the number, e.g. NV/27-28/0001). A counter moves on only after a PDF with the suggested number is made; a number you type yourself leaves it alone.
- **PDFs print English letters only** (plus ₹ and common punctuation). Names in Kannada or Hindi script print blank, and the PDF sheet warns when it sees them.
- The GSTIN in the starting settings is registered in Maharashtra (27), so Karnataka customers are billed IGST. Enter a Karnataka GSTIN under Settings if you get one.
- Live filament prices can't be fetched (the stores have no public API and block other sites). Each filament has Amazon and Robu search links instead.

## Files

| Path | What it is |
| --- | --- |
| `src/engine/` | Pricing, GST, words, numbering, defaults, help texts. Pure TypeScript with unit tests. |
| `src/pdf/` | The PDF layouts (jsPDF), loaded only when a PDF is made. |
| `src/state/` | Store, storage (IndexedDB → localStorage → memory), migration from v2.1, router. |
| `src/ui/`, `src/screens/` | Components and screens. Styles in `src/styles/tokens.css` and CSS modules. |
| `public/` | Self-hosted Inter (web and PDF), logo, signature, icons, robots.txt. |
| `auth/`, `proxy.js` | The sign-in gate, run by Vercel before every request. |
| `tests/e2e/` | Playwright tests. `tests/serve-with-vercel-headers.mjs` is the test server. |
| `legacy/` | v2.1, the single-file version, kept for reference. Not deployed. |
| `scripts/` | Icon generator, and the v2.1 vs v3 PDF comparison. |
| `DECISIONS.md`, `CHANGELOG.md` | Judgement calls, and what changed. |
