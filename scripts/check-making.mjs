// The check of what the pages do with what the engine has made, straight from the folder: that
// the image converter keeps a print order set by hand with the background at the bottom. Run
// it after a change to the print order. It needs Playwright; pass its path, and the browsers
// to use if not all three. Any other words choose the checks that have them in their name.
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/check-making.mjs chromium
import { deepStrictEqual as same } from 'node:assert';

const playwright = await import(process.env.PLAYWRIGHT || 'playwright');
const root = new URL('..', import.meta.url), CONVERTER = new URL('converter/index.html', root).href;
const BROWSERS = ['chromium', 'firefox', 'webkit'], asked = BROWSERS.filter(b => process.argv.includes(b)), browsers = asked.length ? asked : BROWSERS, only = process.argv.slice(2).filter(a => !BROWSERS.includes(a));
let failures = 0;

for (const name of browsers) {
  const browser = await playwright[name].launch();
  for (const [title, test] of Object.entries(tests())) {
    if (only.length && !only.some(words => title.includes(words))) continue;
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } }), beyond = [], errors = [];
    context.on('request', r => { if (!/^(file|blob|data):/.test(r.url())) beyond.push(r.url()); });
    const visit = async url => { const page = await context.newPage(); page.on('pageerror', e => errors.push(String(e))); await page.goto(url); return page; };
    let fault = '';
    try { await test({ visit }); same(beyond, [], 'nothing goes over the network'); same(errors, [], 'no errors'); } catch (e) { fault = e.stack.split('\n').slice(0, 12).join('\n      '); failures++; }
    console.log(`${fault ? 'FAIL' : 'pass'}  ${name}: ${title}${fault ? '\n      ' + fault : ''}`);
    await context.close();
  }
  await browser.close();
}
process.exitCode = failures ? 1 : 0;

function tests() {
  // The page waits a moment after a change before it starts, by its own clock.
  const settled = async page => { await page.evaluate(() => new Promise(done => setTimeout(done, 250))); await page.waitForFunction(() => { const said = document.querySelector('#status').textContent; return said && said !== 'Working…'; }); };
  const order = page => page.locator('#levels b').allTextContents();

  return {
    'the converter keeps the background at the bottom when it is matched with a new filament': async ({ visit }) => {
      const page = await visit(CONVERTER); await settled(page);
      const [ground, second, third, ...rest] = await order(page); same(ground, 'Blue');
      await page.click('#up2'); await settled(page); same(await order(page), [ground, third, second, ...rest]);
      const match = page.locator('#matches select').filter({ has: page.locator('option:checked', { hasText: ground }) }), at = await match.getAttribute('id');
      await page.selectOption('#' + at, { label: 'Grey' }); await settled(page); same(await order(page), ['Grey', third, second, ...rest]);
      await page.selectOption('#' + at, { label: ground }); await settled(page); same(await order(page), [ground, third, second, ...rest]);
    },
  };
}
