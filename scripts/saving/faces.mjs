// The checks that a faceplate or the lid comes back with its picture, text, filaments and print
// order. Run by check-saving.mjs.
import { deepStrictEqual as same, ok, match } from 'node:assert';
import { readFileSync } from 'node:fs';
import {
  image, ready, preset, tab, question, answer, names, row, set, save, saved, choose, said, last, leave,
  openRow, isNamed, stored, slowStorage, parts, settings, decorate,
} from './page.mjs';

export const faceTests = {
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
};
