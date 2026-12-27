// The checks of the pictures that are kept with the designs, also in two windows, without room and
// without storage. Run by check-saving.mjs.
import { deepStrictEqual as same, ok, match } from 'node:assert';
import { readFileSync } from 'node:fs';
import {
  image, ready, preset, tab, question, answer, names, row, set, save, saved, choose, said, last, leave,
  openRow, isNamed, fill, takeAway, stored, slowStorage, holdBack, held, letGo, parts,
} from './page.mjs';

export const pictureTests = {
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
};
