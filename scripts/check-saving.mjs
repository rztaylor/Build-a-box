// The check of saving and opening designs, on the page itself, straight from the
// folder: that every part comes back exactly as it was, that designs from before are
// moved without loss, that nothing is replaced or left without asking, and that
// nothing goes over the network. It also checks text on faceplates, which only the page
// can draw. Run it after a change to how designs are kept, or to that text. It
// needs Playwright; pass its path, and the browsers to use if not all three. Any other
// words choose the checks that have them in their name.
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/check-saving.mjs chromium
import { deepStrictEqual as same, ok, match } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const playwright = await import(process.env.PLAYWRIGHT || 'playwright');
const root = new URL('..', import.meta.url), MAKER = new URL('maker/index.html', root).href, image = name => fileURLToPath(new URL(`images/${name}.png`, root));
const BROWSERS = ['chromium', 'firefox', 'webkit'], asked = BROWSERS.filter(b => process.argv.includes(b)), browsers = asked.length ? asked : BROWSERS, only = process.argv.slice(2).filter(a => !BROWSERS.includes(a));
let failures = 0;

for (const name of browsers) {
  const browser = await playwright[name].launch();
  for (const [title, test] of Object.entries(tests())) {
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

// ---------- using the page ----------
function tests() {
  // The page waits a moment after a change before it starts. Its own clock is used, which a busy computer cannot put out of step.
  const ready = async page => { await page.evaluate(() => new Promise(done => setTimeout(done, 250))); await page.waitForFunction(() => document.querySelector('#status').textContent === 'Ready to print' && !document.querySelector('[data-get][aria-disabled=true]')); };
  const preset = (page, id) => page.click(`#presets button:has(img[src$="/${id}.png"])`), tab = (page, id) => page.click('#tab-' + id);
  const question = async page => { await page.waitForSelector('#question[open]'); return page.locator('#question').textContent(); };
  const answer = (page, text) => page.click(`#question button:text-is("${text}")`), names = page => page.locator('#designs b').allTextContents();
  const row = (page, name) => page.locator('#designs li').filter({ has: page.locator(`b:text-is("${name}")`) });
  const set = async (page, id, value) => { await page.fill('#' + id, String(value)); await page.waitForTimeout(50); };
  const save = async (page, name) => { await tab(page, 'save'); if (name) await page.fill('#designName', name); await page.click('#saveDesign'); };
  const saved = (page, name) => page.waitForFunction(name => document.querySelector('#savedNote').textContent === `Saved as “${name}”.`, name);
  const choose = async (page, name, file = image(name)) => { await tab(page, 'picture'); await page.setInputFiles('#file', file); await page.waitForFunction(name => document.querySelector('#name').textContent === name, file.name || name + '.png'); };
  const said = page => page.locator('#told').textContent(), last = page => page.evaluate(() => JSON.parse(localStorage['pen-holder-maker']));
  const leave = async (page, id) => { await page.click('#again'); await preset(page, id); }, openRow = async (page, name) => { await tab(page, 'load'); await row(page, name).getByText('Open').click(); };
  const isNamed = (page, name) => page.waitForFunction(name => document.querySelector('#designName').value === name, name);
  // Stands in for a full disk: the browser ends the transaction in the same way. There is room again once `room` is set.
  const fill = page => page.evaluate(() => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (this.name === 'pictures' && !window.room) { this.transaction.abort(); throw new DOMException('full', 'QuotaExceededError'); } return put.apply(this, a); }; });
  // Another window takes the front picture of a box away, just before the record is written that it was replaced.
  const takeAway = page => page.evaluate(() => new Promise(done => { indexedDB.open('box-maker').onsuccess = e => {
    const { setItem } = Storage.prototype;
    Storage.prototype.setItem = function (name, text) { if (name === 'box-maker-before') { window.taken = true; e.target.result.transaction('pictures', 'readwrite').objectStore('pictures').delete(['box', JSON.parse(text).faces.front.picture]); } return setItem.call(this, name, text); }; done();
  }; }));
  // Changes one design where it is kept, as a newer version of the page might have it.
  const alter = (page, name, change) => page.evaluate(([name, change]) => new Promise(done => { indexedDB.open('box-maker').onsuccess = e => {
    const all = e.target.result.transaction('designs', 'readwrite'), rows = all.objectStore('designs'); all.oncomplete = done;
    rows.getAll().onsuccess = e => { const row = e.target.result.find(r => r.name === name); Object.assign(row.design, change.top); Object.assign(row.design.set, change.set); rows.put(row); };
  }; }), [name, change]);
  // Waits until the front picture, or another, of the box on the page is stored, which takes a moment longer than its settings.
  const stored = (page, side = 'front') => page.evaluate(async side => { for (const start = Date.now(); ;) {
    const key = JSON.parse(localStorage['pen-holder-maker']).faces[side].picture, held = await new Promise(done => { indexedDB.open('box-maker').onsuccess = e => { const at = e.target.result; at.transaction('pictures').objectStore('pictures').get(['box', key]).onsuccess = e => { at.close(); done(e.target.result); }; }; });
    if (held) return;
    if (Date.now() - start > 20000) throw new Error('The picture is not stored');
    await new Promise(done => setTimeout(done, 50));
  } }, side);
  // The browser’s storage answers after six seconds or not at all, is not there, cannot read pictures, has no room for them or cuts them short.
  // With the key of a picture, as text, only that one cannot be read.
  const slowStorage = () => {
    const { storage } = localStorage, { open } = IDBFactory.prototype, { get, put } = IDBObjectStore.prototype;
    if (storage === 'blocked') Object.defineProperty(window, 'indexedDB', { get() { throw new DOMException('no', 'SecurityError'); } });
    if (storage === 'broken' || storage?.startsWith('[')) IDBObjectStore.prototype.get = function (...a) { if (this.name === 'pictures' && (storage === 'broken' || storage === JSON.stringify(a[0]))) throw new Error('broken'); return get.apply(this, a); };
    if (storage === 'cut') IDBObjectStore.prototype.put = function (value, ...key) { return put.call(this, value instanceof Uint8Array ? value.slice(0, 9) : value, ...key); };
    if (storage === 'full') IDBObjectStore.prototype.put = function (...a) { if (this.name === 'pictures') { this.transaction.abort(); throw new DOMException('full', 'QuotaExceededError'); } return put.apply(this, a); };
    if (storage === 'late' || storage === 'silent') IDBFactory.prototype.open = function (...a) {
      const asked = {};
      if (storage === 'late') setTimeout(() => { const real = open.apply(this, a); for (const name of ['onsuccess', 'onerror', 'onupgradeneeded']) real[name] = e => { asked.result = real.readyState === 'done' ? real.result : undefined; asked[name]?.(e); }; }, 6000);
      return asked;
    };
  };
  // Every picture is read back once it is stored. The first few answers wait until they are let go.
  const holdBack = (page, most) => page.evaluate(most => { const { get } = IDBObjectStore.prototype; window.held = []; IDBObjectStore.prototype.get = function (...a) {
    const real = get.apply(this, a); if (this.name !== 'pictures' || !Array.isArray(a[0]) || held.length === most) return real;
    const late = {}; held.push(() => { late.result = real.result; late.onsuccess(); }); return late;
  }; }, most);
  const held = (page, n) => page.waitForFunction(n => window.held.length === n, n), letGo = (page, i) => page.evaluate(i => window.held[i](), i);
  // Every part on the list, as its file name and what is in the file.
  async function parts(page) {
    await ready(page);
    const all = {};
    for (const get of await page.locator('[data-get]').all()) {
      const [file] = await Promise.all([page.waitForEvent('download'), get.click()]);
      all[file.suggestedFilename()] = createHash('sha256').update(readFileSync(await file.path())).digest('hex');
    }
    return all;
  }
  const settings = page => page.evaluate(() => { const { signature, known, filaments, held, ...design } = JSON.parse(localStorage['pen-holder-maker']); for (const f of Object.values(design.faces)) delete f.picture; return design; });
  // A box with two pictures on three walls, one of them see-through, with everything
  // about them changed.
  async function decorate(page) {
    await preset(page, 'pictures'); await ready(page);
    await tab(page, 'walls'); await page.click('[data-wall=left]'); await page.click('#styles summary'); await page.click('[data-style=ribs]');
    await tab(page, 'box'); await page.check('#recesses'); await page.fill('#recessWidth', '12');
    await tab(page, 'lid'); await page.check('#lid'); await page.fill('#lidText', 'Zoë'); await page.selectOption('#lidDecor', 'pattern'); await page.selectOption('#lidPattern', 'petals');
    await tab(page, 'picture'); await page.click('[data-plate=front]');
    await page.setInputFiles('#file', { name: 'glass.png', mimeType: 'image/png', buffer: Buffer.from(await page.evaluate(() => {
      const c = Object.assign(document.createElement('canvas'), { width: 900, height: 700 }), g = c.getContext('2d');
      for (let i = 0; i < 300; i++) { g.fillStyle = `hsla(${i * 37 % 360},70%,50%,${i % 10 / 10 + .05})`; g.beginPath(); g.arc(i * 97 % 900, i * 61 % 700, 30 + i % 50, 0, 7); g.fill(); }
      return c.toDataURL().split(',')[1];
    }), 'base64') });
    await page.waitForFunction(() => document.querySelector('#name').textContent === 'glass.png');
    await page.selectOption('#fit', 'whole'); await page.fill('#behind', '#ffcc33');
    for (const wall of ['right', 'back']) {
      await page.click(`[data-plate=${wall}]`); await page.setInputFiles('#file', image('koi')); await page.waitForFunction(() => document.querySelector('#name').textContent === 'koi.png');
    }
    await page.focus('#box'); for (const key of ['+', '+', '+', 'ArrowLeft', 'ArrowUp']) await page.keyboard.press(key);
    await ready(page);
    await page.click('summary:text("Colours and print order")');
    const now = await page.inputValue('#match1'), other = (await page.locator('#match1 option').evaluateAll(all => all.map(o => o.value))).find(v => v !== now);
    await page.selectOption('#match1', other); await ready(page); await page.click('#up1'); await ready(page);
  }

  return {
    'a design comes back with exactly the same parts, from the browser and from a file': async ({ visit }) => {
      let page = await visit();
      await decorate(page);
      const before = await settings(page), files = await parts(page), again = async () => { await parts(page).then(now => same(now, files)); same({ ...await settings(page), name: before.name, inks: [] }, { ...before, inks: [] }); };
      ok(Object.keys(files).length >= 6); ok(Object.keys(before.faces.back.matches).length && before.faces.back.order.length && before.faces.back.zoom > 1);
      await save(page, 'Zoë’s box'); await saved(page, 'Zoë’s box');
      same(await page.evaluate(() => new Promise(done => { indexedDB.open('box-maker').onsuccess = e => { e.target.result.transaction('pictures').objectStore('pictures').getAll().onsuccess = e => done(e.target.result.map(p => p instanceof Uint8Array ? 'one' : Object.keys(p).length)); }; })), [2, 'one', 'one']); // the design's, and those of the box on the page. One is on two walls, and kept once
      const [file] = await Promise.all([page.waitForEvent('download'), page.click('#exportDesign')]), text = readFileSync(await file.path());
      same(file.suggestedFilename().normalize(), 'Zoë’s box.json'); ok(!text.includes('eXIf'));
      await page.close(); page = await visit(); // the last box
      await page.click('#carryOn'); await again();
      await page.click('#again'); await preset(page, 'plain'); await ready(page); // nothing to lose, so nothing is asked
      await tab(page, 'load'); await row(page, 'Zoë’s box').getByText('Open').click(); await again();
      same(await page.locator('#told').textContent(), '');
      await page.evaluate(() => { localStorage.clear(); return new Promise((done, fail) => { const r = indexedDB.deleteDatabase('box-maker'); r.onsuccess = done; r.onerror = fail; }); });
      await page.close(); page = await visit();
      ok(await page.isHidden('#resume')); await page.click('#startLoad'); same(await names(page), []);
      await page.setInputFiles('#openDesign', { name: 'x.json', mimeType: 'application/json', buffer: text });
      await page.waitForFunction(() => document.querySelector('#designName').value === 'Zoë’s box'); await again();
    },
    'a faceplate of text comes back with exactly the same parts': async ({ visit }) => {
      let page = await visit(); await preset(page, 'pictures'); await tab(page, 'picture'); const wanted = {};
      for (const [side, words] of [['front', { plateText: 'Zoë’s\nscrews, M3.5', plateTextSize: '9', plateFont: 1, plateTextStyle: 'inset', plateInk: 'f1', plateGround: 'f4', plateTextBold: false }], ['right', { plateText: 'Nuts' }], ['back', {}]]) {
        await page.click(`[data-plate=${side}]`); await page.selectOption('#plateFrom', 'text');
        for (const [id, value] of Object.entries(words)) if (id === 'plateTextBold') await page.uncheck('#' + id); else if (typeof value === 'number') await page.selectOption('#' + id, { index: value }); else if (/Text$|Size$/.test(id)) await page.fill('#' + id, value); else await page.selectOption('#' + id, value);
        await ready(page); wanted[side] = (await last(page)).faces[side];
      }
      same([wanted.front.plateText, wanted.front.plateTextBold, wanted.right.plateText, wanted.back.plateFrom], ['Zoë’s\nscrews, M3.5', false, 'Nuts', 'text']);
      const files = await parts(page), sides = async () => (await last(page)).faces, again = async () => { same(await parts(page), files); same(await said(page), ''); for (const s in wanted) same({ ...(await sides())[s], picture: '' }, { ...wanted[s], picture: '' }); };
      ok(files['Zoë’s-screws,-M3-5-front-faceplate.stl'.normalize()] && files['Nuts-right-faceplate.stl'] && files['plain-back-faceplate.stl'], Object.keys(files).join());
      await save(page, 'Words'); await saved(page, 'Words'); const [file] = await Promise.all([page.waitForEvent('download'), page.click('#exportDesign')]), text = readFileSync(await file.path());
      await page.close(); page = await visit(); await page.click('#carryOn'); await again();
      await leave(page, 'plain'); await isNamed(page, 'Plain box'); await ready(page); await openRow(page, 'Words'); await isNamed(page, 'Words'); await again();
      await leave(page, 'plain'); await isNamed(page, 'Plain box'); await tab(page, 'load'); await page.setInputFiles('#openDesign', { name: 'x.json', mimeType: 'application/json', buffer: text }); await isNamed(page, 'Words'); await again();
    },
    'a picture on the lid is kept like those on the walls': async ({ context, visit }) => {
      await context.addInitScript(slowStorage);
      let page = await visit(); await preset(page, 'plain'); await tab(page, 'lid'); await page.check('#lid'); await page.fill('#lidText', 'Zoë'); await ready(page); const plain = await parts(page);
      const decor = async way => { await tab(page, 'lid'); await page.selectOption('#lidDecor', way); }, face = async () => { const { picture, ...f } = (await last(page)).faces.lid; return f; }, order = () => page.locator('#levels b').allTextContents();
      await decor('picture'); same([await page.isVisible('#lidText'), await page.isVisible('#lidInk')], [false, false]); match(await page.textContent('#lidPictureNote'), /“Zoë” is kept/);
      await page.click('[data-face=lid]'); await page.setInputFiles('#file', image('koi')); await page.waitForFunction(() => document.querySelector('#name').textContent === 'koi.png'); same(await page.textContent('#placed'), 'The lid now has koi.png.'); await page.fill('#zoom', '1.5'); await ready(page); await page.click('summary:text("Colours and print order")');
      await page.selectOption('#match0', await page.inputValue('#match0') === 'f0' ? 'f1' : 'f0'); await ready(page); await page.click('#up1'); const files = await parts(page), before = await face(), levels = await order();
      ok(Object.keys(before.matches).length && before.order.length && before.zoom > 1); same(Object.keys(before).filter(k => k.startsWith('plate')), []); same(Object.keys(files), Object.keys(plain));
      same(Object.keys(files).filter(name => files[name] !== plain[name]).map(name => /lid/.test(name)), [true]); // no other part is another
      const again = async () => { same(await parts(page), files); same([await face(), await said(page)], [before, '']); };
      await save(page, 'Lid'); await saved(page, 'Lid'); const [file] = await Promise.all([page.waitForEvent('download'), page.click('#exportDesign')]), text = readFileSync(await file.path());
      await page.close(); page = await visit(); await page.click('#carryOn'); await again(); await tab(page, 'picture'); await page.click('summary:text("Colours and print order")'); same(await order(), levels);
      await leave(page, 'cards'); await isNamed(page, 'Card box'); await ready(page); await openRow(page, 'Lid'); await isNamed(page, 'Lid'); await again();
      await leave(page, 'cards'); await isNamed(page, 'Card box'); await tab(page, 'load'); await page.setInputFiles('#openDesign', { name: 'x.json', mimeType: 'application/json', buffer: text }); await isNamed(page, 'Lid'); await again();
      // Without the picture, the text is back.
      await decor('none'); same([await page.inputValue('#lidText'), await parts(page)], ['Zoë', plain]); await decor('picture'); same(await parts(page), files);
      // While it cannot be read, a sample stands in for it, and it is not lost.
      await stored(page, 'lid'); await page.evaluate(() => { localStorage.storage = 'broken'; }); await page.close(); page = await visit(); await page.click('#carryOn'); await ready(page); match(await said(page), /The lid picture could not be read, so a sample picture is shown for now\./);
      await page.evaluate(() => { delete localStorage.storage; }); await page.close(); page = await visit(); await page.click('#carryOn'); await again();
      // Another window that deletes the design, and has a box of its own, does not take the picture of this one.
      const other = await visit(); other.once('dialog', d => d.accept()); await other.click('#startLoad'); await row(other, 'Lid').getByText('Delete').click(); await other.waitForFunction(() => !document.querySelectorAll('#designs b').length); await leave(other, 'pens'); await choose(other, 'heron'); await stored(other);
      same(await parts(page), files); await save(page, 'Lid again'); await saved(page, 'Lid again'); await page.close(); page = await visit(); await page.click('#startLoad'); await openRow(page, 'Lid again'); await isNamed(page, 'Lid again'); await again();
    },
    'a wall switched between picture and text keeps both': async ({ context, visit }) => {
      await context.addInitScript(slowStorage);
      let page = await visit(); await preset(page, 'pens'); await choose(page, 'koi'); await page.fill('#zoom', '1.5'); await ready(page); await page.click('summary:text("Colours and print order")');
      const from = async way => { await tab(page, 'picture'); await page.selectOption('#plateFrom', way); }, face = async () => { const { picture, ...f } = (await last(page)).faces.front; return f; };
      await page.selectOption('#match0', await page.inputValue('#match0') === 'f0' ? 'f1' : 'f0'); await ready(page); await page.click('#up1'); const pictured = await parts(page), before = await face(); ok(Object.keys(before.matches).length && before.order.length);
      await from('text'); await page.fill('#plateText', 'Koi'); await page.selectOption('#plateInk', 'f1'); await ready(page); same([await page.isVisible('#crop'), await page.isVisible('#matches'), await page.locator('#levels b').allTextContents()], [false, false, ['White', 'Green']]);
      await page.click('#up1'); await ready(page); same([await page.inputValue('#plateTextStyle'), await page.locator('#levels b').allTextContents()], ['inset', ['Green', 'White']]);
      const worded = await parts(page), after = await face(); same(after, { ...before, plateFrom: 'text', plateText: 'Koi', plateInk: 'f1', plateTextStyle: 'inset' });
      for (const [way, files, wanted] of [['picture', pictured, { ...after, plateFrom: 'picture' }], ['text', worded, after]]) { await from(way); same(await parts(page), files); same([await face(), await said(page)], [wanted, '']); }
      await save(page, 'Both'); await saved(page, 'Both'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), worded); await from('picture'); same(await parts(page), pictured);
      await page.close(); page = await visit(); await page.click('#startLoad'); await openRow(page, 'Both'); if (await page.waitForSelector('#question[open]', { timeout: 1000 }).catch(() => 0)) await answer(page, 'Open without saving'); await isNamed(page, 'Both'); same(await parts(page), worded);
      // While the picture cannot be read, the text can be changed, and neither is lost.
      await page.evaluate(() => { localStorage.storage = 'broken'; }); await page.close(); page = await visit(); await page.click('#carryOn'); await ready(page); match(await said(page), /front picture could not be read\. Its text is still shown/); same(await parts(page), worded);
      await from('picture'); await ready(page); match(await said(page), /The front picture could not be read, so a sample picture is shown for now\./); await from('text'); await ready(page); match(await said(page), /Its text is still shown/); ok(!/for now/.test(await said(page)));
      await page.fill('#plateText', 'Carp'); await ready(page); await page.evaluate(() => { delete localStorage.storage; }); await page.close(); page = await visit(); await page.click('#carryOn'); await ready(page); same(await said(page), '');
      same(await face(), { ...after, plateText: 'Carp' }); await from('picture'); same(await parts(page), pictured);
      // Another picture is a wish to see it, unless text was chosen while it was on its way. It leaves the text alone.
      await from('text'); await page.evaluate(() => { const { decode } = HTMLImageElement.prototype; HTMLImageElement.prototype.decode = async function () { await new Promise(done => setTimeout(done, window.wait || 0)); return decode.call(this); }; });
      const paste = words => page.evaluate(async words => { const c = Object.assign(document.createElement('canvas'), { width: 90, height: 60 }); c.getContext('2d').fillRect(0, 0, 40, 60); const file = new File([await new Promise(done => c.toBlob(done))], 'new.png', { type: 'image/png' }), data = new DataTransfer(); data.items.add(file); if (words) data.items.add(words, 'text/plain'); return (words ? document.activeElement : document).dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); }, words);
      await paste(); await page.waitForFunction(() => document.querySelector('#name').textContent === 'new.png'); await ready(page); same([(await face()).plateFrom, (await face()).plateText], ['picture', 'Carp']);
      // Words that come with a picture of them go where they are typed. Then the browser is left to it.
      await from('text'); await page.focus('#plateText'); ok(await paste('Screws')); await page.waitForTimeout(300); await ready(page); same((await face()).plateFrom, 'text'); await from('picture');
      await page.evaluate(() => { window.wait = 900; }); await paste(); await from('text'); await page.waitForTimeout(1500); await ready(page); same((await face()).plateFrom, 'text');
    },
    'text on a faceplate changes its filaments only in words': async ({ visit }) => {
      const page = await visit(), inksOf = async () => { const f = (await last(page)).faces.front; return [f.plateInk, f.plateGround]; }, tick = async (id, on) => { await tab(page, 'filaments'); await page.setChecked('#on' + (await last(page)).filaments.findIndex(k => k.id === id), on); };
      await preset(page, 'pens'); await tick('f3', false); await tab(page, 'picture'); await page.selectOption('#plateFrom', 'text'); await ready(page); same([await inksOf(), await said(page)], [['f0', 'f2'], '']); // nobody has chosen any yet
      await page.fill('#plateText', 'Hi'); same(await page.locator('#plateInk option').allTextContents(), ['Blue', 'Green', 'White', 'Silver', 'Grey', 'Brown']); await page.selectOption('#plateInk', 'f5'); await ready(page); await save(page, 'Mine'); await saved(page, 'Mine');
      await tick('f5', false); await ready(page); same(await inksOf(), ['f1', 'f2']); match(await said(page), /^“Grey” is not ticked in your filaments, so the text on the front faceplate is “Green”\.$/); await page.click('#toldOk');
      await page.click(`#inks li:nth-child(3) [data-drop]`); await ready(page); same(await inksOf(), ['f1', 'f4']); match(await said(page), /“White” is not one of your filaments, so the background of the text on the front faceplate is “Silver”\./);
      for (const id of ['f0', 'f1', 'f6']) await tick(id, false); await page.waitForFunction(() => /needs two filaments/.test(document.querySelector('#why')?.textContent)); ok(await page.isVisible('#why')); await tick('f0', true); await ready(page); same((await inksOf()).sort(), ['f0', 'f4']);
      await openRow(page, 'Mine'); await isNamed(page, 'Mine'); await ready(page); match(await said(page), /“Grey” is not ticked in your filaments, so the text .*“White” is not one of your filaments, so the background/);
      await save(page); match(await question(page), /Replace “Mine”.*left out/);
    },
    'the colours and order of a picture are not those of text, or of another picture': async ({ visit }) => {
      const page = await visit(), levels = () => page.locator('#levels b').allTextContents(), face = async (side = 'front') => { const { picture, ...f } = (await last(page)).faces[side]; return f; };
      const shown = async () => [await page.isVisible('#levels'), await page.isVisible('#copy'), await page.isVisible('#unmade')], from = way => page.selectOption('#plateFrom', way);
      await preset(page, 'pictures'); await tab(page, 'picture'); await page.click('summary:text("Colours and print order")'); await ready(page);
      await page.click('#down0'); await ready(page); await page.selectOption('#match0', await page.inputValue('#match0') === 'f0' ? 'f1' : 'f0'); await ready(page); const picture = await face(), order = await levels(); ok(picture.order.length > 2 && Object.keys(picture.matches).length); same(await shown(), [true, true, false]);
      // At once, before anything is made again.
      await from('text'); await page.fill('#plateText', 'Hi'); await ready(page); const words = await face();
      await page.evaluate(() => { const from = document.querySelector('#plateFrom'); from.value = 'picture'; from.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#levels [data-move]:not([disabled])')?.click(); });
      await ready(page); same(await face(), { ...words, plateFrom: 'picture' }); same(await levels(), order);
      // For as long as another wall is at fault, nothing is made. Its text is chosen and typed in one go, or a slow computer would make the plate without any first.
      await page.click('[data-plate=right]'); await page.evaluate(() => { for (const [id, value] of [['plateFrom', 'text'], ['plateText', 'Far too long to go on it']]) { const field = document.getElementById(id); field.value = value; field.dispatchEvent(new Event('input', { bubbles: true })); } }); await page.waitForSelector('#why'); same(await shown(), [false, false, true]);
      await page.click('[data-plate=front]'); same([await shown(), await levels()], [[true, true, false], order]); await from('text'); same(await shown(), [false, false, true]); await from('picture'); same(await shown(), [true, true, false]);
      await choose(page, 'koi'); same([await shown(), await page.isVisible('#matches'), (await face()).order], [[false, false, true], false, []]);
      await page.click('[data-plate=right]'); await page.fill('#plateText', 'Ok'); await ready(page); same([await shown(), (await levels()).length], [[true, true, false], 2]); await page.click('[data-plate=front]'); same([await shown(), await page.isVisible('#matches')], [[true, true, false], true]);
      // A design opened while a wall is at fault shows nothing of the box before it.
      await page.click('[data-plate=right]'); await page.fill('#plateText', 'Far too long to go on it'); await page.waitForSelector('#why'); await leave(page, 'pens'); await answer(page, 'Open without saving'); await isNamed(page, 'Pen holder'); await ready(page); await tab(page, 'picture'); same([await shown(), (await face()).order], [[true, true, false], []]);
    },
    'text on a faceplate is as big as the page says, and in the middle': async ({ visit }) => {
      const page = await visit(), near = (a, b, what) => a.forEach((v, i) => ok(Math.abs(v - b[i]) < 0.16, `${what}: ${a} and ${b}`)), type = async words => { await page.fill('#plateText', words); await ready(page); };
      await preset(page, 'pens'); await tab(page, 'picture'); await page.selectOption('#plateFrom', 'text'); await type('H');
      // The level surfaces of the plate: where each begins and ends, by its height.
      const surfaces = async () => {
        const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-get=front]')]), d = readFileSync(await file.path()), found = {};
        for (let t = 0; t < d.readUInt32LE(80); t++) {
          const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(i => d.readFloatLE(96 + t * 50 + k * 12 + i * 4))); if (a[2] !== b[2] || b[2] !== c[2]) continue;
          const at = found[a[2].toFixed(2)] ||= [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of [a, b, c]) { at[0] = Math.min(at[0], x); at[1] = Math.min(at[1], y); at[2] = Math.max(at[2], x); at[3] = Math.max(at[3], y); }
        }
        return found[Object.keys(found).sort((a, b) => a - b).at(-1)];
      };
      const size = ([x0, y0, x1, y1]) => [x1 - x0, y1 - y0], note = async () => (await page.textContent('#plateNote')).match(/\d+(\.\d+)?/g).map(Number);
      await page.selectOption('#plateTextStyle', 'inset'); await ready(page); const view = await surfaces(), [, , ...room] = await note(); near(size(view), room, 'the frame leaves'); // what is round inset text is all that is in view
      await page.selectOption('#plateTextStyle', 'raised'); await ready(page); near([size(await surfaces())[1]], [15], 'a capital');
      const placed = async () => { const at = await surfaces(), words = await note(), edges = [at[0] - view[0], at[1] - view[1], view[2] - at[2], view[3] - at[3]]; near(size(at), words, 'the text is'); near(edges.slice(0, 2), edges.slice(2), 'as much on both sides'); return Math.min(...edges); };
      await type('Zoë’s\nM3.5 screws'); await placed(); const files = await parts(page); await type('Zoë’s   \nM3.5 screws '); same(await parts(page), files); // spaces that cannot be seen do not move it
      await type('\u200fשלום!\u200f'); const marked = Object.values(await parts(page)).sort(); await type('שלום!'); same(Object.values(await parts(page)).sort(), marked); // which ends on the left
      await page.fill('#plateText', 'Nails and screws'); await page.fill('#plateTextSize', '40'); const why = await page.waitForSelector('#why'), least = +(await why.textContent()).match(/letters ([\d.]+) mm high or less/)[1];
      await page.fill('#plateTextSize', String(least)); await ready(page); ok(await placed() >= 0.99); await page.fill('#plateTextSize', String(least + 1)); await page.waitForSelector('#why');
      // Too small to be on the plate at all, which is said until it no longer is.
      const small = /text on the front faceplate is too small/; await page.fill('#plateText', 'i'); await page.fill('#plateTextSize', '3'); await tab(page, 'box'); await set(page, 'width', 400); await set(page, 'height', 400); await ready(page); match(await said(page), small);
      await tab(page, 'picture'); await page.fill('#plateTextSize', '20'); await ready(page); same(await said(page), ''); await page.fill('#plateTextSize', '3'); await ready(page); match(await said(page), small);
      await page.fill('#plateText', ''); await ready(page); same(await said(page), ''); await page.fill('#plateText', 'i'); await ready(page); match(await said(page), small); // without text there is nothing too small
      await tab(page, 'walls'); await page.click('#styles summary'); await page.click('[data-style=ribs]'); await ready(page); same(await said(page), '');
    },
    'what is wrong with text on another faceplate is said where it can be put right': async ({ visit }) => {
      const page = await visit(), after = () => page.evaluate(() => { const why = document.querySelector('#why'); return [why.closest('.panel').id, why.previousElementSibling.id]; });
      await preset(page, 'pictures'); await tab(page, 'picture'); for (const side of ['right', 'front']) { await page.click(`[data-plate=${side}]`); await page.selectOption('#plateFrom', 'text'); await page.fill('#plateText', 'Hi'); } await ready(page);
      await page.click('[data-plate=right]'); await page.fill('#plateText', 'Far too long to go on it'); await page.waitForSelector('#why'); await page.click('[data-plate=front]'); same(await after(), ['panel-picture', 'whichPlate']);
      await tab(page, 'lid'); await page.click('#status button'); same([await page.getAttribute('[data-plate=right]', 'aria-pressed'), await page.isVisible('#why'), await page.inputValue('#plateText')], ['true', true, 'Far too long to go on it']); await page.fill('#plateText', 'Hi'); await ready(page);
      await tab(page, 'filaments'); for (let i = 1; i < 7; i++) await page.uncheck('#on' + i); await page.waitForSelector('#why'); same([(await after())[0], await page.isVisible('#why')], ['panel-filaments', true]);
    },
    'sections of different sizes come back, and taking a size back is no change': async ({ visit }) => {
      let page = await visit(); const width = page => page.locator('.sizes input').first(), said = page => page.locator('#insideNote').textContent();
      await preset(page, 'parts'); await ready(page); const equal = await parts(page); await tab(page, 'inside'); await page.click('[data-id="s1,0"]'); await width(page).fill('60'); await page.click('[data-side=back]'); await page.click('[data-side=right]');
      const files = await parts(page), note = await said(page); ok(files['box.stl'] !== equal['box.stl']); match(note, /^17 sections of different sizes/);
      await save(page, 'Uneven'); await saved(page, 'Uneven'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), files); same(await said(page), note);
      await tab(page, 'inside'); await page.click('[data-id="s0,0"]'); await width(page).fill('30'); await width(page).fill(''); await page.click('[data-id="s4,3"]'); await page.click('[data-side=left]'); await page.click('[data-split]');
      await leave(page, 'parts'); await isNamed(page, 'Small parts box'); same(await parts(page), equal); // nothing to ask about
      await openRow(page, 'Uneven'); await isNamed(page, 'Uneven'); same(await parts(page), files);
      // A size that will not do is marked, and the reason is read with it.
      await tab(page, 'inside'); await page.click('[data-id="s0,0"]'); await width(page).fill('8'); await page.waitForSelector('#why'); same(await page.locator('.sizes input').evaluateAll(all => all.map(f => [f.getAttribute('aria-describedby'), f.getAttribute('aria-invalid')])), [['why', 'true'], [null, null]]);
      await page.click('[data-equal]'); same(await parts(page), equal); await leave(page, 'plain'); match(await question(page), /Uneven/);
    },
    'a box measured by section follows from its sections, and comes back': async ({ visit }) => {
      let page = await visit(); const field = (page, name) => page.getByLabel(name, { exact: true }), note = page => page.textContent('#sizeNote'), measure = (page, way) => page.selectOption('#sizeBy', way);
      const outside = async (page, size) => { await ready(page); ok(await note(page) === `The outside of its walls is ${size} mm.`, `${await note(page)} is not ${size}`); };
      await preset(page, 'parts'); const files = await parts(page); for (const way of ['section', 'inside', 'section', 'outside']) { await measure(page, way); if (way !== 'inside') same(await parts(page), files, way); }
      await leave(page, 'plain'); await isNamed(page, 'Plain box'); // nothing to ask about
      await measure(page, 'section'); await outside(page, '140 × 90 × 60');
      await page.click('#panel-box [data-go=inside]'); await page.check('#dividers'); await page.fill('#columns', '2'); await page.fill('#rows', '1'); await tab(page, 'box');
      await field(page, 'Width of column 1 (mm)').fill('67'); await field(page, 'Width of column 2 (mm)').fill('67'); await page.locator('#sectionSizes input').nth(2).fill('93'); await page.fill('#height', '30');
      await outside(page, '144 × 101 × 34'); // 67 + 2 + 67 and 93, with walls of 4 mm, and a floor of 4 mm
      await tab(page, 'lid'); await page.check('#lid'); await outside(page, '144 × 101 × 37'); await tab(page, 'inside'); await page.fill('#columns', '3'); await outside(page, '213 × 101 × 37'); await tab(page, 'box');
      same(await page.locator('#sectionSizes input').evaluateAll(all => all.map(f => f.value)), ['67', '67', '67', '93']);
      const box = await parts(page), again = async () => { same(await parts(page), box); same(await page.inputValue('#sizeBy'), 'section'); await outside(page, '213 × 101 × 37'); };
      await save(page, 'Decks'); await saved(page, 'Decks'); await page.close(); page = await visit(); await page.click('#carryOn'); await again();
      await leave(page, 'plain'); await isNamed(page, 'Plain box'); await ready(page); await openRow(page, 'Decks'); await isNamed(page, 'Decks'); await again();
      // One without a size is refused beside its fields, and so is a box that is too wide.
      const second = field(page, 'Width of column 2 (mm)'), marks = () => page.locator('#sectionSizes [aria-describedby=why][aria-invalid=true]').count();
      await second.fill(''); await page.waitForSelector('#why'); same([await page.textContent('#why'), await marks()], ['Column 2 needs a width of at least 12 mm.', 1]);
      await second.fill('300'); await page.waitForFunction(() => /come to 446 mm, but the box can be at most 400 mm wide/.test(document.querySelector('#why')?.textContent)); same(await marks(), 3); await second.fill('67'); await again();
    },
    'a box measured by section and back is the design that was there, automatic columns included': async ({ visit }) => {
      const page = await visit(), measure = way => page.selectOption('#sizeBy', way), lists = () => page.evaluate(() => { const { columnWidths, rowDepths, width } = JSON.parse(localStorage['pen-holder-maker']).set; return [columnWidths, rowDepths, width]; });
      await preset(page, 'plain'); await tab(page, 'inside'); await page.check('#dividers'); await page.fill('#columns', '3'); await page.fill('#rows', '1'); await page.click('[data-id="s0,0"]'); await page.locator('.sizes input').first().fill('67');
      await ready(page); await save(page, 'One wide'); await saved(page, 'One wide'); await tab(page, 'box');
      for (const way of ['section', 'outside', 'inside', 'section', 'inside', 'outside']) { await measure(way); await ready(page); } same(await lists(), [[67], [], 140]);
      await leave(page, 'tidy'); await isNamed(page, 'Desk tidy'); await openRow(page, 'One wide'); await isNamed(page, 'One wide'); await tab(page, 'box'); // which asked nothing, as nothing had changed
      await measure('section'); await page.click('#panel-box summary'); await page.fill('#wall', '5'); await measure('outside'); await page.fill('#width', '200'); await ready(page); same(await lists(), [[67], [], 200]);
      await measure('section'); await page.locator('#sectionSizes input').nth(1).fill('30'); await measure('outside'); await page.fill('#width', '210'); await page.waitForSelector('#why'); same((await lists())[0].slice(0, 2), [67, 30]); // every one is set now
      // A size that was typed is not forgotten either, though its column is out of use by then: the box is not divided, or has fewer columns.
      for (const [column, control, value, expected] of [[0, '#dividers', false, [[null, 30.5, 30.5], [], 123]], [0, '#columns', '1', [[null, 30.5], [], 58]], [2, '#columns', '2', [[67, 30.5, 50], [], 107.5]]]) {
        await openRow(page, 'One wide'); await answer(page, 'Open without saving'); await isNamed(page, 'One wide'); await tab(page, 'box'); await measure('section');
        await page.locator('#sectionSizes input').nth(column).fill('50'); await tab(page, 'inside'); await (value ? page.fill(control, value) : page.uncheck(control)); await tab(page, 'box'); await measure('outside'); same(await lists(), expected);
      }
    },
    'finger cutouts come back, and taking one off again is no change': async ({ visit }) => {
      let page = await visit(); const pick = id => page.click(`[data-id="${id}"]`), cutout = () => page.locator('[data-have=cutouts] input'), name = id => page.getAttribute(`[data-id="${id}"]`, 'aria-label'), kept = async () => (await last(page)).set.cutouts;
      await preset(page, 'pens'); await ready(page); const without = await parts(page); await tab(page, 'inside'); ok(await page.isHidden('#cutoutWidth'));
      for (const id of ['back1', 'x1,1', 'left0']) { await pick(id); await cutout().check(); } match(await name('back1'), /^Back wall at column 2, with a finger cutout$/); await set(page, 'cutoutWidth', 22);
      const files = await parts(page); same(Object.keys(files).filter(f => files[f] !== without[f]), ['box.stl']);
      await save(page, 'Cut'); await saved(page, 'Cut'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), files); same(await kept(), ['back1', 'left0', 'x1,1']);
      // By keyboard, and back as it was.
      await tab(page, 'inside'); await pick('back1'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await cutout().focus(); await page.keyboard.press('Space'); ok(await cutout().isChecked()); await page.keyboard.press('Space');
      await leave(page, 'pens'); await isNamed(page, 'Pen holder'); same(await parts(page), without); // nothing to ask about
      await openRow(page, 'Cut'); await isNamed(page, 'Cut'); same(await parts(page), files);
      // A wall with a faceplate cannot have one and says why, one that is not there now is kept, and a lid does not go with one in the left wall.
      await tab(page, 'inside'); await pick('front0'); await cutout().focus(); await page.keyboard.press('Space'); ok(!await cutout().isChecked()); match(await page.locator('#' + await cutout().getAttribute('aria-describedby')).textContent(), /has a faceplate/); match(await name('front0'), /cannot have/);
      await set(page, 'columns', 1); await ready(page); match(await page.locator('#cutoutNote').textContent(), /2 cutouts are left out/); await set(page, 'columns', 4); same(await parts(page), files);
      await tab(page, 'lid'); await page.click('#lid'); await page.waitForSelector('#why'); match(await page.locator('#why').textContent(), /^The back and left walls hold the lid/); await tab(page, 'inside'); match(await name('left0'), /with a finger cutout, needs a change$/);
      for (const id of ['left0', 'back1']) { await pick(id); same(await cutout().getAttribute('aria-invalid'), 'true'); await cutout().uncheck(); } await ready(page); same(await kept(), ['x1,1']);
      // A wall at fault is red also while it is picked, and a section that is picked can be read with the pointer on it.
      const colour = (selector, what = 'backgroundColor') => page.locator(selector).evaluate((e, what) => getComputedStyle(e)[what], what);
      await pick('x1,1'); const blue = await colour('[data-id="x1,1"]>span'); await set(page, 'cutoutDepth', 300); await page.waitForSelector('#why'); const red = await colour('[data-id="x1,1"]>span'); ok(red !== blue); same(await colour('[data-id="x1,1"]>span', 'outlineColor'), blue); await pick('x1,1'); same(await colour('[data-id="x1,1"]>span'), red);
      await pick('s0,0'); same(await colour('[data-id="s0,0"]'), blue); await set(page, 'cutoutDepth', 20); await ready(page);
      // One open space stays picked and has no size of its own, and the keyboard gets to it and to the walls.
      const only = async () => { same(await page.locator('#panel-inside .plan [aria-pressed=true]').evaluateAll(all => all.map(b => b.dataset.id)), ['s0,0']); same(await page.locator('#panel-inside .plan [tabindex="0"]').evaluateAll(all => all.map(b => b.dataset.id)), ['s0,0']); same(await page.locator('#panel-inside .picked > :not([hidden])').evaluateAll(all => all.map(e => e.dataset.have || e.localName)), ['h3', 'floorHoles', 'liftingFloors']); };
      await pick('s0,0'); await pick('s0,0'); await page.uncheck('#dividers'); await only(); await pick('s0,0'); match(await page.locator('#plan > p').textContent(), /Pick a section to give it a hole in the floor or put a lifting floor in it, or a wall to give it a finger cutout\.$/); await page.check('#dividers'); match(await page.locator('#plan > p').textContent(), /, or a wall or divider to give/);
      await pick('s0,0'); await set(page, 'columns', 1); await set(page, 'rows', 1); await only(); await page.focus('.plan [tabindex="0"]'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); ok(await page.isVisible('[data-have=cutouts]'));
      // By section, one that is too wide leads to the sizes of the sections, as the box has no width to type in.
      await tab(page, 'lid'); await page.uncheck('#lid'); await tab(page, 'box'); await page.selectOption('#sizeBy', 'section'); await tab(page, 'inside'); ok(await page.isHidden('.picked [data-go]')); await cutout().check(); await set(page, 'cutoutWidth', 200);
      await page.waitForSelector('#why'); match(await page.locator('#why').textContent(), /make the section at least 206 mm wide under Box dimensions, or take this one off\.$/); await tab(page, 'box'); await page.locator('#sectionSizes input').first().fill('206'); await ready(page);
    },
    'holes in the floor come back, and taking one off again is no change': async ({ visit }) => {
      let page = await visit(); const pick = id => page.click(`[data-id="${id}"]`), hole = () => page.locator('[data-have=floorHoles] input'), name = id => page.getAttribute(`[data-id="${id}"]`, 'aria-label'), kept = async () => (await last(page)).set.floorHoles, about = async () => page.locator('#' + await hole().getAttribute('aria-describedby')).textContent();
      await preset(page, 'pens'); await ready(page); const without = await parts(page); await tab(page, 'inside'); ok(await page.isHidden('#floorHoleWidth'));
      for (const id of ['s3,1', 's1,0']) { await pick(id); await hole().check(); } match(await name('s3,1'), /^Column 4, row 2, .* mm, with a hole in the floor$/); await set(page, 'floorHoleWidth', 20);
      const files = await parts(page); same(Object.keys(files).filter(f => files[f] !== without[f]), ['box.stl']);
      await save(page, 'Holed'); await saved(page, 'Holed'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), files); same(await kept(), ['s1,0', 's3,1']);
      // By keyboard, and back as it was.
      await tab(page, 'inside'); await pick('s1,0'); await page.keyboard.press('End'); await page.keyboard.press('Enter'); await hole().focus(); await page.keyboard.press('Space'); ok(await hole().isChecked()); same(await kept(), ['s1,0', 's3,0', 's3,1']); await page.keyboard.press('Space');
      await leave(page, 'pens'); await isNamed(page, 'Pen holder'); same(await parts(page), without); // nothing to ask about
      await openRow(page, 'Holed'); await isNamed(page, 'Holed'); same(await parts(page), files);
      // One whose section is not there now is kept.
      await tab(page, 'inside'); await set(page, 'columns', 1); await ready(page); match(await page.locator('#floorHoleNote').textContent(), /2 holes are left out/); await set(page, 'columns', 4); same(await parts(page), files);
      // One that is too large is refused, and so is one in a raised section, which can only be taken off.
      await set(page, 'floorHoleWidth', 40); await page.waitForSelector('#why'); match(await page.locator('#why').textContent(), /^2 holes leave less than 3 mm/); match(await name('s1,0'), /with a hole in the floor, needs a change$/); await set(page, 'floorHoleWidth', 20); await ready(page);
      await set(page, 'raise', 10); await page.waitForSelector('#why'); match(await page.locator('#why').textContent(), /^The front row is raised/); await pick('s1,0'); same(await hole().getAttribute('aria-invalid'), 'true'); await hole().uncheck(); await ready(page); same(await kept(), ['s3,1']);
      await hole().focus(); await page.keyboard.press('Space'); ok(!await hole().isChecked()); match(await about(), /raised/); match(await name('s1,0'), /cannot have a hole in the floor$/);
      // The only section there is can have one too, also by keyboard.
      await page.click('#dividers'); await page.focus('.plan [tabindex="0"]'); if (await page.locator('.plan [aria-pressed=true]').count()) await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await hole().check(); await ready(page); same(await kept(), ['s0,0', 's3,1']); match(await name('s0,0'), /^One open space, .* with a hole in the floor$/);
      // One at fault is red also while its section is picked. By section, it leads to the sizes of the sections, as the box has no width to type in.
      const disc = () => page.locator('[data-id="s0,0"]>i').evaluate(e => getComputedStyle(e).backgroundColor), blue = await disc(); await tab(page, 'box'); await page.selectOption('#sizeBy', 'section'); await tab(page, 'inside'); await set(page, 'floorHoleWidth', 100);
      await page.waitForSelector('#why'); const text = await page.locator('#why').textContent(); match(text, /^The hole leaves less than 3 mm of floor on each side\. .*make the section at least 106 mm deep under Box dimensions, or take this one off\.$/); ok(!/give the box/.test(text)); ok(await disc() !== blue);
      await page.click('.picked [data-go]'); await page.locator('#sectionSizes input').last().fill('106'); await ready(page);
    },
    'a box started from an item is one like any other': async ({ visit }) => {
      let page = await visit(); const count = page => page.locator('#itemCount input'), go = page => page.click('#itemCount button'), item = (page, id, n) => page.check(`#itemList [value=${id}]`).then(() => count(page).fill(String(n)));
      const text = (page, id) => page.textContent('#' + id), of = async (page, id, n) => { await item(page, id, n); await go(page); };
      // By keyboard: the list, how many, and Enter.
      ok(await page.isHidden('#itemCount')); same(await page.getByRole('radiogroup', { name: 'Start from what it will hold' }).getByRole('radio').count(), 6);
      await page.focus('#itemList [value=cards]'); await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown'); match(await text(page, 'itemAssumes'), /66 × 91 mm/); await page.keyboard.press('ArrowUp'); match(await text(page, 'itemAssumes'), /63\.5 × 89 mm/); same(await page.locator('#itemList :checked').inputValue(), 'cards');
      await page.keyboard.press('Tab'); same(await page.getByLabel('How many decks, from 1 to 6').inputValue(), '2'); await page.keyboard.type('4'); match(await text(page, 'itemResult'), /4 sections, in a box of 143 × 194 × 24 mm/);
      // A number that will not do is refused once it is meant, and not while it is typed.
      await count(page).fill('12'); ok(!await page.locator('#whyItem').count()); ok(await page.isHidden('#itemResult')); await page.keyboard.press('Enter'); same([await text(page, 'whyItem'), await count(page).getAttribute('aria-describedby'), await page.isVisible('#start')], ['Choose a whole number from 1 to 6.', 'whyItem', true]);
      for (const wrong of ['', '2.5', '0']) { await count(page).fill(wrong); ok(await page.isVisible('#whyItem'), wrong); } await count(page).fill('4'); ok(!await page.locator('#whyItem').count()); same(await count(page).getAttribute('aria-invalid'), null);
      await page.keyboard.press('Enter'); await isNamed(page, 'Playing cards'); const cards = await parts(page), { set: made } = await last(page); same([made.sizeBy, made.columnWidths, made.rowDepths, made.height, made.floorHoles.length, made.cutouts], ['section', [66.5, 66.5], [92, 92], 20, 4, ['front0', 'front1', 'y0,0', 'y1,0']]); same(await said(page), '');
      // The plan writes the size of a section clear of the hole in it.
      const written = () => page.locator('.plan button.cut:not(.edge)').evaluateAll(all => all.map(b => { const [text, disc, all] = [...b.children, b].map(e => e.getBoundingClientRect()); return !text.height ? 'nowhere' : text.top >= disc.bottom && text.bottom <= all.bottom ? 'below' : text.left >= disc.right && text.right <= all.right ? 'beside' : 'over it'; }));
      await tab(page, 'inside'); same(await written(), ['below', 'below', 'below', 'below']);
      await page.click('#again'); await of(page, 'index', 2); await isNamed(page, 'Index cards'); await page.locator('#sectionSizes input').first().fill('150'); await page.locator('#sectionSizes input').nth(1).fill('20'); // a low, wide section
      await tab(page, 'inside'); await page.click('[data-id="s0,0"]'); await page.check('[data-have=floorHoles] input'); await set(page, 'floorHoleWidth', 14); await ready(page); same(await written(), ['beside']);
      // The reason moves nothing, so a click that leaves the field gets where it was meant to.
      await page.click('#again'); await item(page, 'cards', 12); const { x, y } = await page.locator('#presets button').last().boundingBox(); await page.mouse.click(x + 40, y + 2); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box');
      // Leaving it as it is asks nothing. Once it is changed, it does, and the choice on the start screen is still there.
      await page.click('#again'); await page.evaluate(() => { window.told = 0; new MutationObserver(all => { if (all.some(m => m.addedNodes.length)) window.told++; }).observe(document.querySelector('#told'), { childList: true }); });
      await of(page, 'pens', 24); await isNamed(page, 'Pens and pencils'); await page.waitForFunction(() => window.told === 2); await ready(page); match(await said(page), /a lid would not close over them.* usable height at least 191 mm/); // put there again once it is in sight, or it would not be read out
      await tab(page, 'lid'); ok(await page.isVisible('#told'));
      await tab(page, 'box'); await set(page, 'height', 90); const pens = await parts(page); await page.click('#again'); same(await count(page).inputValue(), '24'); await of(page, 'cards', 4); match(await question(page), /“Pens and pencils”/); await answer(page, 'Cancel'); ok(await page.isVisible('#start'));
      await go(page); await answer(page, 'Open without saving'); await isNamed(page, 'Playing cards'); same(await parts(page), cards); same(await said(page), '');
      await openRow(page, 'The box before this one (Pens and pencils)'); await isNamed(page, 'Pens and pencils'); same(await parts(page), pens);
      // It is saved and comes back like any other, with a lid too.
      await leave(page, 'plain'); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box'); await page.click('#again'); await of(page, 'small', 7); await isNamed(page, 'Small loose items'); await tab(page, 'lid'); await page.check('#lid'); const small = await parts(page); same(Object.keys(small).length, 3);
      await save(page, 'Screws'); await saved(page, 'Screws'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), small); await leave(page, 'plain'); await isNamed(page, 'Plain box'); await openRow(page, 'Screws'); await isNamed(page, 'Screws'); same(await parts(page), small);
    },
    'removable dividers come back, and keeping one fixed again is no change': async ({ visit }) => {
      let page = await visit(); const pick = id => page.click(`[data-id="${id}"]`), loose = () => page.locator('[data-have=looseDividers] input'), name = id => page.getAttribute(`[data-id="${id}"]`, 'aria-label'), kept = async () => (await last(page)).set.looseDividers, why = () => page.locator('#why').textContent(), files = list => Object.keys(list).filter(f => /divider/.test(f));
      await preset(page, 'pens'); await ready(page); const without = await parts(page); await tab(page, 'inside'); ok(await page.isHidden('#spareSlots')); await pick('back0'); ok(await page.isHidden('[data-have=looseDividers]')); // no wall can be taken out
      for (const id of ['x2,1', 'x0,0']) { await pick(id); await loose().check(); } match(await name('x2,1'), /^Divider between columns 3 and 4 at row 2, removable$/); const all = await parts(page); same(files(all), ['box-divider.stl']); ok(all['box.stl'] !== without['box.stl']);
      match(await page.locator('#parts').textContent(), /Removable divider.*Print 2/); match(await page.locator('#facts').textContent(), /g for the removable dividers\.$/);
      // Extra slots change the box and not the divider. A divider that would meet a removable one cannot be removable.
      await page.click('#panel-inside details summary'); await set(page, 'divider', 3); await page.check('#spareSlots'); const spare = await parts(page); match(await page.locator('#looseNote').textContent(), /give 10 more places/); await set(page, 'slotSpacing', 12); const closer = await parts(page); ok(spare['box.stl'] !== closer['box.stl']); same(spare['box-divider.stl'], closer['box-divider.stl']);
      await pick('y0,0'); await loose().focus(); await page.keyboard.press('Space'); ok(!await loose().isChecked()); match(await page.locator('#' + await loose().getAttribute('aria-describedby')).textContent(), /^This divider ends at a removable one/); match(await name('y0,0'), /cannot be removable$/);
      await save(page, 'Loose'); await saved(page, 'Loose'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), closer); same(await kept(), ['x0,0', 'x2,1']);
      // By keyboard, and back as it was.
      await tab(page, 'inside'); await pick('x0,0'); await loose().focus(); await page.keyboard.press('Space'); ok(!await loose().isChecked()); await ready(page); same(await kept(), ['x2,1']); await page.keyboard.press('Space'); same(await parts(page), closer);
      await leave(page, 'pens'); await isNamed(page, 'Pen holder'); same(await parts(page), without); await openRow(page, 'Loose'); await isNamed(page, 'Loose'); same(await parts(page), closer);
      // One whose place is not there now is kept.
      await tab(page, 'inside'); await set(page, 'columns', 1); await ready(page); match(await page.locator('#insideNote').textContent(), /^2 sections/); same(await page.locator('#looseNote').textContent(), '2 removable dividers are left out, as their places are not there now.'); ok(await page.isVisible('[data-when=looseDividers]')); await set(page, 'columns', 2); await ready(page); match(await page.locator('#looseNote').textContent(), /One removable divider is left out/); await set(page, 'columns', 4); same(await parts(page), closer);
      // Slots that leave too little are refused, and the switches that would help are marked.
      await page.click('#panel-inside details summary'); await set(page, 'divider', 2); await page.waitForSelector('#why'); match(await why(), /^With slots for removable dividers on both sides/); match(await name('x0,0'), /, removable, needs a change$/); await pick('x0,0'); same(await loose().getAttribute('aria-invalid'), 'true'); same(await page.locator('[data-have=cutouts] input').getAttribute('aria-invalid'), null);
      await page.uncheck('#spareSlots'); await ready(page); await tab(page, 'box'); await page.click('#panel-box details summary'); await set(page, 'wall', 1); await page.waitForSelector('#why'); match(await why(), /The outer walls must be at least 1\.9 mm thick, and are 1 mm/); await set(page, 'wall', 1.9); await ready(page);
      // With all of them out of use there is no fit test, so the settings for it are not shown.
      await leave(page, 'plain'); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box'); await tab(page, 'inside'); await page.check('#dividers'); await ready(page); await pick('x0,0'); await loose().check(); const fit = async () => { const list = await parts(page); return [await page.locator('section[data-when=joins]').getAttribute('hidden') === null, Object.keys(list).some(f => /fit/.test(f))]; };
      same(await fit(), [true, true]); await set(page, 'columns', 1); await ready(page); same(await fit(), [false, false]); match(await page.locator('#looseNote').textContent(), /^One removable divider is left out/);
    },
    'lifting floors come back, and taking one off again is no change': async ({ visit }) => {
      let page = await visit(); const pick = async id => { if (await page.getAttribute(`[data-id="${id}"]`, 'aria-pressed') !== 'true') await page.click(`[data-id="${id}"]`); }, lift = () => page.locator('[data-have=liftingFloors] input'), name = id => page.getAttribute(`[data-id="${id}"]`, 'aria-label'), kept = async () => (await last(page)).set.liftingFloors, why = () => page.locator('#why').textContent(), about = async () => page.locator('#' + await lift().getAttribute('aria-describedby')).textContent(), files = list => Object.keys(list).filter(f => /lifting/.test(f));
      await preset(page, 'tidy'); await ready(page); await tab(page, 'inside'); await page.uncheck('#dividers'); await ready(page); const whole = await parts(page); ok(await page.isHidden('#liftNote')); const [, wide, deep] = /, ([\d.]+) × ([\d.]+) mm/.exec(await name('s0,0'));
      // The whole box, by keyboard. What it leaves is said beside its switch. The box itself stays as it was.
      await page.focus('.plan [tabindex="0"]'); if (!await page.locator('.plan [aria-pressed=true]').count()) await page.keyboard.press('Enter'); await lift().focus(); await page.keyboard.press('Space'); ok(await lift().isChecked()); const lifted = await parts(page);
      same([files(lifted), Object.keys(whole).filter(f => lifted[f] !== whole[f] && !/fit-test/.test(f))], [['box-lifting-floor.stl'], []]); const [, high, between, along] = /^It leaves ([\d.]+) mm of height, and ([\d.]+) × ([\d.]+) mm between its tabs for things to lie flat\. Each tab stands 15 mm clear of its wall/.exec(await about()).map(Number), thick = Math.max(2, Math.ceil((1 + (high - 1) / 40) * 5 - 1e-6) / 5); same(along, Number(deep)); ok(Math.abs(wide - 2 * (15 + 0.5 + thick + 2) - between) < 0.02, `${wide}, ${thick}, ${between}`); // less the foot of each
      match(await name('s0,0'), /^One open space, .* with a lifting floor$/);
      ok(await page.isVisible('#liftNote')); match(await page.locator('#parts').textContent(), /Lifting floor/); match(await page.locator('#facts').textContent(), /g for the lifting floor\.$/);
      await save(page, 'Lifted'); await saved(page, 'Lifted'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), lifted); same(await kept(), ['s0,0']);
      await tab(page, 'inside'); await pick('s0,0'); await lift().uncheck(); await ready(page); same(await parts(page), whole); same(await kept(), []); await lift().check(); same(await parts(page), lifted);
      // Sections that are too narrow are refused, until their tabs stand against a cutout.
      await leave(page, 'pens'); await isNamed(page, 'Pen holder'); await ready(page); await tab(page, 'inside'); await pick('s0,0'); await lift().check(); await page.waitForSelector('#why');
      match(await why(), /^The lifting floor in column 1, front row, does not fit\. .* take this one off\.$/); match(await name('s0,0'), /with a lifting floor, needs a change$/); same(await lift().getAttribute('aria-invalid'), 'true');
      const [, side] = /finger cutouts? (on the left|on the right|in front)/.exec(await why()); await pick({ 'on the left': 'left0', 'on the right': 'y0,0', 'in front': 'front0' }[side]); await page.locator('[data-have=cutouts] input').check(); await ready(page); await pick('s0,0'); match(await about(), /right against its wall, and a finger reaches it through the cutout/); same(files(await parts(page)), ['box-lifting-floor.stl']);
      // One whose section is not there now is kept.
      await lift().uncheck(); await set(page, 'columns', 2); await ready(page); await pick('s1,1'); await lift().check(); await ready(page); await set(page, 'columns', 1); await ready(page); match(await page.locator('#liftNote').textContent(), /^One lifting floor is left out, as its section is not there now\.$/); same(await kept(), ['s1,1']);
    },
    'a tray comes back with its own sections, and taking it out again is no change': async ({ visit }) => {
      let page = await visit(); const why = () => page.locator('#why').textContent(), text = id => page.locator('#' + id).textContent(), pick = id => page.click(`#trayPlan [data-id="${id}"]`);
      await preset(page, 'tidy'); await ready(page); const without = await parts(page), inside = await text('insideNote'); await tab(page, 'tray'); ok(await page.isHidden('#trayDepth')); ok(await page.isHidden('#trayPlan'));
      await page.check('#tray'); await page.waitForSelector('#why'); match(await why(), /^The tray would tip on the dividers .* Rest it on a ledge or do without the tray\.$/); await page.selectOption('#trayRest', 'ledge'); await ready(page); await page.uncheck('#tray'); match(await text('trayNote'), /The ledge they rest on makes the space for the sections 6 mm narrower\.$/); await page.check('#tray'); await ready(page); match(await text('trayNote'), /^There is [\d.]+ mm of height left under the tray\./); match(await text('restNote'), /^The ledge runs along the left and the right wall, 3 mm wide .* It makes the space for the sections 6 mm narrower\./); match(await text('facts'), /g for the tray\.$/); match(await text('sum-tray'), /^20 mm deep, 2 sections$/); ok(await text('insideNote') !== inside);
      // Its own plan, by keyboard. The plan of the inside stays as it was.
      await set(page, 'trayColumns', 3); await page.focus('#trayPlan [tabindex="0"]'); await page.keyboard.press('Enter'); same(await page.locator('#trayPlan [aria-pressed=true]').count(), 1); same(await page.locator('#plan [aria-pressed=true]').count(), 0); match(await page.getAttribute('#trayPlan [data-id="s0,0"]', 'aria-label'), /, beside a finger hold$/); same(await page.locator('#trayPlan .edge').count(), 0);
      await page.locator('#trayPlan .sizes input').first().fill('45'); await ready(page); await pick('s1,0'); await page.click('#trayPlanMore [data-side=right]'); await ready(page); const lists = ({ set: { trays: [t], columnWidths, mergedSections } }) => [t.trayColumnWidths, t.trayMergedSections, columnWidths, mergedSections];
      same(lists(await last(page)), [[45], [[1, 0, 2, 1]], [], []]); const made = await parts(page); ok('box-tray.stl' in made && 'box-fit-test.stl' in made);
      await save(page, 'Tray'); await saved(page, 'Tray'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), made); same(lists(await last(page)), [[45], [[1, 0, 2, 1]], [], []]);
      await tab(page, 'tray'); await page.uncheck('#tray'); await ready(page); same(await parts(page), without); await page.check('#tray'); same(await parts(page), made);
      // What is wrong with it is said beside it, and what it takes from the box as well.
      await page.click('#trayPlanMore [data-equal]'); await set(page, 'trayColumns', 9); await page.waitForSelector('#why'); match(await why(), /^The finger holds of the tray leave too little/); same(await page.getAttribute('#trayColumns', 'aria-invalid'), 'true'); match(await page.getAttribute('#trayPlan [data-id="s0,0"]', 'aria-label'), /needs a change$/); same(await page.locator('#plan .bad').count(), 0);
      await set(page, 'trayColumns', 2); await ready(page); await page.uncheck('#tray'); await ready(page); await tab(page, 'inside'); await page.check('#dividers'); await set(page, 'rows', 1); await set(page, 'columns', 2); await page.click('#plan [data-id="s0,0"]'); await page.locator('#plan .sizes input').first().fill('12'); await page.click('#plan [data-id="s1,0"]');
      const wide = Number(/([\d.]+) × /.exec(await page.locator('#plan h3 .small').textContent())[1]); await page.locator('#plan .sizes input').first().fill(String(wide)); await ready(page); await tab(page, 'tray'); await page.check('#tray'); await page.waitForSelector('#why'); match(await why(), /The tray takes some of the room, so you could also do without it/); ok(await page.locator('#panel-tray #why').count() === 1);
      await page.uncheck('#tray'); await ready(page);
    },
    // What was asked for: a box for 48 kinds of charms.
    'four trays of twelve sections take a few steps, and each can be changed by itself': async ({ visit }) => {
      let page = await visit(); const rows = () => page.locator('#trayList button').allInnerTexts().then(all => all.map(text => text.replace(/\s+/g, ' '))), text = id => page.locator('#' + id).textContent(), row = n => page.click(`#trayList button:nth-child(${n})`), trays = async () => (await last(page)).set.trays, keys = () => page.locator('[data-get^=tray]').evaluateAll(all => all.map(b => b.dataset.get));
      await preset(page, 'pens'); await ready(page); await tab(page, 'tray'); await page.check('#tray'); await set(page, 'trayColumns', 4); await set(page, 'trayRows', 3); for (let i = 0; i < 3; i++) await page.click('#addTray'); await ready(page);
      same(await rows(), [1, 2, 3, 4].map(n => `Tray ${n} 20 mm deep, 12 sections`)); same(await text('sum-tray'), '4 trays, 12 sections each'); match(await page.locator('#parts').innerText(), /Lift-out tray\n.*\n.*Print 4/); same(await keys(), ['tray-0']); match(await text('whichTray'), /^Tray 4 of 4$/); match(await text('trayNote'), /^There is 8\.6 mm of height left under the trays\. The trays take 86\.4 mm/); match(await text('traySizes'), /^12 sections, each [\d.]+ × [\d.]+ mm\. The finger holds take part of 6 of them\.$/);
      // One is changed, moved up by the keyboard and copied to all.
      await set(page, 'trayDepth', 12); await ready(page); same(await keys(), ['tray-0', 'tray-3']); match(await page.locator('#parts').innerText(), /Lift-out trays 1, 2 and 3\n/);
      await page.focus('#raiseTray'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await ready(page); same((await trays()).map(t => t.trayDepth), [20, 12, 20, 20]); match(await text('whichTray'), /^Tray 2 of 4$/); same(await page.evaluate(() => document.activeElement.id), 'raiseTray');
      await row(1); same(await page.inputValue('#trayDepth'), '20'); same(await page.locator('#trayList [aria-pressed=true]').count(), 1); await row(2); same(await page.inputValue('#trayDepth'), '12');
      await save(page, 'Charms'); await saved(page, 'Charms'); const made = await parts(page); same(Object.keys(made).filter(name => /tray/.test(name)), ['box-tray-1.stl', 'box-tray-2.stl']); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), made); same((await trays()).map(t => [t.trayDepth, t.trayColumns, t.trayRows]), [[20, 4, 3], [12, 4, 3], [20, 4, 3], [20, 4, 3]]);
      // What is wrong with another one is said beside the list, and leads to it.
      await tab(page, 'tray'); await row(3); await set(page, 'trayRows', 1); await set(page, 'trayColumns', 9); await page.waitForSelector('#why'); await row(1); ok(await page.locator('#trayList + #why, #why + #trayList').count() || await page.locator('#why').isVisible()); match(await text('why'), /^The finger holds of tray 3 leave/); match(await page.getAttribute('#trayList button:nth-child(3)', 'aria-label'), /^Tray 3, .*, needs a change$/); same(await page.locator('#trayPlan .bad').count(), 0); same(await page.getAttribute('#trayColumns', 'aria-invalid'), null);
      await row(2); await page.focus('#sameTrays'); await page.keyboard.press('Enter'); await ready(page); same(new Set((await trays()).map(t => JSON.stringify(t))).size, 1); ok(await page.isHidden('#sameTrays')); same(await text('alikeNow'), 'All trays are alike now.'); same(await page.evaluate(() => [...document.querySelectorAll('#trayList button')].indexOf(document.activeElement)), 1);
      // The walls of all follow the deepest.
      await set(page, 'trayDepth', 50); ok(/because of the deepest one/.test(await text('traySizes')), await text('traySizes')); await set(page, 'trayDepth', 12); ok(!/because/.test(await text('traySizes')));
      // Too many for the box is refused, and there are never more than ten.
      for (let i = 0; i < 8; i++) await page.click('#addTray', { force: true }); same((await rows()).length, 10); same(await page.getAttribute('#addTray', 'aria-disabled'), 'true'); await page.waitForSelector('#why'); match(await text('why'), /^The trays leave .* do without the trays\.$/);
      for (let i = 0; i < 12; i++) await page.click('#dropTray', { force: true }); await ready(page); same((await rows()).length, 1); same(await page.getAttribute('#dropTray', 'aria-disabled'), 'true'); match(await text('whichTray'), /^The tray$/);
      // A number that makes no sense is not worked with.
      for (const [id, v] of [['trayDepth', ''], ['trayDepth', 1e9], ['trayDepth', -5]]) { await set(page, id, v); await page.waitForSelector('#why'); match(await text('trayNote'), /^How much height is left follows/); ok(!/NaN|-\d|undefined/.test(await page.locator('#panel-tray').innerText().then(t => t.replace(/[^]*Trays/, ''))), String(v)); ok(!/NaN|high/.test(await text('insideNote')), await text('insideNote')); }
    },
    'what would bring a tray within reach is named only if it does': async ({ visit }) => {
      const page = await visit(), text = id => page.locator('#' + id).textContent(), add = async n => { for (let i = 0; i < n; i++) await page.click('#addTray'); };
      await preset(page, 'plain'); await ready(page); await tab(page, 'box'); await set(page, 'height', 100); await tab(page, 'tray'); await page.check('#tray'); await ready(page); same(await text('reachNote'), '');
      await tab(page, 'box'); await set(page, 'height', 120); await tab(page, 'tray'); await ready(page); match(await text('reachNote'), /are 94\.4 mm down, .* A lower box, a ledge or 90 mm/);
      await tab(page, 'box'); await set(page, 'height', 200); await tab(page, 'tray'); await add(4); await ready(page); match(await text('reachNote'), /tip the box to get it out\. Fewer or lower trays on a ledge or 90 mm of room both ways inside would bring it within reach\.$/);
      await page.selectOption('#trayRest', 'ledge'); await ready(page); match(await text('reachNote'), /87\.4 mm down, .* Fewer or lower trays or 90 mm/); await page.click('#dropTray'); await ready(page); same(await text('reachNote'), '');
    },
    'the note about the recesses gives their size only once there is one': async ({ visit }) => {
      const page = await visit(), note = () => page.locator('#recessNote').textContent(); await preset(page, 'plain'); await ready(page); await page.check('#recesses'); await ready(page); match(await note(), /made 10\.3 mm wide and 1\.1 mm deep/);
      for (const id of ['recessWidth', 'recessDepth']) { const was = await page.inputValue('#' + id); await set(page, id, ''); same(await note(), '', id); await page.waitForSelector('#why'); await set(page, id, was); }
      await ready(page); match(await note(), /made 10\.3 mm wide and 1\.1 mm deep/);
    },
    'recesses that do not fit are refused beside their own settings, and what is offered puts them right': async ({ visit }) => {
      const page = await visit(), why = () => page.textContent('#why'), open = id => page.locator(`.panel:has(#${id})`).evaluate(e => !e.hidden), beside = id => page.getAttribute('#' + id, 'aria-describedby');
      await preset(page, 'plain'); await ready(page); await tab(page, 'inside'); await page.click('[data-id="s0,0"]'); await page.check('[data-have=floorHoles] input'); await set(page, 'floorHoleWidth', 60); await ready(page);
      await tab(page, 'box'); await page.check('#recesses'); await ready(page); await set(page, 'recessInset', 39); await page.waitForSelector('#why');
      match(await why(), /^The hole would come within 0\.8 mm of a recess under the base\. Put the centres of the recesses [\d.]+ mm from the edges, make holes [\d.]+ mm wide or less, or take that hole off\.$/); same([await beside('recessInset'), await open('recesses')], ['why', true]);
      match(await page.getAttribute('[data-id="s0,0"]', 'aria-label'), /needs a change$/); await set(page, 'recessInset', /recesses ([\d.]+) mm/.exec(await why())[1]); await ready(page);
      // By section, it is the size of the section that is asked for, and the reason can go beside that.
      await page.selectOption('#sizeBy', 'section'); await ready(page); await tab(page, 'inside'); await page.uncheck('[data-have=floorHoles] input'); await tab(page, 'box'); await set(page, 'recessInset', 20); await ready(page);
      const depth = page.locator('#sectionSizes [data-of=rows]'); await depth.fill('30'); await page.waitForFunction(() => /each other/.test(document.querySelector('#why')?.textContent)); match(await why(), /make the section at least ([\d.]+) mm deep under Box dimensions\.$/); same(await depth.getAttribute('aria-describedby'), 'why');
      await depth.fill(/least ([\d.]+) mm deep/.exec(await why())[1]); await ready(page);
    },
    'the last box keeps its pictures, and so does the one before it': async ({ visit }) => {
      let page = await visit();
      await decorate(page); const files = await parts(page);
      await page.click('#again'); await preset(page, 'plain'); await answer(page, 'Cancel');
      ok(await page.isVisible('#start')); await preset(page, 'plain'); await answer(page, 'Open without saving'); await ready(page);
      await page.reload(); await page.click('#startLoad'); await row(page, 'The box before this one (Picture box)').getByText('Open').click(); same(await parts(page), files);
      await page.click('#again'); await preset(page, 'pens'); match(await question(page), /changes that are not saved/); // it is kept nowhere else
      await page.keyboard.press('Escape'); await preset(page, 'pens'); await answer(page, 'Save and open'); await ready(page);
      await tab(page, 'load'); ok((await names(page)).includes('Picture box'));
    },
    'designs from before are moved once, even after an interruption': async ({ visit, context }) => {
      const old = [{ version: 1, name: 'One', set: { width: 91, walls: { front: 'plain', back: 'plain', left: 'plain', right: 'plain' } } }, { version: 1, name: 'Two', set: { width: 92 } }, { version: 1, name: 'One', set: { width: 91, walls: { front: 'plain', back: 'plain', left: 'plain', right: 'plain' } } }];
      const page = await visit(), put = () => page.evaluate(v => localStorage.setItem('box-maker-designs', v), JSON.stringify(old)), left = p => p.evaluate(() => localStorage.getItem('box-maker-designs'));
      // Stopped once the new copy is written, before the old one is removed.
      await put(); await page.evaluate(() => { localStorage.stop = 1; }); await page.addInitScript(() => { const remove = Storage.prototype.removeItem; Storage.prototype.removeItem = function (key) { if (localStorage.stop) return; remove.call(this, key); }; });
      await page.reload(); await page.click('#startLoad'); await row(page, 'Two').first().waitFor(); ok(await left(page));
      await page.evaluate(() => { delete localStorage.stop; }); await page.reload(); await page.click('#startLoad'); await page.waitForFunction(() => !localStorage.getItem('box-maker-designs'));
      same((await names(page)).sort(), ['One', 'Two']);
      // Stopped while the new copy is being written.
      await put(); await page.evaluate(() => { localStorage.stop = 1; });
      await page.addInitScript(() => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (this.name === 'designs' && localStorage.stop) { this.transaction.abort(); throw new Error('stopped'); } return put.apply(this, a); }; });
      await page.evaluate(() => new Promise(done => { indexedDB.deleteDatabase('box-maker').onsuccess = done; }));
      await page.reload(); await page.click('#startLoad'); await row(page, 'Two').waitFor(); ok(await left(page)); await page.evaluate(() => { delete localStorage.stop; }); // still there to be opened
      await row(page, 'Two').getByText('Open').click(); await ready(page); same(await page.inputValue('#width'), '92');
      match(await page.locator('#told').textContent(), /before pictures were kept/);
      const [a, b] = await Promise.all([visit(), visit()]); // two windows at once
      for (const p of [a, b]) { await p.click('#startLoad'); await p.waitForFunction(() => document.querySelectorAll('#designs b').length === 2); }
      ok(!await left(a)); same((await names(b)).sort(), ['One', 'Two']);
    },
    'a name that is taken is never replaced without asking, nor is a design from another window': async ({ visit }) => {
      const a = await visit(), b = await visit();
      await preset(a, 'plain'); await save(a, 'Box'); await saved(a, 'Box');
      await preset(b, 'cards'); await save(b, ' box '); match(await question(b), /Replace “Box”.*Another design/); await answer(b, 'Cancel');
      await save(b, 'Cards'); await saved(b, 'Cards'); await tab(b, 'load'); same(await names(b), ['Cards', 'Box']);
      await row(b, 'Box').getByText('Open').click(); await ready(b); await set(b, 'width', 111); await save(b); await saved(b, 'Box'); // its own, so it is not asked
      await tab(a, 'box'); await set(a, 'width', 222); await save(a); match(await question(a), /another window/); await answer(a, 'Cancel');
      await tab(a, 'load'); await row(a, 'Cards').waitFor(); same((await names(a)).sort(), ['Box', 'Cards']);
      await row(a, 'Box').getByText('Rename').click(); await a.fill('#designs input', 'cards'); await a.keyboard.press('Enter');
      await a.locator('#whyName:text-is("There is already a design called “Cards”.")').waitFor(); await a.fill('#designs input', 'Crate'); await a.keyboard.press('Enter'); await row(a, 'Crate').waitFor();
      a.once('dialog', d => d.dismiss()); await row(a, 'Cards').getByText('Delete').click(); same((await names(a)).sort(), ['Cards', 'Crate']);
      a.once('dialog', d => d.accept()); await row(a, 'Cards').getByText('Delete').click(); await a.waitForFunction(() => document.querySelectorAll('#designs b').length === 1);
      await row(a, 'Crate').getByText('Open').click(); await answer(a, 'Open without saving'); await ready(a); same(await a.inputValue('#width'), '111'); same(await a.inputValue('#designName'), 'Crate');
    },
    'only changes to the design are asked about': async ({ visit }) => {
      const page = await visit(), leaves = async () => { await page.click('#again'); await preset(page, 'pens'); await page.waitForTimeout(400); return !await page.isVisible('#question'); };
      await preset(page, 'pens'); await ready(page); ok(await leaves(), 'nothing changed');
      await tab(page, 'filaments'); await page.uncheck('#on5'); await page.fill('#ink0', 'Navy'); await page.click('#inks li:nth-child(6) [data-drop]'); await ready(page); await tab(page, 'print'); await page.fill('#bedWidth', '180'); ok(await leaves(), 'the printer changed');
      await set(page, 'width', 161); await set(page, 'width', 160); ok(await leaves(), 'changed and changed back');
      await set(page, 'width', 161); await page.reload(); await page.click('#carryOn'); ok(!await leaves(), 'the width changed, on an earlier visit'); await page.keyboard.press('Escape');
      await page.click('#carryOn'); await save(page, 'Mine'); await saved(page, 'Mine'); ok(await leaves(), 'saved'); await ready(page);
      await tab(page, 'picture'); await page.setInputFiles('#file', image('heron')); await page.waitForFunction(() => document.querySelector('#name').textContent === 'heron.png'); ok(!await leaves(), 'another picture');
    },
    'without a place to keep designs, files still work': async ({ context, visit }) => {
      await context.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new DOMException('no', 'SecurityError'); } }); localStorage.setItem('box-maker-designs', '[{"name":"Old","set":{"width":93}}]'); });
      const page = await visit();
      await decorate(page); const files = await parts(page); match(await page.locator('#told').textContent(), /keeps nothing here, so the pictures/);
      await tab(page, 'save'); ok(await page.isVisible('#panel-save .unkept')); await page.click('#saveDesign'); await page.waitForFunction(() => /Save it to a file/.test(document.querySelector('#savedNote').textContent));
      await tab(page, 'load'); same(await names(page), ['Old']);
      const [file] = await Promise.all([page.waitForEvent('download'), row(page, 'Old').getByText('Open').click().then(() => answer(page, 'Save to a file and open'))]), path = await file.path();
      await ready(page); same(await page.inputValue('#width'), '93');
      await tab(page, 'load'); await page.setInputFiles('#openDesign', path); await page.waitForFunction(() => document.querySelector('#designName').value === 'Picture box'); same(await parts(page), files);
    },
    'when there is no room, the older copy stays': async ({ context, visit }) => {
      const page = await visit(); await preset(page, 'pens'); await save(page, 'Pens'); await saved(page, 'Pens');
      await fill(page);
      await tab(page, 'box'); await set(page, 'width', 300); await save(page); await page.waitForFunction(() => /no room left.*still there/.test(document.querySelector('#savedNote').textContent));
      await page.click('#again'); await preset(page, 'plain'); await answer(page, 'Save and open'); await page.waitForFunction(() => /Nothing was opened.*no room/.test(document.querySelector('#question').textContent)); await answer(page, 'Close'); ok(await page.isVisible('#start'));
      await page.reload(); await page.click('#startLoad'); await row(page, 'Pens').getByText('Open').click(); await answer(page, 'Open without saving'); await ready(page); same(await page.inputValue('#width'), '160');
    },
    'any picture that can be chosen is kept': async ({ visit }) => {
      let page = await visit(); await preset(page, 'pens');
      const svg = (name, size) => ({ name: name + '.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" ${size}><rect width="100%" height="50%" fill="#2f8049"/><circle cx="20" cy="20" r="15" fill="#1f55a5"/></svg>`) });
      for (const [name, size] of [['big', 'width="5000" height="3000"'], ['long', 'width="90000" height="30"'], ['small', 'width="40" height="30"'], ['bare', 'viewBox="0 0 40 30"']]) {
        await choose(page, name, svg(name, size)); await stored(page); await page.close(); page = await visit(); await page.click('#carryOn');
        same([await said(page), await page.locator('#name').textContent()], ['', name + '.svg'], name);
      }
    },
    'a picture goes to the wall it was chosen for, or nowhere': async ({ context, visit }) => {
      await context.addInitScript(() => { // every picture takes as long as `wait` was when it was chosen
        const { decode } = HTMLImageElement.prototype, make = URL.createObjectURL, waits = {}; window.wait = 0;
        URL.createObjectURL = file => { const url = make(file); waits[url] = window.wait; return url; };
        HTMLImageElement.prototype.decode = async function () { await new Promise(done => setTimeout(done, waits[this.src])); return decode.call(this); };
      });
      const page = await visit(), slow = ms => page.evaluate(ms => { window.wait = ms; }, ms), names = async () => Object.fromEntries(Object.entries((await last(page)).faces).map(([side, f]) => [side, f.label]));
      await preset(page, 'pictures'); await ready(page); await choose(page, 'heron'); await ready(page); await save(page, 'Mine'); await saved(page, 'Mine');
      await tab(page, 'picture'); const before = await names(); await slow(700);
      await page.setInputFiles('#file', image('koi')); same([await page.locator('#name').textContent(), await page.locator('#status').textContent()], ['Opening koi.png…', 'Opening the picture…']);
      await page.click('[data-plate=right]'); same(await page.locator('#name').textContent(), before.right); await page.waitForTimeout(1200); await ready(page);
      same(await names(), { ...before, front: 'koi.png' }); same(await page.locator('#name').textContent(), before.right);
      await page.click('[data-plate=front]'); await page.setInputFiles('#file', image('aliens')); await slow(0); await page.setInputFiles('#file', image('ink')); await page.waitForTimeout(1500); same(await names(), { ...before, front: 'ink.png' }); // the newer one
      await save(page); await saved(page, 'Mine'); await tab(page, 'picture'); await slow(900); await page.setInputFiles('#file', image('koi')); await slow(0); await leave(page, 'pens'); await isNamed(page, 'Pen holder'); await page.waitForTimeout(1500); await ready(page); // the box is gone
      ok(!Object.values(await names()).includes('koi.png')); await openRow(page, 'Mine'); await ready(page); same(await names(), { ...before, front: 'ink.png' });
      await tab(page, 'picture'); await page.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('nothing') }); await page.waitForFunction(() => /not an image/.test(document.querySelector('#status').textContent)); same(await page.locator('#name').textContent(), 'ink.png');
    },
    'nothing is left behind on a promise that cannot be kept': async ({ visit }) => {
      const page = await visit(), before = () => page.evaluate(() => localStorage['box-maker-before']), warned = () => page.waitForFunction(() => /no room left, so they are lost if you open without saving/.test(document.querySelector('#questionText').textContent));
      await preset(page, 'pens'); await choose(page, 'koi'); await ready(page); await leave(page, 'pictures'); match(await question(page), /you can still go back to it/); await answer(page, 'Open without saving'); await isNamed(page, 'Picture box');
      const kept = await before(); await fill(page); await choose(page, 'heron'); await ready(page);
      for (const open of [() => leave(page, 'cards'), async () => { await page.click('#carryOn'); await openRow(page, 'The box before this one (Pen holder)'); }]) {
        await open(); await answer(page, 'Open without saving'); await warned(); await answer(page, 'Cancel'); same([await before(), (await last(page)).name], [kept, 'Picture box']);
      }
      await leave(page, 'cards'); await answer(page, 'Open without saving'); await warned(); await answer(page, 'Open without saving'); await isNamed(page, 'Card box'); same(await before(), kept); // it was told what it would cost
      // One whose pictures are kept already needs no more room.
      await page.reload(); await page.click('#startLoad'); await openRow(page, 'The box before this one (Pen holder)'); await isNamed(page, 'Pen holder'); await fill(page); await leave(page, 'plain'); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box'); await page.reload(); await page.click('#startLoad'); await openRow(page, 'The box before this one (Pen holder)'); await isNamed(page, 'Pen holder'); same([await said(page), (await last(page)).faces.front.label], ['', 'koi.png']);
    },
    'going back to the box before is safe at every moment': async ({ visit, context }) => {
      let page = await visit(); const names = [];
      await preset(page, 'pens'); await choose(page, 'koi'); await ready(page); await leave(page, 'pictures'); await answer(page, 'Open without saving'); await choose(page, 'heron'); await ready(page);
      // The page goes away at each thing it stores, one further every time.
      await context.addInitScript(() => {
        window.left = Infinity;
        const count = (on, name, counts) => { const was = on[name]; on[name] = function (...a) { if (counts(a) && window.left-- <= 0) { try { this.transaction?.abort(); } catch {} throw new Error('gone'); } return was.apply(this, a); }; };
        count(IDBObjectStore.prototype, 'put', () => true); count(Storage.prototype, 'setItem', ([key]) => key === 'box-maker-before'); // the other box's record is stored in the same moment as this one
      });
      for (let left = 0; left < 6; left++) {
        await page.close(); page = await visit(); page.removeAllListeners('pageerror'); await page.click('#startLoad');
        const now = (await last(page)).name, other = now === 'Pen holder' ? 'Picture box' : 'Pen holder', wanted = { 'Pen holder': 'koi.png', 'Picture box': 'heron.png' };
        await page.evaluate(left => { window.left = left; }, left); await openRow(page, `The box before this one (${other})`); await answer(page, 'Open without saving'); await page.waitForTimeout(500);
        await page.close(); page = await visit(); await page.click('#startLoad'); names.push((await last(page)).name);
        same([await said(page), (await last(page)).faces.front.label], ['', wanted[names.at(-1)]], `the box on the page, stopped after ${left}`);
        const before = await page.evaluate(() => JSON.parse(localStorage['box-maker-before'])); ok(before.name !== names.at(-1));
        await openRow(page, `The box before this one (${before.name})`); await answer(page, 'Open without saving'); await isNamed(page, before.name); same([await said(page), (await last(page)).faces.front.label], ['', wanted[before.name]], `the box before, stopped after ${left}`);
        await page.waitForTimeout(400);
      }
    },
    'a last box from a newer version is put aside, whole': async ({ visit }) => {
      let page = await visit(); await preset(page, 'pens'); await choose(page, 'koi'); const files = await parts(page);
      const newer = change => page.evaluate(change => { const d = JSON.parse(localStorage['pen-holder-maker']); Object.assign(d, change.top); Object.assign(d.set, change.set); localStorage['pen-holder-maker'] = JSON.stringify(d); return localStorage['pen-holder-maker']; }, change);
      const copyOf = text => { const box = JSON.parse(text); return JSON.stringify({ ...box, name: `${box.name} (newer version)` }); };
      const text = await newer({ top: { version: 3, extra: [1] } }); await page.close(); page = await visit(); await page.waitForSelector('#resume:not([hidden])');
      match(await page.locator('#lastNote').textContent(), /newer version.*kept under Load design, with “\(newer version\)” after its name\. Open it there with the newer version/); await page.reload(); // which adds no second one
      await preset(page, 'plain'); await ready(page); await tab(page, 'load'); same(await names(page), ['Pen holder (newer version)']);
      await openRow(page, 'Pen holder (newer version)'); await page.waitForFunction(() => /newer version/.test(document.querySelector('#loadNote').textContent)); same((await last(page)).name, 'Plain box');
      same(await page.evaluate(() => new Promise(done => { indexedDB.open('box-maker').onsuccess = e => { e.target.result.transaction('designs').objectStore('designs').getAll().onsuccess = e => done(JSON.stringify(e.target.result[0].design)); }; })), copyOf(text));
      await alter(page, 'Pen holder (newer version)', { top: { version: 2 } }); await openRow(page, 'Pen holder (newer version)'); await isNamed(page, 'Pen holder (newer version)'); same(await parts(page), files); // as the newer version would
      const styled = await newer({ set: { walls: { front: 'plate', back: 'zigzag', left: 'ribs', right: 'ribs' } } }); await page.close(); page = await visit(); await page.click('#carryOn'); match(await said(page), /Style of the back wall.*As it was, this box is kept under Load design/); // a choice that is new
      await set(page, 'width', 170); await tab(page, 'load'); await row(page, 'Pen holder (newer version) (newer version)').waitFor(); same(await page.evaluate(id => new Promise(done => { indexedDB.open('box-maker').onsuccess = e => { e.target.result.transaction('designs').objectStore('designs').get(id).onsuccess = e => done(e.target.result.design.set.walls.back); }; }), copyOf(styled)), 'zigzag');
      await newer({ set: { madeUpThing: 3 } }); await page.close(); page = await visit(); await page.click('#carryOn'); match(await said(page), /left out: made up thing.*As it was, this box is kept under Load design/);
    },
    'what was left out of a saved design is not lost by saving again': async ({ visit }) => {
      const page = await visit(); await preset(page, 'pens'); await choose(page, 'koi'); await save(page, 'Mine'); await saved(page, 'Mine');
      await alter(page, 'Mine', { set: { madeUpThing: 3 } }); await openRow(page, 'Mine'); await page.waitForFunction(() => /made up thing/.test(document.querySelector('#told').textContent));
      await page.reload(); await page.click('#carryOn'); await save(page); match(await question(page), /Replace “Mine”.*left out/); await answer(page, 'Cancel');
      await save(page, 'Copy'); await saved(page, 'Copy'); await save(page); await saved(page, 'Copy'); // its own, and whole
      await openRow(page, 'Mine'); await page.waitForFunction(() => /made up thing/.test(document.querySelector('#told').textContent)); await save(page); await answer(page, 'Replace it'); await saved(page, 'Mine'); await set(page, 'designName', 'mine'); await save(page); await saved(page, 'mine'); // asked once
    },
    'a double click saves once, and what is said of it does not go stale': async ({ visit }) => {
      const page = await visit(); await preset(page, 'pens'); await ready(page); await tab(page, 'save'); await page.dblclick('#saveDesign'); await saved(page, 'Pen holder'); await page.waitForTimeout(500);
      ok(!await page.isVisible('#question')); await tab(page, 'box'); await set(page, 'width', 150); same(await page.locator('#savedNote').textContent(), '');
      await save(page); await saved(page, 'Pen holder'); await set(page, 'designName', 'Other'); same(await page.locator('#savedNote').textContent(), '');
    },
    'a saved box is not asked about because the page has a new setting since': async ({ visit }) => {
      let page = await visit(); const asks = async () => { await leave(page, 'plain'); await page.waitForFunction(() => document.querySelector('#question[open]') || document.querySelector('#designName').value === 'Plain box'); return page.isVisible('#question'); };
      // Stores the last box as a page without some of the settings would have, one of them of a picture, and carries on with it. `more` is set in it as well.
      const older = async (more = {}, notes = /^$/) => {
        await page.evaluate(more => {
          const box = JSON.parse(localStorage['pen-holder-maker']), was = JSON.parse(box.signature);
          for (const { set, faces } of [box, ...was ? [{ set: was[1], faces: was[2] }] : []]) { for (const name of ['lidPull', 'lidDecor', 'lidPattern', 'lidPatternSize', 'lidPatternLine', 'lidPatternDepth', 'columnWidths', 'rowDepths', 'mergedSections', 'cutouts', 'cutoutWidth', 'cutoutDepth', 'floorHoles', 'floorHoleWidth', 'looseDividers', 'spareSlots', 'slotSpacing', 'liftingFloors', 'recesses']) delete set[name]; delete faces.front.fit; Object.assign(set, more); }
          localStorage['pen-holder-maker'] = JSON.stringify({ ...box, signature: was && JSON.stringify(was) });
        }, more);
        await page.close(); page = await visit(); await page.click('#carryOn'); await ready(page); match(await said(page), notes);
      };
      const open = async () => { await openRow(page, 'Mine'); await isNamed(page, 'Mine'); await ready(page); };
      await preset(page, 'pens'); await choose(page, 'koi'); await save(page, 'Mine'); await saved(page, 'Mine'); const files = await parts(page); await stored(page);
      await older(); same(await parts(page), files); ok(!await asks(), 'saved and untouched');
      await open(); await older(); await set(page, 'width', 150); ok(await asks(), 'changed on this visit'); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box');
      await open(); await set(page, 'width', 150); await older(); ok(await asks(), 'changed on an earlier visit'); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box');
      await openRow(page, 'The box before this one (Mine)'); await isNamed(page, 'Mine'); await older(); ok(await asks(), 'kept nowhere else'); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box');
      // If another window has changed the saved design since, it is still not replaced without asking.
      await open(); const other = await visit(); await other.click('#startLoad'); await openRow(other, 'Mine'); await isNamed(other, 'Mine'); await set(other, 'width', 170); await save(other); await saved(other, 'Mine'); await other.close();
      await set(page, 'width', 150); await set(page, 'width', 160); await older(); await save(page); match(await question(page), /another window/); await answer(page, 'Cancel'); ok(!await asks(), 'untouched, though the saved one is not');
      // Something of it that cannot be used here is a change, though it was untouched where it was saved.
      await open(); await older({ lidFont: 'No Such Font' }, /“No Such Font” is not on this computer/); ok(await asks(), 'without its font');
    },
    'a box saved only to a file is still kept when it is left': async ({ visit }) => {
      const page = await visit(); await preset(page, 'pens'); await choose(page, 'koi'); const files = await parts(page);
      await tab(page, 'save'); const [file] = await Promise.all([page.waitForEvent('download'), page.click('#exportDesign')]); await file.cancel(); // which the page cannot know
      await page.reload(); await page.click('#carryOn'); await ready(page); await leave(page, 'plain'); await isNamed(page, 'Plain box'); ok(!await page.isVisible('#question'));
      await openRow(page, 'The box before this one (Pen holder)'); await isNamed(page, 'Pen holder'); same(await parts(page), files);
    },
    'filaments chosen by hand last until they no longer fit': async ({ visit }) => {
      const page = await visit(), face = async () => { const { matches, order, colours } = (await last(page)).faces.front; return { matches, order, colours }; };
      await preset(page, 'pens'); await choose(page, 'koi'); await ready(page); await page.click('summary:text("Colours and print order")'); const auto = await parts(page);
      const all = await page.locator('#matches select').evaluateAll(all => all.map(s => [s.dataset.match, s.value])), used = all.map(m => m[1]), free = ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6'].filter(id => !used.includes(id)), spare = page.locator('#on' + free[1][1]);
      await page.selectOption('#match0', free[0]); await ready(page); await page.click('#up1'); await ready(page); const mine = await face(), files = await parts(page); same(mine.matches, { [all[0][0]]: free[0] }); same(mine.order.length, used.length);
      await save(page, 'Mine'); await saved(page, 'Mine'); await tab(page, 'filaments'); await spare.focus(); await page.keyboard.press('Space'); ok(!await spare.isChecked()); await ready(page); await page.keyboard.press('Space'); ok(await spare.isChecked()); ok(await spare.evaluate(e => e === document.activeElement), 'the keyboard keeps its place'); same(await face(), mine); same(await parts(page), files);
      await tab(page, 'box'); await set(page, 'width', 180); await ready(page); await tab(page, 'picture'); await page.fill('#zoom', '1.1'); await ready(page); same((await face()).matches, mine.matches); same(await page.inputValue('#match0'), free[0]); same(await said(page), ''); // the same colour, at another size and crop
      await page.fill('#zoom', '1'); await tab(page, 'box'); await set(page, 'width', 160); same(await parts(page), files); await save(page); await saved(page, 'Mine');
      await tab(page, 'filaments'); await page.uncheck('#on' + free[0][1]); await ready(page); match(await said(page), /chose for the front picture is no longer ticked/); same((await face()).matches, {});
      await page.check('#on' + free[0][1]); await ready(page); await save(page); match(await question(page), /Replace “Mine”.*left out/); await answer(page, 'Cancel');
      await openRow(page, 'Mine'); await ready(page); same(await parts(page), files); await choose(page, 'koi'); same(await parts(page), auto); // a new picture starts afresh
      await page.selectOption('#colours', '5'); await ready(page); for (let i = 0; i < 4; i++) { await tab(page, 'filaments'); await page.uncheck('#on' + i); } await ready(page); match(await said(page), /had 5 colours, but only 4/); same((await face()).colours, 3);
      // What goes with a filament that is taken off the list.
      await openRow(page, 'Mine'); await answer(page, 'Open without saving'); await isNamed(page, 'Mine'); await ready(page); const { order } = await face(), drop = async id => { await tab(page, 'filaments'); await page.click(`#inks li:has([data-key=hex]) [data-drop="${(await last(page)).filaments.findIndex(k => k.id === id)}"]`); await ready(page); };
      await drop(order[1]); same((await face()).order, order.filter(id => id !== order[1])); match(await said(page), /print order of the front picture is without the filament/); await drop(order[0]); same((await face()).order, []); match(await said(page), /print order of the front picture is automatic/);
      const { boxInk } = (await last(page)).set; if (boxInk !== order[0] && boxInk !== order[1]) await drop(boxInk); match(await said(page), /filament of the box is no longer in your list, so its colour is “/);
    },
    'a filament chosen for a colour that has shifted': async ({ visit }) => {
      const page = await visit(); await preset(page, 'pens'); await choose(page, 'koi'); await ready(page); await tab(page, 'save');
      const [file] = await Promise.all([page.waitForEvent('download'), page.click('#exportDesign')]), design = JSON.parse(readFileSync(await file.path())), blue = '#1f55a5', matches = async () => (await last(page)).faces.front.matches;
      for (const [shade, words] of [['#2157a7', /^$/], ['#275db0', /no longer has a colour you chose a filament for, so the colour closest to it/]]) { // the second can be told apart
        design.faces.front.matches = { [shade]: 'f6' }; design.inks = [...design.inks.filter(k => k.id !== 'f6'), { id: 'f6', name: 'Brown', hex: '#754a2b' }]; design.name = shade;
        await tab(page, 'load'); await page.setInputFiles('#openDesign', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(design)) }); await isNamed(page, shade); await ready(page);
        match(await said(page), words); await tab(page, 'picture'); if (!await page.isVisible('#matches')) await page.click('summary:text("Colours and print order")');
        const choice = page.locator(`[data-match="${blue}"]`); same(await choice.inputValue(), 'f6'); if (await page.isVisible('#toldOk')) await page.click('#toldOk');
        await tab(page, 'picture'); await choice.selectOption('f1'); await ready(page); same([await matches(), await said(page)], [{ [blue]: 'f1' }, '']); // in place of the other, which is not said to be lost
        await save(page); await saved(page, shade);
      }
      // In a picture whose shades run into each other, every zoom gives another one. It is said once.
      const buffer = Buffer.from(await page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 750 }), g = c.getContext('2d'), run = g.createLinearGradient(0, 0, 1200, 0); run.addColorStop(0, '#1f55a5'); run.addColorStop(1, '#f3782d'); g.fillStyle = run; g.fillRect(0, 0, 1200, 750); return c.toDataURL().split(',')[1]; }), 'base64');
      await choose(page, 'run.png', { name: 'run.png', mimeType: 'image/png', buffer }); await page.selectOption('#colours', '3'); await ready(page);
      const zoom = async to => { await tab(page, 'picture'); await page.fill('#zoom', to); await ready(page); const line = await said(page); if (line) await page.click('#toldOk'); return /colour closest to it/.test(line); }, bluest = () => page.locator('#matches select').evaluateAll(all => all.map(s => s.dataset.match).sort()[0]);
      const pick = async ink => { await tab(page, 'picture'); await page.selectOption(`[data-match="${await bluest()}"]`, ink); await ready(page); }, shades = new Set();
      await pick('f4'); const heard = []; for (const to of ['1.25', '1.4', '1.25', '1.3']) { heard.push(await zoom(to)); shades.add(await bluest()); }
      same(heard, [true, false, false, false]); ok(shades.size > 2); await zoom('1'); await pick('f5'); same(await zoom('1.4'), true); // another choice
    },
    'two windows do not take each other’s pictures': async ({ visit }) => {
      const a = await visit(), b = await visit(); await preset(a, 'pens'); await choose(a, 'koi'); const files = await parts(a);
      await preset(b, 'pens'); await choose(b, 'heron'); await ready(b); await tab(a, 'box'); await set(a, 'width', 161); await ready(a); await set(a, 'width', 160); await ready(a); await b.close(); await a.close();
      const page = await visit(); await page.click('#carryOn'); same([await said(page), (await last(page)).faces.front.label], ['', 'koi.png']); same(await parts(page), files);
      // The other window makes a change while a picture is being stored and the next one waits for it.
      await holdBack(page, 1); await choose(page, 'heron'); await held(page, 1); await choose(page, 'ink'); await page.evaluate(() => dispatchEvent(new StorageEvent('storage', { key: 'pen-holder-maker' }))); await letGo(page, 0); await stored(page);
    },
    'a box that is left keeps its picture, whatever another window does': async ({ visit }) => {
      for (const when of ['before', 'meanwhile']) {
        const a = await visit(); await preset(a, 'pens'); await choose(a, 'koi'); const files = await parts(a); await stored(a);
        if (when === 'before') { // the other window chooses another picture for the same box, which was the last to need this one. Nothing is changed here
          const b = await visit(); await b.click('#carryOn'); await choose(b, 'heron'); await ready(b); await stored(b); await a.waitForTimeout(300); await b.close();
        } else await takeAway(a);
        await leave(a, 'plain'); await answer(a, 'Open without saving'); await isNamed(a, 'Plain box'); await ready(a); if (when === 'meanwhile') ok(await a.evaluate(() => window.taken)); await a.waitForTimeout(500); await a.reload(); await a.click('#carryOn'); await ready(a);
        await openRow(a, 'The box before this one (Pen holder)'); await isNamed(a, 'Pen holder'); same([await said(a), (await last(a)).faces.front.label], ['', 'koi.png'], when); same(await parts(a), files);
        await a.evaluate(() => localStorage.clear()); await a.close(); // and not a reload at the start, as Firefox can crash if that comes while the worker is busy
      }
    },
    'a picture that another window took is not lost when there is no room to put it back': async ({ visit }) => {
      const start = async () => { const a = await visit(); await a.evaluate(() => localStorage.clear()); await a.reload(); await preset(a, 'pens'); await choose(a, 'koi'); await stored(a); return a; };
      // Taken before the box is left, so it is not left without asking again.
      let a = await start(); const files = await parts(a), b = await visit(); await b.click('#carryOn'); await choose(b, 'heron'); await ready(b); await stored(b); await a.waitForTimeout(300); await b.close();
      await fill(a); await leave(a, 'plain'); await answer(a, 'Open without saving'); await a.waitForFunction(() => /no room left, so they are lost/.test(document.querySelector('#question').textContent)); await answer(a, 'Cancel'); same(await a.inputValue('#designName'), 'Pen holder'); await a.close();
      // Taken as it is left. The page says so, the box can still be opened, and the next change tries again.
      for (const then of ['open', 'change']) {
        a = await start(); await takeAway(a); await fill(a); await leave(a, 'plain'); await answer(a, 'Open without saving'); await isNamed(a, 'Plain box'); await ready(a); ok(await a.evaluate(() => window.taken));
        await a.waitForFunction(() => /no room left, so the pictures of the box before this one may be lost/.test(document.querySelector('#told').textContent));
        if (then === 'change') { await a.evaluate(() => { window.room = true; }); await tab(a, 'box'); await set(a, 'width', 141); await a.waitForFunction(() => !document.querySelector('#told').textContent); await ready(a); await a.reload(); await a.click('#carryOn'); await ready(a); }
        await openRow(a, 'The box before this one (Pen holder)'); if (then === 'change') await answer(a, 'Open without saving'); await isNamed(a, 'Pen holder'); same((await last(a)).faces.front.label, 'koi.png'); same(await parts(a), files);
        if (then === 'open') match(await said(a), /no room left, so the pictures of this box are lost/); else same(await said(a), '');
        await a.close();
      }
      // The same if the browser stops giving pictures back once the box is left.
      a = await start(); await a.evaluate(() => { const { setItem } = Storage.prototype, { get } = IDBObjectStore.prototype; let broken = false;
        Storage.prototype.setItem = function (name, text) { broken ||= name === 'box-maker-before'; return setItem.call(this, name, text); };
        IDBObjectStore.prototype.get = function (...a) { if (broken && this.name === 'pictures') throw new Error('broken'); return get.apply(this, a); }; });
      await leave(a, 'plain'); await answer(a, 'Open without saving'); await isNamed(a, 'Plain box'); await a.waitForFunction(() => /cannot read back.*the box before this one may be lost/.test(document.querySelector('#told').textContent));
      await openRow(a, 'The box before this one (Pen holder)'); await isNamed(a, 'Pen holder'); same((await last(a)).faces.front.label, 'koi.png'); same(await parts(a), files); match(await said(a), /the pictures of this box are lost/); await a.close();
      // If the next box has a picture of its own, both are named, and both can be saved to a file.
      a = await start(); await takeAway(a); await fill(a); await leave(a, 'pictures'); await answer(a, 'Open without saving'); await isNamed(a, 'Picture box'); await choose(a, 'heron');
      await a.waitForFunction(() => /no room left, so the pictures of this box and the one before it may be lost.*Save this one.*Then open the other/.test(document.querySelector('#told').textContent)); await ready(a);
      const toFile = async () => { await tab(a, 'save'); const [file] = await Promise.all([a.waitForEvent('download'), a.click('#exportDesign')]); return JSON.parse(readFileSync(await file.path())).faces.front.label; };
      same(await toFile(), 'heron.png'); await openRow(a, 'The box before this one (Pen holder)'); await isNamed(a, 'Pen holder'); same(await parts(a), files); same(await toFile(), 'koi.png'); await a.close();
    },
    'pictures chosen while a box is being left are kept too': async ({ visit }) => {
      const page = await visit(); await preset(page, 'plain'); await save(page, 'Other'); await saved(page, 'Other'); await leave(page, 'pens'); await isNamed(page, 'Pen holder'); await choose(page, 'koi'); await stored(page); await ready(page); await takeAway(page);
      await holdBack(page, 2); // so that the older answer comes after the newer one
      await openRow(page, 'Other'); await answer(page, 'Open without saving'); await held(page, 1); await choose(page, 'heron'); await held(page, 2); await choose(page, 'ink');
      await letGo(page, 0); await isNamed(page, 'Other'); ok(await page.evaluate(() => window.taken)); await letGo(page, 1); await ready(page); await page.waitForTimeout(500);
      await page.reload(); await page.click('#carryOn'); await openRow(page, 'The box before this one (Pen holder)'); await isNamed(page, 'Pen holder'); same([await said(page), (await last(page)).faces.front.label], ['', 'ink.png']);
    },
    'a box whose saved design is deleted is asked about': async ({ visit }) => {
      const page = await visit(); await preset(page, 'pens'); await save(page, 'Mine'); await saved(page, 'Mine'); await save(page, 'Other'); await saved(page, 'Other'); await tab(page, 'load'); page.on('dialog', d => d.accept());
      await row(page, 'Mine').getByText('Delete').click(); await page.waitForFunction(() => document.querySelectorAll('#designs b').length === 1); await leave(page, 'plain'); await isNamed(page, 'Plain box'); // another design
      await openRow(page, 'Other'); await isNamed(page, 'Other'); await tab(page, 'load'); await row(page, 'Other').getByText('Delete').click(); await page.waitForFunction(() => !document.querySelectorAll('#designs b').length); await leave(page, 'plain'); match(await question(page), /changes that are not saved/);
      // By another window, while it is open here.
      await answer(page, 'Save and open'); await isNamed(page, 'Plain box'); await openRow(page, 'Other'); await isNamed(page, 'Other');
      const other = await visit(); other.on('dialog', d => d.accept()); await other.click('#startLoad'); await row(other, 'Other').getByText('Delete').click(); await other.waitForFunction(() => !document.querySelectorAll('#designs b').length); await other.close();
      await tab(page, 'load'); await page.waitForFunction(() => !document.querySelectorAll('#designs b').length); await leave(page, 'plain'); match(await question(page), /changes that are not saved/);
    },
    'choices made for the sample picture stay, whether it was kept or not': async ({ context, visit }) => {
      await context.addInitScript(slowStorage);
      for (const storage of ['late', 'blocked']) {
        let page = await visit(); const face = async side => { const { zoom, matches, order } = (await last(page)).faces[side]; return { zoom, matches, order }; };
        const again = async how => { await page.evaluate(how => { if (how) localStorage.storage = how; else delete localStorage.storage; }, how); await page.close(); page = await visit(); await page.click('#carryOn'); await ready(page); };
        if (storage === 'blocked') { await page.evaluate(() => { localStorage.clear(); localStorage.storage = 'blocked'; }); await page.reload(); }
        // The sample on the front, and a picture of somebody's own on the right.
        await preset(page, 'pictures'); await tab(page, 'picture'); await page.click('[data-plate=front]'); if (storage === 'late') { await page.click('[data-plate=right]'); await choose(page, 'koi'); await page.click('[data-plate=front]'); }
        await page.fill('#zoom', '2'); await ready(page); if (!await page.isVisible('#matches')) await page.click('summary:text("Colours and print order")');
        await page.selectOption('#match0', await page.inputValue('#match0') === 'f0' ? 'f1' : 'f0'); await ready(page); await page.click('#up1'); await ready(page);
        const mine = await face('front'), files = await parts(page); ok(mine.zoom === 2 && Object.keys(mine.matches).length && mine.order.length);
        if (storage === 'late') {
          await save(page, 'S'); await saved(page, 'S'); await again('late'); same(await face('front'), mine); match(await said(page), /^The right picture could not be read/); same(await page.evaluate(() => document.querySelectorAll('#told p').length), 2);
          await again('late'); await page.waitForTimeout(3500); await tab(page, 'picture'); await page.click('[data-plate=right]'); await choose(page, 'koi'); await tab(page, 'box'); await set(page, 'width', 170); await set(page, 'width', 120); await ready(page); // it has answered by now
          // It asks, as the design has a picture that could not be read.
          await save(page); match(await question(page), /^Replace “S”\?/); await answer(page, 'Replace it'); await saved(page, 'S'); await again(''); same(await said(page), ''); same(await parts(page), files);
          await leave(page, 'plain'); await isNamed(page, 'Plain box'); await openRow(page, 'S'); await isNamed(page, 'S');
        } else {
          await leave(page, 'plain'); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box'); await openRow(page, 'The box before this one (Picture box)'); await isNamed(page, 'Picture box'); same(await said(page), ''); same(await parts(page), files); await again('blocked');
        }
        same([await said(page), await face('front')], ['', mine]); same(await parts(page), files); await page.close();
      }
    },
    'a picture that could not be read stays part of its box': async ({ context, visit }) => {
      await context.addInitScript(slowStorage);
      for (const storage of ['late', 'silent', 'broken']) {
        let page = await visit(), files;
        const next = async how => { await page.evaluate(how => { if (how) localStorage.storage = how; else delete localStorage.storage; }, how); await page.close(); page = await visit(); await page.click('#carryOn'); await ready(page); };
        const start = async () => { await page.evaluate(() => new Promise(done => { localStorage.clear(); indexedDB.deleteDatabase('box-maker').onsuccess = done; })); await page.close(); page = await visit(); await preset(page, 'pens'); await choose(page, 'koi'); await page.fill('#zoom', '1.5'); files = await parts(page); await stored(page); await page.waitForTimeout(100); };
        const label = async () => (await last(page)).faces.front?.label, waiting = () => page.evaluate(() => JSON.parse(localStorage['box-maker-designs'] || '[]').map(d => d.name)), aside = 'Pen holder (put aside)';
        const whole = async name => { await openRow(page, name); if (await page.waitForSelector('#question[open]', { timeout: 1000 }).catch(() => 0)) await answer(page, 'Open without saving'); await isNamed(page, name.replace(/.*\((Pen holder)\)$/, '$1')); same([await said(page), await parts(page)], ['', files], `${storage}: ${name}`); };
        // Two such visits, with a change on each. It can be neither saved without its picture nor lost.
        await start(); await next(storage); match(await said(page), /front picture could not be read, so a sample picture is shown for now.*nothing was deleted.*close this page and open it again/); same([await label(), await page.locator('#name').textContent()], ['koi.png', 'Showing a sample picture']);
        await set(page, 'width', 161); await next(storage); await set(page, 'width', 162); await save(page, 'X'); await page.waitForFunction(() => /could not be read, so the box was not saved/.test(document.querySelector('#savedNote').textContent)); await page.click('#exportDesign'); await page.waitForTimeout(100);
        await leave(page, 'plain'); same(await page.locator('#question .bar button').allTextContents(), ['Open without saving', 'Cancel']); await answer(page, 'Cancel'); await page.click('#carryOn'); await tab(page, 'save'); await set(page, 'designName', 'Pen holder');
        if (storage === 'late') await page.waitForTimeout(3500); // it has answered by now
        await tab(page, 'box'); await set(page, 'width', 163); await ready(page); same(await waiting(), []); await next(''); same([await said(page), await label(), (await last(page)).set.width], ['', 'koi.png', 163]); await set(page, 'width', 160); same(await parts(page), files);
        // Another picture in its place, on several visits. Only what was stored is put aside. One that could only not be read back is there the next time.
        await start(); for (const name of ['heron', 'ink', 'aliens']) { await next(storage); await choose(page, name); await ready(page); await page.waitForTimeout(storage === 'late' ? 3500 : 300); if (storage === 'late') break; same(await waiting(), [aside]); match(await said(page), storage === 'silent' ? /storage does not answer, so the pictures of this box are lost/ : /cannot read back the pictures it stores, so the pictures of this box are lost/); }
        if (storage === 'late') { await tab(page, 'box'); await set(page, 'width', 161); await stored(page); await page.waitForFunction(() => !/are lost/.test(document.querySelector('#told').textContent)); } // so what had failed is stored now
        await next(''); match(await said(page), storage !== 'silent' ? /^$/ : /front picture was left out because it was not stored with the box/);
        await whole(aside); await tab(page, 'load'); same((await names(page)).filter(name => name.includes('aside')), [aside]);
        // Left for another box, and that one for a third. Meanwhile it cannot be opened.
        await start(); await next(storage); await leave(page, 'plain'); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box'); await ready(page); await next(''); await whole('The box before this one (Pen holder)');
        await leave(page, 'plain'); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box'); await ready(page); await next(storage);
        await openRow(page, 'The box before this one (Pen holder)'); if (storage !== 'late') await page.waitForFunction(() => /nothing was opened.*open it again/.test(document.querySelector('#loadNote').textContent)); else { await page.waitForFunction(() => /nothing was opened/.test(document.querySelector('#loadNote').textContent) || document.querySelector('#designName').value === 'Pen holder'); }
        if ((await last(page)).name === 'Plain box') { await tab(page, 'box'); await set(page, 'width', 141); await leave(page, 'cards'); await answer(page, 'Open without saving'); await isNamed(page, 'Card box'); await next(''); await tab(page, 'load'); await row(page, aside).waitFor(); await whole(aside); }
        // Two such visits, and another box on each. The first box is replaced as the one before while nothing can be read.
        if (storage === 'silent') { await start(); for (const [id, name] of [['plain', 'Plain box'], ['cards', 'Card box']]) { await next(storage); await tab(page, 'box'); await set(page, 'depth', 81); if (id === 'plain') await set(page, 'depth', 80); await leave(page, id); await answer(page, 'Open without saving'); await isNamed(page, name); await ready(page); } await next(''); await tab(page, 'load'); await row(page, aside).waitFor(); await whole(aside); }
        // A saved design has its own copy, so there is nothing to put aside.
        await start(); await save(page, 'Pen holder'); await saved(page, 'Pen holder'); await next(storage); for (const name of ['plain', 'cards']) { await leave(page, name); await page.waitForSelector('#start', { state: 'hidden' }); await ready(page); } same(await waiting(), []); await next(''); await whole('Pen holder');
        await page.close();
      }
    },
    'a sample that was only there for now says so when it is changed': async ({ context, visit }) => {
      await context.addInitScript(slowStorage); const lines = page => page.locator('#told p').allTextContents(), COPY = ' The box as it was is under Load design, with “(put aside)” after its name.', instead = what => `The front wall ${what} the picture that could not be read.`;
      const UNREAD = 'The front picture could not be read, so a sample picture is shown for now.', CROPPED = instead('now has the sample picture instead of'), CHOSEN = instead('now has the picture you chose instead of'), GONE = instead('no longer has');
      const zoom = async (page, to) => { await tab(page, 'picture'); await page.fill('#zoom', to); await ready(page); };
      const changes = { crop: [page => zoom(page, '2'), CROPPED], picture: [page => choose(page, 'heron'), CHOSEN], wall: [async page => { await tab(page, 'walls'); await page.click('[data-wall=front]'); if (!await page.isVisible('[data-style=ribs]')) await page.click('#styles summary'); await page.click('[data-style=ribs]'); }, GONE] };
      for (const [change, [make, words]] of Object.entries(changes)) {
        let page = await visit(); const next = async how => { await page.evaluate(how => { localStorage.storage = how; }, how); await page.close(); page = await visit(); await page.click('#carryOn'); await ready(page); };
        await page.evaluate(() => new Promise(done => { localStorage.clear(); indexedDB.deleteDatabase('box-maker').onsuccess = done; })); await page.reload();
        await preset(page, 'pens'); await choose(page, 'koi'); const files = await parts(page); await stored(page); await save(page, 'Mine'); await saved(page, 'Mine'); await page.waitForTimeout(100);
        await next('broken'); same((await lines(page))[0], UNREAD); same((await lines(page)).length, 2); await make(page); await ready(page);
        same((await lines(page))[0], words + COPY); ok(!(await lines(page)).some(line => line === UNREAD || /To try again/.test(line)));
        // It is not said again at the next change, and the saved design is not replaced without asking.
        await page.click('#toldOk'); if (change === 'crop') { await zoom(page, '2.5'); same(await lines(page), []); }
        await save(page); match(await question(page), /^Replace “Mine”\?.*That would be lost/); await answer(page, 'Cancel');
        await next(''); await openRow(page, 'Mine'); if (await page.waitForSelector('#question[open]', { timeout: 1000 }).catch(() => 0)) await answer(page, 'Open without saving'); await isNamed(page, 'Mine'); same(await parts(page), files);
        await tab(page, 'load'); await row(page, 'Mine (put aside)').waitFor(); await page.close();
      }
      // Put back as it was, it is there only for now again, so nothing is lost by saving once the picture is back.
      { let page = await visit(); const next = async how => { await page.evaluate(how => { localStorage.storage = how; }, how); await page.close(); page = await visit(); await page.click('#carryOn'); await ready(page); };
        await page.evaluate(() => new Promise(done => { localStorage.clear(); indexedDB.deleteDatabase('box-maker').onsuccess = done; })); await page.reload();
        await preset(page, 'pens'); await choose(page, 'koi'); await stored(page); await save(page, 'Mine'); await saved(page, 'Mine'); await page.waitForTimeout(100);
        await next('broken'); await zoom(page, '2'); await zoom(page, '1'); await next(''); same([await said(page), (await last(page)).faces.front.label], ['', 'koi.png']); await save(page); await saved(page, 'Mine');
        // Changed on one visit, and saved on the next. Once it has been replaced, it is not asked again.
        await next('broken'); await zoom(page, '2'); await next(''); await save(page); match(await question(page), /^Replace “Mine”\?/); await answer(page, 'Cancel');
        await openRow(page, 'Mine'); await answer(page, 'Open without saving'); await page.waitForFunction(() => document.querySelector('#name').textContent === 'koi.png'); await ready(page); await stored(page); await next('broken'); await zoom(page, '2'); await save(page); await answer(page, 'Replace it'); await saved(page, 'Mine');
        await tab(page, 'box'); await set(page, 'width', 161); await ready(page); await save(page); await saved(page, 'Mine'); await page.close(); }
      // If nothing was put aside, that is not said. As it was before, it is there only for now again.
      let page = await visit(); await page.evaluate(() => { localStorage.clear(); localStorage.storage = 'silent'; }); await page.reload(); await preset(page, 'pens'); await choose(page, 'koi'); await ready(page); await page.close(); page = await visit(); await page.click('#carryOn'); await ready(page);
      await zoom(page, '2'); same((await lines(page))[0], CROPPED); await zoom(page, '1'); same(await lines(page), [UNREAD]); same((await last(page)).faces.front.label, 'koi.png'); same(await page.evaluate(() => localStorage['box-maker-designs']), undefined);
    },
    'pictures go when no box needs them, and not before': async ({ context, visit }) => {
      await context.addInitScript(slowStorage); let page = await visit(); const key = async () => (await last(page)).faces.front.picture;
      const kept = () => page.evaluate(() => new Promise(done => { indexedDB.open('box-maker').onsuccess = e => { const at = e.target.result; at.transaction('pictures').objectStore('pictures').getAllKeys().onsuccess = e => { at.close(); done(e.target.result.filter(Array.isArray).map(([, key]) => key).sort()); }; }; }));
      await preset(page, 'pens'); for (const name of ['heron', 'ink', 'koi']) { await choose(page, name); await stored(page); same(await kept(), [await key()]); }
      // One can never be read, so the box with it cannot be moved in. Other pictures are kept meanwhile, and it is still there.
      const files = await parts(page), koi = await key(); await page.evaluate(key => { localStorage.storage = JSON.stringify(['box', key]); }, koi); await page.reload(); await page.click('#carryOn'); await ready(page);
      for (const name of ['heron', 'ink', 'heron']) { await choose(page, name); await stored(page); same(await kept(), [koi, await key()].sort()); }
      await page.evaluate(() => { delete localStorage.storage; }); await page.reload(); await page.click('#carryOn'); await openRow(page, 'Pen holder (put aside)'); if (await page.waitForSelector('#question[open]', { timeout: 1000 }).catch(() => 0)) await answer(page, 'Open without saving'); await page.waitForFunction(() => document.querySelector('#name').textContent === 'koi.png'); same([await said(page), await parts(page)], ['', files]);
    },
    'every box is warned about when its pictures cannot be kept': async ({ context, visit }) => {
      await context.addInitScript(slowStorage);
      for (const [storage, words] of [['blocked', /^This browser keeps nothing here, so the pictures of this box are lost/], ['full', /^This browser has no room left, so the pictures of this box are lost/], ['cut', /^This browser cannot read back the pictures it stores, so the pictures of this box are lost/]]) {
        const page = await visit(); await page.evaluate(storage => { localStorage.clear(); localStorage.storage = storage; }, storage); await page.reload(); const warned = () => page.waitForFunction(() => /are lost/.test(document.querySelector('#told').textContent)).then(async () => match(await said(page), words));
        await preset(page, 'pens'); await choose(page, 'koi'); await warned(); await page.click('#toldOk'); await tab(page, 'box'); await set(page, 'width', 150); await ready(page); await page.waitForTimeout(300); same(await said(page), ''); // once is enough
        for (const [id, name] of [['pictures', 'heron'], ['cards', '']]) { await leave(page, id); await answer(page, 'Open without saving'); if (storage !== 'blocked') await answer(page, 'Open without saving'); await page.waitForSelector('#start', { state: 'hidden' }); await ready(page); same(await said(page), ''); if (name) { await choose(page, name); await warned(); } }
        await page.close();
      }
    },
    'a browser that never answers is treated as one that keeps nothing': async ({ context, visit }) => {
      await context.addInitScript(() => { IDBFactory.prototype.open = () => ({}); localStorage['pen-holder-maker'] ||= '{"width":150}'; });
      const page = await visit(); await preset(page, 'pens'); await answer(page, 'Open without saving'); await isNamed(page, 'Pen holder'); await ready(page); await choose(page, 'koi'); await page.waitForFunction(() => /storage does not answer, so the pictures/.test(document.querySelector('#told').textContent));
      await leave(page, 'plain'); match(await question(page), /does not answer, so they are lost/); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box');
      await tab(page, 'load'); same([await page.isVisible('#noDesigns'), await page.isVisible('#panel-load .unkept'), await page.textContent('#sum-load')], [false, true, 'Not available now']); // not that nothing is saved
    },
    'a bad file leaves everything as it was, and is never followed or run': async ({ visit }) => {
      const page = await visit(); await preset(page, 'plain'); await ready(page); await tab(page, 'load');
      const open = d => page.setInputFiles('#openDesign', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(typeof d === 'string' ? d : JSON.stringify(d)) }), told = text => page.waitForFunction(text => document.querySelector('#loadNote').textContent.includes(text), text);
      await open('{"version":'); await told('not a design'); await open({ version: 99, set: { width: 90 } }); await told('newer version'); same(await page.inputValue('#designName'), 'Plain box');
      const bad = '<img src=x onerror=window.hurt=1>', plate = { front: 'plate', back: 'plate', left: bad, right: 'plain' };
      await open({ version: 2, name: bad, set: { width: 150, depth: bad, walls: plate, boxInk: 'x', lid: true, lidText: 'x', lidFont: bad }, inks: [{ id: 'x', name: bad, hex: '#ff0000' }], faces: { front: { picture: 'a', name: bad, label: bad, matches: { '#112233': 'x' }, order: ['x'] }, back: { picture: 'b', name: 'b' } }, pictures: { a: 'https://example.com/a.png', b: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' } });
      await ready(page); same(await page.inputValue('#designName'), bad); same(await page.inputValue('#width'), '150');
      const said = await page.locator('#told p').allTextContents(); for (const words of [/front picture was left out/, /Depth, Style of the left wall/, /is not on this computer/, /not one of your filaments/]) ok(said.some(line => words.test(line)), `${words} in ${said.join(' / ')}`);
      ok(!said.some(line => /back picture/.test(line)), 'the good picture stays'); await save(page); await tab(page, 'load'); await row(page, bad).waitFor();
      same(await page.evaluate(() => [window.hurt, document.querySelectorAll('#editor img').length]), [undefined, 0]);
      // One that is another size than it says it is, once the browser has looked.
      await page.evaluate(() => Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', { get: () => 20000 })); await openRow(page, bad); await page.waitForFunction(() => /back picture was left out because it is damaged/.test(document.querySelector('#told').textContent));
    },
  };
}
