---
inclusion: always
---

# Neon Print quote desk: rules for every session

**What it is.** Neon Visuals is the company; Neon Print is its 3D printing product line ("Neon Print, a product of Neon Visuals"). This repo is the quote and billing desk used mostly on phones at stalls and on the shop floor. No backend: data stays in the browser. It must work offline (PWA).

**Source of truth.** `legacy/` (v2.1) defines business logic, numbers, defaults, help texts and the PDF layout. Never edit `legacy/`. If behaviour must change, change `src/engine` and keep the golden tests passing.

## Stack (fixed)
- Vite 5 + React 18 + TypeScript strict. Hand-built components; no UI framework, no component library, no Tailwind.
- Plain CSS: `src/styles/tokens.css` + CSS modules. Use the tokens; don't hard-code new colours.
- State: React context + `useReducer` (`src/state/store.tsx`). Storage: idb-keyval → localStorage → memory; never let storage errors reach the user.
- PDFs: jsPDF 2.5.1 + qrcode-generator 1.4.4, loaded only via `import('../pdf')`. Keep them out of the first load (initial JS ≤ 120 KB gzip).
- Exact dependency versions, no `^`. Node 24 (`engines` 24.x, `.nvmrc`, CI). Commit `package-lock.json`.
- Nothing may load from another origin at runtime. Fonts are self-hosted.

## Sign-in (strict)
- Every request passes `proxy.js` → `auth/core.js` on Vercel before any file is served. Only the files on the `PUBLIC` list (web font, round mark, favicons, icons, manifest, robots) are open; never add the signature, PDF assets or app files to it.
- Credentials only in Vercel env vars (`NP_LOGIN_EMAIL`, `NP_LOGIN_PASSWORD_HASH`, `NP_SESSION_SECRET`). Never commit a password, hash or secret; `.env*` is git-ignored. Missing variables must fail closed.
- The app must keep working offline for a signed-in device, and register the service worker only after the session check.

## Business rules that must not drift
- Parse every number with `num`/`pos`; no function returns NaN, Infinity or a negative money value; negatives never lower a price.
- Golden values: sample ₹42/pc, 4 plates, 13.333 h; r30 ₹55; `nextNo('inv','2026-12-12')` = NV/26-27/0014; `nextNo('inv','2027-04-02')` = NV/27-28/0001; `taxSplit(1000,'27')` = 90 + 90; `taxSplit(1000,'29')` = IGST 180.
- Local dates only, never `toISOString()` (India is UTC+5:30).
- Counters per document type per financial year; they move only after a PDF with the auto-suggested number is created.
- Tax invoices must come from one device only (say so in the UI and README).
- PDFs print English letters only; warn when text is outside the embedded Inter subset.

## The hidden margin (strict)
- Fair price = full cost × (1 + oh/100), oh = 10 by default.
- The team must never see the percentage: not in the UI, PDFs, WhatsApp text, settings export or help texts. They see only the rupee line "Handling and overheads" with its neutral help text.
- Owner view (PIN, default 2026, per browser session) is the only place the percentage appears. Copy settings excludes `pin` and `oh`; loading settings keeps the local ones.

## UI rules
- Mobile-first: 390 × 844, then 360 and 320, then tablet/desktop. No horizontal scroll at 320–1440 px in light and dark.
- Touch targets ≥ 44 × 44; inputs ≥ 16 px; safe-area insets; 3 px gold focus ring; sheets trap and restore focus; respect reduced motion; WCAG AA in both themes.
- Every input and breakdown line has a "?" with a real explanation (`src/engine/help.ts`).
- Look: navy/gold/ivory brand tokens, Inter, type scale 13/15/17/20/24/32/44, tabular numbers for money, headings 700–800 at −0.02em. No all-caps labels, no tracked eyebrows, no gradient blobs, glassmorphism, emoji or purple.
- Only sheets animate (slide up 220 ms). Never `alert()`; use toasts. Never `dangerouslySetInnerHTML` with data.

## Definition of done for any change
`npm run check`, `npm run build` and `npm run test:e2e` pass with zero console errors; Lighthouse mobile stays at Performance ≥ 95, Accessibility 100, Best Practices 100. Record judgement calls in `DECISIONS.md` and user-visible changes in `CHANGELOG.md`.
