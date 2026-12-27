// The check of what the two pages do with what the engine has made, straight from the folder:
// that the image converter keeps a print order set by hand with the background at the bottom,
// and that neither page offers a part that is not a closed solid. No known design gives such a
// part, so a stand-in changes what comes back from the worker. Run it after a change to the
// print order, or to how parts are offered. It needs Playwright; pass its path, and the browsers
// to use if not all three. Any other words choose the checks that have them in their name.
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/check-making.mjs chromium
import { deepStrictEqual as same } from 'node:assert';

const playwright = await import(process.env.PLAYWRIGHT || 'playwright');
const root = new URL('..', import.meta.url), MAKER = new URL('maker/index.html', root).href, CONVERTER = new URL('converter/index.html', root).href;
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
    try { await test({ context, visit }); same(beyond, [], 'nothing goes over the network'); same(errors, [], 'no errors'); } catch (e) { fault = e.stack.split('\n').slice(0, 12).join('\n      '); failures++; }
    console.log(`${fault ? 'FAIL' : 'pass'}  ${name}: ${title}${fault ? '\n      ' + fault : ''}`);
    await context.close();
  }
  await browser.close();
}
process.exitCode = failures ? 1 : 0;

function tests() {
  // The page waits a moment after a change before it starts, by its own clock.
  const settled = async page => { await page.evaluate(() => new Promise(done => setTimeout(done, 250))); await page.waitForFunction(() => { const said = document.querySelector('#status').textContent; return said && said !== 'Working…'; }); };
  const status = page => page.locator('#status').textContent(), order = page => page.locator('#levels b').allTextContents();
  // Puts `spoil` between the worker and the page: the meshes that it names, by the key of the
  // part, the wall of the faceplate or 'plate' in the converter, get what `fault` has.
  const standIn = context => context.addInitScript(() => {
    window.spoil = { names: [], fault: {} };
    const Real = window.Worker;
    window.Worker = class extends Real {
      set onmessage(take) {
        super.onmessage = e => {
          const { out, parts, plates = [] } = e.data, all = { ...out && { plate: out }, ...parts, ...Object.fromEntries(plates.map(p => [p.on, p.out])) };
          for (const name of window.spoil.names) if (all[name]) Object.assign(all[name], window.spoil.fault);
          take(e);
        };
      }
    };
  });
  const spoil = (page, fault, ...names) => page.evaluate(spoil => { window.spoil = spoil; }, { names, fault });

  return {
    'the converter keeps the background at the bottom when it is matched with a new filament': async ({ visit }) => {
      const page = await visit(CONVERTER); await settled(page);
      const [ground, second, third, ...rest] = await order(page); same(ground, 'Blue');
      await page.click('#up2'); await settled(page); same(await order(page), [ground, third, second, ...rest]);
      const match = page.locator('#matches select').filter({ has: page.locator('option:checked', { hasText: ground }) }), at = await match.getAttribute('id');
      await page.selectOption('#' + at, { label: 'Grey' }); await settled(page); same(await order(page), ['Grey', third, second, ...rest]);
      await page.selectOption('#' + at, { label: ground }); await settled(page); same(await order(page), [ground, third, second, ...rest]);
    },
    'the converter does not offer a plate with forced faces or gaps': async ({ context, visit }) => {
      await standIn(context); const page = await visit(CONVERTER); await settled(page); same(await page.isDisabled('#stl'), false);
      for (const fault of [{ forced: 1 }, { open: 1 }]) {
        await spoil(page, fault, 'plate'); await page.fill('#width', '150'); await settled(page);
        same([await status(page), await page.isDisabled('#stl')], ['This plate has gaps in it. Try more smoothing, or a slightly different size.', true], JSON.stringify(fault));
        await spoil(page, {}); await page.fill('#width', '160'); await settled(page); same([(await status(page)).split(':')[0], await page.isDisabled('#stl')], ['Ready', false]);
      }
    },
    'the box maker does not offer a part with forced faces or gaps, and names it': async ({ context, visit }) => {
      await standIn(context); const page = await visit(MAKER); await page.click('#presets button:has(img[src$="/pictures.png"])'); await settled(page);
      const refused = () => page.locator('[data-get][aria-disabled=true]').evaluateAll(all => all.map(b => b.dataset.get)), summary = () => page.locator('#sum-print').textContent();
      const all = await page.locator('[data-get]').evaluateAll(all => all.map(b => b.dataset.get)), PICTURE = 'Try more smoothing for its picture, or a slightly different crop.', BOX = 'Try a slightly different size for the box.';
      same([await status(page), await refused(), await summary()], ['Ready to print', [], `Ready, ${all.length} parts`]);
      await page.click('#tab-box'); let width = Number(await page.inputValue('#width'));
      for (const [fault, names, said] of [
        [{ forced: 1 }, ['box'], `There are gaps in the box. ${BOX}`], [{ open: 1 }, ['box'], `There are gaps in the box. ${BOX}`],
        [{ forced: 1 }, ['front'], `There are gaps in the front faceplate. ${PICTURE}`], [{ forced: 1 }, ['cap', 'fitTest'], `There are gaps in the front and back cap. ${BOX} There are gaps in the fit test. Try a slightly different gap.`],
      ]) {
        await spoil(page, fault, ...names); await page.fill('#width', String(++width)); await settled(page);
        same([await status(page), await refused(), await summary()], [said, names, `Ready, ${all.length - names.length} of ${all.length} parts`], names.join());
        const got = []; page.on('download', d => got.push(d.suggestedFilename())); await page.locator(`[data-get="${names[0]}"]`).click({ force: true }); await page.waitForTimeout(100); same(got, []);
      }
      await spoil(page, {}); await page.fill('#width', String(++width)); await settled(page); same([await status(page), await refused()], ['Ready to print', []]);
    },
  };
}
