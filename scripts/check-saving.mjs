// The check of saving and opening designs, on the page itself, straight from the
// folder: that every part comes back exactly as it was, that designs from before are
// moved without loss, that nothing is replaced or left without asking, and that
// nothing goes over the network. It also checks text on faceplates, which only the page
// can draw. Run it after a change to how designs are kept, or to that text. It
// needs Playwright; pass its path, and the browsers to use if not all three. Any other
// words choose the checks that have them in their name. The checks themselves are in saving/.
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/check-saving.mjs chromium
import { deepStrictEqual as same } from 'node:assert';
import { designTests } from './saving/designs.mjs';
import { faceTests } from './saving/faces.mjs';
import { insideTests } from './saving/inside.mjs';
import { MAKER } from './saving/page.mjs';
import { pictureTests } from './saving/pictures.mjs';

const playwright = await import(process.env.PLAYWRIGHT || 'playwright');
const BROWSERS = ['chromium', 'firefox', 'webkit'], asked = BROWSERS.filter(b => process.argv.includes(b)), browsers = asked.length ? asked : BROWSERS, only = process.argv.slice(2).filter(a => !BROWSERS.includes(a));
const TESTS = { ...faceTests, ...insideTests, ...designTests, ...pictureTests };
let failures = 0;

for (const name of browsers) {
  const browser = await playwright[name].launch();
  for (const [title, test] of Object.entries(TESTS)) {
    if (only.length && !only.some(words => title.includes(words))) continue;
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } }), beyond = [], errors = [];
    context.on('request', r => { if (!/^(file|blob|data):/.test(r.url())) beyond.push(r.url()); });
    const visit = async () => { const page = await context.newPage(); page.on('pageerror', e => errors.push(String(e))); await page.goto(MAKER); return page; };
    let fault = '';
    try { await test({ context, visit, name }); same(beyond, [], 'nothing goes over the network'); same(errors, [], 'no errors'); } catch (e) { fault = e.stack.split('\n').slice(0, 12).join('\n      '); failures++; }
    console.log(`${fault ? 'FAIL' : 'pass'}  ${name}: ${title}${fault ? '\n      ' + fault : ''}`);
    await context.close();
  }
  await browser.close();
}
process.exitCode = failures ? 1 : 0;
