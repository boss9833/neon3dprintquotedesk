# Changelog

## 3.1.0

- Sign-in: the desk now asks for the team email and password before it opens. Vercel checks it before sending any file, so nobody without the login can see the app, the bank details or the signature. A signed-in phone stays signed in for 90 days and still works offline.
- Settings → Sign out locks a shared phone again. Saved quotes stay on the device.
- New `npm run auth:hash` makes the values for the login; they are set in Vercel, never in the code.

## 3.0.0 (2026-12-12)

A rebuild of the quote desk as a mobile-first app. Prices, GST, numbering and PDFs give the same results as v2.1.

- New phone layout: five steps (Customer, Item and slicer, Filament, Labour and extras, Price) with a progress bar, a sticky price bar that opens the full summary, and a basket for several items per quote. One long form with the summary beside it on computers.
- Bottom tabs on phones (Quote, Price list, Saved, Settings), a side rail on computers. Each tab and step has its own address, so Back works and tabs can be bookmarked.
- Searchable pickers for the GST state and the filament list; big quantity steppers; print time as hour and minute wheels; a live drawing of the build plate.
- Every "?" opens a bottom sheet on phones and a popover on computers.
- PDFs: an options sheet with warnings, and Share to WhatsApp or Gmail on phones. Documents save themselves when their PDF is made. Saved list with search, Open, Make PDF again, and Delete with Undo.
- Works offline and installs to the home screen. Shows "Update available, tap to reload" after a deploy.
- Dark theme that follows the phone.
- Data moved to IndexedDB. Work saved by v2.1 (and v1 quotes) is imported on first run; the old data is left in place.
- Settings: "Restore starting values" now also keeps the owner PIN and margin; loading pasted settings keeps this device's document counters.
- Every input, choice and breakdown line has a ? with an explanation, including the PDF options and company fields.
- Builds and runs on Node 24 (Vercel's default; Node 20 builds ended on 1 Oct 2026). vite-plugin-pwa 2.0.0 and Lighthouse CI 0.17.0.
- Tests: 62 unit tests, 150 end-to-end tests on four phone and desktop profiles, Lighthouse CI.

## 2.1.0

Single-file version, now in `legacy/`.
