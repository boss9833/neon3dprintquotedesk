# Tasks

- [x] 1. Move v2.1 into `legacy/` untouched; scaffold Vite + React + TS strict with exact versions, ESLint, Prettier, scripts (`dev`, `build`, `preview`, `test`, `test:e2e`, `check`, `format`). _R8_
- [x] 2. Engine: types, `num`/`pos`, defaults, catalog, GST, pricing, words, numbering, settings, help, WhatsApp text, font check. _R1, R2, R5_
- [x] 3. Unit tests: golden values, edge cases, 500-job fuzz, tier parser, settings import/export, texts. _R1.3, R8.1_
- [x] 4. PDF: layout primitives, quotation/proforma/tax invoice port, price list, lazy fonts and images, UPI QR; unit tests that build and parse PDFs. _R3_
- [x] 5. PWA icons (192, 512, maskable 512, apple-touch 180), favicon and round mark from the official SVG paths. _R7.4_
- [x] 6. State: storage layer with IDB → localStorage → memory, v2.1/v1 migration, store, router. _R6_
- [x] 7. UI kit: tokens, base styles, Sheet, Help (sheet/popover), fields, Stepper, Segmented, TimeField wheels, PlateDrawing, Shell (top bar, tabs/rail, price bar), Toast, Button, Icon. _R4_
- [x] 8. Quote: five steps, progress, Next/Back, pickers (state, filament list), Summary with owner view, basket, wide two-column layout. _R4.4, R5.2_
- [x] 9. PDF options sheet, warnings, counter rules, auto-save, Share/Download. _R3.2, R3.6_
- [x] 10. Price list, Saved (search, open, PDF again, delete with Undo), Settings (9 sections, team sharing, owner view). _R4, R5_
- [x] 11. PWA registration with update toast; `vercel.json`; robots; test server with vercel.json headers. _R7_
- [x] 12. Playwright suite on four device projects (all brief scenarios, axe, layout, offline, migration, storage blocked, sharing); screenshots to `test-results/screens/`. _R8.1_
- [x] 13. Performance: inline CSS, compression in the test server, Lighthouse CI config and run. _R7.3_
- [x] 14. Compare the sample tax invoice with v2.1 (0 pixels differ at 110 dpi). _R3.1_
- [x] 15. CI workflow, README, DECISIONS, CHANGELOG, steering file. _R8.2_
- [x] 16. Commit to `main` and push.
- [x] 17. Sign-in: server-side gate (proxy.js + auth/core.js), login page, session cookie, app session check, Sign out, env-var credentials, unit and e2e tests, docs. _R9_
