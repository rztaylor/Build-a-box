// The checks of the list of designs, the last box, names, files, and what is asked before a box is
// left. Run by check-saving.mjs.
import { deepStrictEqual as same, ok, match } from 'node:assert';
import {
  image, ready, preset, tab, question, answer, names, row, set, save, saved, choose, said, last, leave,
  openRow, isNamed, fill, alter, stored, parts, decorate,
} from './page.mjs';

export const designTests = {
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
  'two windows with a box each lose neither': async ({ visit }) => {
    const FROM = name => `A box from another window (${name})`, note = page => page.locator('#lastNote').textContent(), closeAll = async (...pages) => { for (const p of pages) await p.close(); };
    const width = async page => { await tab(page, 'box'); return page.inputValue('#width'); }, lists = async (page, ...wanted) => { await tab(page, 'load'); await page.waitForFunction(text => JSON.stringify([...document.querySelectorAll('#designs b')].map(b => b.textContent)) === text, JSON.stringify(wanted)); };
    let a = await visit(), b = await visit();
    await preset(a, 'pens'); await choose(a, 'koi'); await tab(a, 'box'); await set(a, 'width', 171); const files = await parts(a); await stored(a);
    await preset(b, 'plain'); await isNamed(b, 'Plain box'); await tab(b, 'box'); await set(b, 'width', 151); await ready(b); await closeAll(a, b);
    a = await visit(); await a.waitForSelector('#resume:not([hidden])'); match(await note(a), /mm\. Another box, from another window, is under Load design\.$/);
    await a.click('#carryOn'); same([await a.inputValue('#designName'), await width(a)], ['Plain box', '151']); await lists(a, FROM('Pen holder'));
    await openRow(a, FROM('Pen holder')); await answer(a, 'Open without saving'); await isNamed(a, 'Pen holder'); same([await said(a), await width(a)], ['', '171']); same(await parts(a), files);
    // It stays until it is deleted, and then its picture is still that of the box on the page.
    await tab(a, 'load'); a.once('dialog', d => d.accept()); await row(a, FROM('Pen holder')).getByText('Delete').click(); await a.waitForFunction(() => document.querySelectorAll('#designs b').length === 1); await a.reload(); await a.waitForSelector('#resume:not([hidden])'); match(await note(a), /mm$/); await a.click('#carryOn'); same(await parts(a), files);
    // However often they take turns, there is one of each, and none of a window that has its box in the usual place.
    b = await visit(); await b.click('#carryOn'); for (const n of [1, 2, 3]) { await tab(b, 'box'); await set(b, 'width', 180 + n); await tab(a, 'box'); await set(a, 'width', 190 + n); }
    await lists(a, 'The box before this one (Plain box)', FROM('Pen holder')); await lists(b, 'The box before this one (Plain box)');
    await closeAll(b, a); a = await visit(); await a.click('#carryOn'); same(await width(a), '193'); await openRow(a, FROM('Pen holder')); await answer(a, 'Open without saving'); await a.waitForFunction(() => document.querySelector('#width').value === '183'); same(await parts(a).then(Object.keys), Object.keys(files));
    // Both show the same box, and only one changes it. The other is as it was, with its picture.
    await a.evaluate(() => localStorage.clear()); await a.reload(); await preset(a, 'pens'); await choose(a, 'koi'); await tab(a, 'box'); await set(a, 'width', 171); await stored(a);
    b = await visit(); await b.click('#carryOn'); await choose(b, 'heron'); await stored(b); await a.waitForTimeout(500); await closeAll(a, b);
    a = await visit(); await a.click('#carryOn'); same((await last(a)).faces.front.label, 'heron.png'); await openRow(a, FROM('Pen holder')); await answer(a, 'Open without saving'); await a.waitForFunction(() => document.querySelector('#name').textContent === 'koi.png'); same(await parts(a), files);
    // A box is not kept twice if it is saved by name, or never changed. Nor is one that was only offered.
    await a.evaluate(() => localStorage.clear()); await a.reload(); await preset(a, 'pens'); await set(a, 'width', 171); await save(a, 'Mine'); await saved(a, 'Mine'); b = await visit(); const c = await visit(); await preset(b, 'cards'); await isNamed(b, 'Card box'); await tab(b, 'box'); await set(b, 'height', 60);
    await tab(a, 'box'); await set(a, 'width', 172); await save(a); await saved(a, 'Mine'); await closeAll(c); await lists(a, 'Mine', FROM('Card box')); await closeAll(a, b);
    a = await visit(); await a.click('#startLoad'); await openRow(a, 'Mine'); await isNamed(a, 'Mine'); same(await width(a), '172');
  },
  'two windows with a box each lose neither when one is put back as it was': async ({ visit }) => {
    const FROM = 'A box from another window (Pen holder)', to = async (page, width) => { await tab(page, 'box'); await set(page, 'width', width); await page.waitForTimeout(300); };
    // The first one goes back to exactly what the second one started from, after the second has a box of its own.
    let a = await visit(); await preset(a, 'pens'); await to(a, 171); const b = await visit(); await b.click('#carryOn'); await to(b, 180); await to(a, 172); await to(a, 171); await a.close(); await to(b, 181);
    same((await last(b)).set.width, 181); await b.close(); a = await visit(); await a.waitForSelector('#resume:not([hidden])'); match(await a.locator('#lastNote').textContent(), /^181 .*from another window/);
    await a.click('#carryOn'); await openRow(a, FROM); await answer(a, 'Open without saving'); await a.waitForFunction(() => document.querySelector('#width').value === '171');
  },
  'a box from another window can be deleted, and has to fit': async ({ visit }) => {
    const FROM = 'A box from another window (Plain box)', a = await visit(), b = await visit();
    await preset(b, 'plain'); await tab(b, 'box'); await set(b, 'width', 151); await preset(a, 'pens'); await isNamed(a, 'Pen holder'); await tab(a, 'load'); await row(a, FROM).waitFor();
    a.once('dialog', d => d.accept()); await row(a, FROM).getByText('Delete').click(); await a.waitForFunction(() => !document.querySelectorAll('#designs b').length); await b.waitForTimeout(300);
    await tab(a, 'box'); await set(a, 'width', 141); await b.waitForTimeout(300); await tab(a, 'load'); await a.waitForTimeout(300); same(await names(a), []); // it was not wanted, though it is still open there
    await set(b, 'width', 152); await tab(a, 'box'); await a.evaluate(() => { const { setItem } = Storage.prototype; Storage.prototype.setItem = function (name, text) { if (name.startsWith('box-maker-window-')) throw new DOMException('full', 'QuotaExceededError'); return setItem.call(this, name, text); }; });
    await set(a, 'width', 142); match(await said(a), /no room left, so this box is forgotten/); same([(await last(a)).name, (await last(a)).set.width], ['Plain box', 152]);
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
  'a box whose saved design is deleted is asked about': async ({ visit }) => {
    const page = await visit(); await preset(page, 'pens'); await save(page, 'Mine'); await saved(page, 'Mine'); await save(page, 'Other'); await saved(page, 'Other'); await tab(page, 'load'); page.on('dialog', d => d.accept());
    await row(page, 'Mine').getByText('Delete').click(); await page.waitForFunction(() => document.querySelectorAll('#designs b').length === 1); await leave(page, 'plain'); await isNamed(page, 'Plain box'); // another design
    await openRow(page, 'Other'); await isNamed(page, 'Other'); await tab(page, 'load'); await row(page, 'Other').getByText('Delete').click(); await page.waitForFunction(() => !document.querySelectorAll('#designs b').length); await leave(page, 'plain'); match(await question(page), /changes that are not saved/);
    // By another window, while it is open here.
    await answer(page, 'Save and open'); await isNamed(page, 'Plain box'); await openRow(page, 'Other'); await isNamed(page, 'Other');
    const other = await visit(); other.on('dialog', d => d.accept()); await other.click('#startLoad'); await row(other, 'Other').getByText('Delete').click(); await other.waitForFunction(() => !document.querySelectorAll('#designs b').length); await other.close();
    await tab(page, 'load'); await page.waitForFunction(() => !document.querySelectorAll('#designs b').length); await leave(page, 'plain'); match(await question(page), /changes that are not saved/);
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
