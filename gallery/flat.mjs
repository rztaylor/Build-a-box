// Saves each design as flat colour art, without the relief shading, ready to
// load into maker/index.html. Needs Playwright; pass its path as PLAYWRIGHT.
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node flat.mjs
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESIGNS } from './designs.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'images');
mkdirSync(out, { recursive: true });
const [W, H] = [2400, 1500];
const fonts = 'https://fonts.googleapis.com/css2?family=Bangers&family=Dela+Gothic+One&family=Rubik+Mono+One&family=Share+Tech+Mono&display=block';
const browser = await chromium.launch();
const queue = [...DESIGNS];
await Promise.all([1, 2, 3, 4].map(async () => {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  for (let d; (d = queue.shift());) {
    await page.setContent(`<link rel="stylesheet" href="${fonts}"><style>*{margin:0}svg{display:block}</style>
      <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 160 100">${d.art}</svg>`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: join(out, d.id + '.png') });
  }
}));
await browser.close();
