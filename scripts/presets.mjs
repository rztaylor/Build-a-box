// Draws the picture of each ready-made box on the start screen, by opening it in
// the maker and keeping what the preview shows. Run it after a change to
// maker/presets.js or to how a box looks. Needs Playwright; pass its path.
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/presets.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const root = new URL('..', import.meta.url), out = fileURLToPath(new URL('images/presets/', root));
const PRESETS = new Function(`${readFileSync(new URL('maker/presets.js', root), 'utf8')}\nreturn PRESETS;`)();
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
await Promise.all(PRESETS.map(async (preset, i) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(new URL('maker/index.html', root).href);
  await page.addStyleTag({ content: '#view{flex:none!important;width:640px!important;height:400px!important}' });
  await page.click(`[data-preset="${i}"]`);
  await page.waitForFunction(() => document.querySelector('#status').textContent === 'Ready to print');
  await page.waitForTimeout(800); // until the view has stopped turning
  const url = await page.evaluate(() => document.querySelector('#view').toDataURL('image/png'));
  writeFileSync(`${out}${preset.id}.png`, Buffer.from(url.split(',')[1], 'base64'));
  await page.close();
}));
await browser.close();
console.log(`${PRESETS.length} pictures drawn in images/presets/`);
