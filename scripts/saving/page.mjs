// Uses the maker's page as a person would, for the checks in this folder: chooses a box, fills in a
// setting, saves, opens, leaves, and waits until what was asked for is there.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../..', import.meta.url);
export const MAKER = new URL('maker/index.html', root).href, image = name => fileURLToPath(new URL(`images/${name}.png`, root));

// The page waits a moment after a change before it starts. Its own clock is used, which a busy computer cannot put out of step.
export const ready = async page => { await page.evaluate(() => new Promise(done => setTimeout(done, 250))); await page.waitForFunction(() => document.querySelector('#status').textContent === 'Ready to print' && !document.querySelector('[data-get][aria-disabled=true]')); };
export const preset = (page, id) => page.click(`#presets button:has(img[src$="/${id}.png"])`), tab = (page, id) => page.click('#tab-' + id);
export const question = async page => { await page.waitForSelector('#question[open]'); return page.locator('#question').textContent(); };
export const answer = (page, text) => page.click(`#question button:text-is("${text}")`), names = page => page.locator('#designs b').allTextContents();
export const row = (page, name) => page.locator('#designs li').filter({ has: page.locator(`b:text-is("${name}")`) });
export const set = async (page, id, value) => { await page.fill('#' + id, String(value)); await page.waitForTimeout(50); };
export const save = async (page, name) => { await tab(page, 'save'); if (name) await page.fill('#designName', name); await page.click('#saveDesign'); };
export const saved = (page, name) => page.waitForFunction(name => document.querySelector('#savedNote').textContent === `Saved as “${name}”.`, name);
export const choose = async (page, name, file = image(name)) => { await tab(page, 'picture'); await page.setInputFiles('#file', file); await page.waitForFunction(name => document.querySelector('#name').textContent === name, file.name || name + '.png'); };
export const said = page => page.locator('#told').textContent(), last = page => page.evaluate(() => JSON.parse(localStorage['pen-holder-maker']));
export const leave = async (page, id) => { await page.click('#again'); await preset(page, id); }, openRow = async (page, name) => { await tab(page, 'load'); await row(page, name).getByText('Open').click(); };
export const isNamed = (page, name) => page.waitForFunction(name => document.querySelector('#designName').value === name, name);
// Stands in for a full disk: the browser ends the transaction in the same way. There is room again once `room` is set.
export const fill = page => page.evaluate(() => { const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (this.name === 'pictures' && !window.room) { this.transaction.abort(); throw new DOMException('full', 'QuotaExceededError'); } return put.apply(this, a); }; });
// Another window takes the front picture of a box away, just before the record is written that it was replaced.
export const takeAway = page => page.evaluate(() => new Promise(done => { indexedDB.open('box-maker').onsuccess = e => {
  const { setItem } = Storage.prototype;
  Storage.prototype.setItem = function (name, text) { if (name === 'box-maker-before') { window.taken = true; e.target.result.transaction('pictures', 'readwrite').objectStore('pictures').delete(['box', JSON.parse(text).faces.front.picture]); } return setItem.call(this, name, text); }; done();
}; }));
// The same, at once, though the box on the page still needs it. A window with an older version of the page can do that.
export const takeNow = page => page.evaluate(() => new Promise(done => { indexedDB.open('box-maker').onsuccess = e => {
  const at = e.target.result.transaction('pictures', 'readwrite'); at.oncomplete = done; at.objectStore('pictures').delete(['box', JSON.parse(localStorage['pen-holder-maker']).faces.front.picture]);
}; }));
// Changes one design where it is kept, as a newer version of the page might have it.
export const alter = (page, name, change) => page.evaluate(([name, change]) => new Promise(done => { indexedDB.open('box-maker').onsuccess = e => {
  const all = e.target.result.transaction('designs', 'readwrite'), rows = all.objectStore('designs'); all.oncomplete = done;
  rows.getAll().onsuccess = e => { const row = e.target.result.find(r => r.name === name); Object.assign(row.design, change.top); Object.assign(row.design.set, change.set); rows.put(row); };
}; }), [name, change]);
// Waits until the front picture, or another, of the box on the page is stored, which takes a moment longer than its settings.
export const stored = (page, side = 'front') => page.evaluate(async side => { for (const start = Date.now(); ;) {
  const key = JSON.parse(localStorage['pen-holder-maker']).faces[side].picture, held = await new Promise(done => { indexedDB.open('box-maker').onsuccess = e => { const at = e.target.result; at.transaction('pictures').objectStore('pictures').get(['box', key]).onsuccess = e => { at.close(); done(e.target.result); }; }; });
  if (held) return;
  if (Date.now() - start > 20000) throw new Error('The picture is not stored');
  await new Promise(done => setTimeout(done, 50));
} }, side);
// The browser’s storage answers after six seconds or not at all, is not there, cannot read pictures, has no room for them or cuts them short.
// With the key of a picture, as text, only that one cannot be read.
export const slowStorage = () => {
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
export const holdBack = (page, most) => page.evaluate(most => { const { get } = IDBObjectStore.prototype; window.held = []; IDBObjectStore.prototype.get = function (...a) {
  const real = get.apply(this, a); if (this.name !== 'pictures' || !Array.isArray(a[0]) || held.length === most) return real;
  const late = {}; held.push(() => { late.result = real.result; late.onsuccess(); }); return late;
}; }, most);
export const held = (page, n) => page.waitForFunction(n => window.held.length === n, n), letGo = (page, i) => page.evaluate(i => window.held[i](), i);
// Every part on the list, as its file name and what is in the file.
export async function parts(page) {
  await ready(page);
  const all = {};
  for (const get of await page.locator('[data-get]').all()) {
    const [file] = await Promise.all([page.waitForEvent('download'), get.click()]);
    all[file.suggestedFilename()] = createHash('sha256').update(readFileSync(await file.path())).digest('hex');
  }
  return all;
}
export const settings = page => page.evaluate(() => { const { signature, known, filaments, held, by, ...design } = JSON.parse(localStorage['pen-holder-maker']); for (const f of Object.values(design.faces)) delete f.picture; return design; });
// A box with two pictures on three walls, one of them see-through, with everything
// about them changed.
export async function decorate(page) {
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
