// Builds the favicon, the round mark and the PWA icons from the official vector logo
// (legacy/src/assets/icon_paths.txt). Run: npm run icons   (needs Playwright's Chromium)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const paths = readFileSync('legacy/src/assets/icon_paths.txt', 'utf8').trim();
const grad =
  '<linearGradient id="gg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6c77e"/><stop offset="1" stop-color="#b7862c"/></linearGradient>';

// Round mark: navy circle with the gold paths (viewBox from the brief).
const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="981 -40 660 660"><defs>${grad}</defs><circle cx="1311" cy="290" r="330" fill="#1A1A2E"/><g fill="url(#gg)">${paths}</g></svg>`;
mkdirSync('public/brand', { recursive: true });
mkdirSync('public/icons', { recursive: true });
writeFileSync('public/brand/mark.svg', mark);
writeFileSync('public/favicon.svg', mark);

// Full-bleed square: navy background, mark scaled into the maskable safe zone.
const square = (scale) => {
  const vb = 660 / scale;
  const x = 1311 - vb / 2;
  const y = 290 - vb / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${vb} ${vb}"><defs>${grad}</defs><rect x="${x}" y="${y}" width="${vb}" height="${vb}" fill="#1A1A2E"/><circle cx="1311" cy="290" r="330" fill="#1A1A2E"/><g fill="url(#gg)">${paths}</g></svg>`;
};

const jobs = [
  { out: 'public/icons/icon-192.png', size: 192, svg: mark, bg: 'transparent' },
  { out: 'public/icons/icon-512.png', size: 512, svg: mark, bg: 'transparent' },
  { out: 'public/icons/icon-maskable-512.png', size: 512, svg: square(0.72), bg: '#1A1A2E' },
  { out: 'public/icons/apple-touch-icon.png', size: 180, svg: square(0.82), bg: '#1A1A2E' },
  { out: 'public/favicon.png', size: 64, svg: mark, bg: 'transparent' },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const j of jobs) {
  await page.setViewportSize({ width: j.size, height: j.size });
  await page.setContent(
    `<html><body style="margin:0;background:${j.bg}"><img id="i" width="${j.size}" height="${j.size}" src="data:image/svg+xml;base64,${Buffer.from(j.svg).toString('base64')}"></body></html>`,
  );
  await page.waitForFunction(() => document.getElementById('i').complete);
  await page.screenshot({
    path: j.out,
    omitBackground: j.bg === 'transparent',
    clip: { x: 0, y: 0, width: j.size, height: j.size },
  });
  console.log('wrote', j.out);
}
await browser.close();
