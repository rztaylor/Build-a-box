// The check of the gallery of pictures, on both pages, straight from the folder: that
// every picture opens and gives a closed solid at a small, a usual and a large wall, that
// one goes where it was chosen for and stays in a saved design, and that the gallery works
// by keyboard, on a narrow page and without the network. Run it after a change to the
// gallery, its pictures or the mesh engine. It needs Playwright; pass its path, and the
// browsers to use if not all three. Any other words choose the checks that have them in
// their name, so they can run side by side. Those of the solids are best run last or alone,
// as each uses all the processor.
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/check-gallery.mjs chromium
import { deepStrictEqual as same, ok, match } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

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
    const visit = async (url = MAKER) => { const page = await context.newPage(); page.on('pageerror', e => errors.push(String(e))); await page.goto(url); return page; };
    let fault = '';
    try { await test({ visit }); same(beyond, [], 'nothing goes over the network'); same(errors, [], 'no errors'); } catch (e) { fault = e.stack.split('\n').slice(0, 12).join('\n      '); failures++; }
    console.log(`${fault ? 'FAIL' : 'pass'}  ${name}: ${title}${fault ? '\n      ' + fault : ''}`);
    await context.close();
  }
  await browser.close();
}
process.exitCode = failures ? 1 : 0;

function tests() {
  // ---------- the pictures, as they are in the folder ----------
  const FOLDERS = { nature: 'Nature', retro: 'Retro and pop culture', abstract: 'Abstract and geometric', imagination: 'Imagination and scenery' }, SHAPES = ['square', 'wide', 'tall'];
  const PICTURES = Object.entries(FOLDERS).flatMap(([folder, theme]) => readdirSync(new URL(`images/gallery/${folder}/`, root)).filter(f => f.endsWith('.svg')).sort().map(file => {
    const svg = readFileSync(new URL(`images/gallery/${folder}/${file}`, root), 'utf8'), [, width, height] = /width="([\d.]+)" height="([\d.]+)"/.exec(svg), across = width / height;
    return { theme, svg, across, shape: across > 1.34 ? 'wide' : across < 0.84 ? 'tall' : 'square', name: /<title[^>]*>(.*?)<\/title>/.exec(svg)[1] };
  }));
  const named = name => PICTURES.find(p => p.name === name), of = shape => PICTURES.filter(p => p.shape === shape), labelOf = name => `“${name}” from the gallery`;

  // ---------- using the pages ----------
  // The page waits a moment after a change before it starts, by its own clock.
  const ready = async page => { await page.evaluate(() => new Promise(done => setTimeout(done, 250))); await page.waitForFunction(() => /^Ready/.test(document.querySelector('#status').textContent) && !document.querySelector('[data-get][aria-disabled=true]')); };
  const tab = (page, id) => page.click('#tab-' + id), focused = page => page.evaluate(() => document.activeElement.textContent.trim());
  async function start(page, id) { await page.click(`#presets button:has(img[src$="/${id}.png"])`); await ready(page); if (await page.isVisible('#tab-picture')) await tab(page, 'picture'); }
  const shows = (page, shape) => page.waitForSelector(`dialog[open] .shelves[data-shape=${shape}] button`);
  const open = async (page, shape) => { await page.click('#fromGallery'); await shows(page, shape); };
  const turn = async (page, shape) => { await page.click(`.shapes [data-shape=${shape}]`); await shows(page, shape); };
  const tile = (page, name) => page.getByRole('dialog', { name: 'Choose a picture' }).getByRole('button', { name, exact: true });
  const arrives = (page, label) => page.waitForFunction(label => document.querySelector('#name').textContent === label, label);
  const choose = async (page, name) => { await tile(page, name).click(); await arrives(page, labelOf(name)); };
  const faces = page => page.evaluate(() => { const { faces } = JSON.parse(localStorage['pen-holder-maker']); for (const f of Object.values(faces)) delete f.picture; return faces; });
  async function download(page, at) { const [file] = await Promise.all([page.waitForEvent('download'), page.click(at)]); return [file.suggestedFilename(), readFileSync(await file.path())]; }
  async function parts(page) { // every part on the list, as its file name and what is in the file
    await ready(page);
    const all = {};
    for (const key of await page.locator('[data-get]').evaluateAll(all => all.map(b => b.dataset.get))) { const [name, bytes] = await download(page, `[data-get="${key}"]`); all[name] = createHash('sha256').update(bytes).digest('hex'); }
    return all;
  }

  // ---------- the solids ----------
  // Turns every picture into the faceplate that the maker would make for the front of a box
  // of this size, with the filaments and settings it starts with, several at a time. `more`
  // has other settings. If those give the lid a picture, the lid is made instead.
  const solids = async (visit, width, height, more = {}) => {
    const page = await visit(), { made, faults } = await page.evaluate(async ([shapes, width, height, more]) => {
      for (const shape of shapes) await new Promise((done, fail) => { document.head.append(Object.assign(document.createElement('script'), { src: `../images/gallery/${shape}.js`, onload: done, onerror: fail })); });
      const set = { ...Object.fromEntries(SETTINGS.map(s => [s.name, s.initial])), ...OTHER, width, height, ...more }, box = boxFrom(set), onLid = !!box.lidPicture, front = makeBoxParts().sizes(box, 'front'), room = onLid && makeBoxParts().pictureRoom(box);
      const z = onLid ? { pictureWidth: room.width, pictureHeight: room.height, tongueWidth: box.width, tongueHeight: box.depth } : front, perMm = Math.min(10, 1800 / Math.max(z.pictureWidth, z.pictureHeight));
      const [W, H] = [z.pictureWidth, z.pictureHeight].map(v => Math.round(v * perMm)), files = makePictureFiles(), all = Object.values(GALLERY).flat(), faults = [];
      const options = {
        ...conversionOf(set, { ...set, overrides: {}, order: [] }), filaments: set.inks.map(({ id, hex }) => ({ id, hex })), keepDrawn: true, placeNew: true,
        width: z.pictureWidth, height: z.pictureHeight, ...onLid ? { thickness: box.lid, step: box.lidPicture.step, levelsOnly: true } : { thickness: box.plate, step: box.step, side: z.reach, below: z.reach + box.gap },
      };
      const worker = URL.createObjectURL(new Blob([`${engineText()}\n${makePatterns}\n${boxPartsText()}
        const engine = makeEngine(), parts = makeBoxParts(engine.solid, makePatterns()), box = ${JSON.stringify(onLid && box)};
        onmessage = ({ data }) => { try { const picture = engine.convert(data), { levels } = picture, { open, forced, volume } = box ? parts.makeLid({ ...box, picture }) : picture; postMessage({ open, forced, volume, high: levels.at(-1).to }); } catch (e) { postMessage({ error: String(e) }); } };`], { type: 'text/javascript' }));
      let made = 0;
      await Promise.all(Array.from({ length: Math.max(1, navigator.hardwareConcurrency - 2) }, async () => {
        const engine = new Worker(worker);
        for (let next; (next = all.pop());) {
          const [, name, svg] = next, { canvas } = await files.open(svg), g = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true });
          const scale = Math.max(W / canvas.width, H / canvas.height), [w, h] = [canvas.width * scale, canvas.height * scale];
          g.imageSmoothingQuality = 'high'; g.drawImage(canvas, (W - w) / 2, (H - h) / 2, w, h);
          const out = await new Promise(done => { engine.onmessage = e => done(e.data); engine.postMessage({ img: g.getImageData(0, 0, W, H).data, W, H, imageKey: name, options }); });
          if (out.error || out.open || out.forced || !(out.volume > 0 && out.volume <= z.tongueWidth * z.tongueHeight * out.high)) faults.push(`${name}: ${JSON.stringify(out)}`);
          made++;
        }
      }));
      return { made, faults };
    }, [SHAPES, width, height, more]);
    same([made, faults], [PICTURES.length, []]);
  };

  return {
    'every picture opens from disk, and shows in the gallery with its name under its theme': async ({ visit }) => {
      const page = await visit(); await start(page, 'pictures'); ok(PICTURES.length >= 192);
      for (const [i, shape] of SHAPES.entries()) {
        await (i ? turn : open)(page, shape);
        const seen = await page.evaluate(async () => { const all = []; for (const b of document.querySelectorAll('.shelf button')) { const img = b.querySelector('img'); await img.decode(); all.push([b.closest('section').querySelector('h3').textContent, b.textContent, img.naturalWidth / img.naturalHeight]); } return all; });
        same(seen.map(([theme, name]) => [theme, name]), of(shape).map(p => [p.theme, p.name])); ok(seen.every(([, name, across]) => Math.abs(across / named(name).across - 1) < 0.01));
      }
      const sizes = await page.evaluate(async () => { const { open } = makePictureFiles(), all = []; for (const [, name, svg] of Object.values(GALLERY).flat()) { const { canvas: { width, height }, note } = await open(svg); all.push([name, width, height, note]); } return all; });
      same(sizes.length, PICTURES.length); for (const [name, width, height, note] of sizes) ok(Math.max(width, height) >= 2400 && Math.abs(width / height / named(name).across - 1) < 0.01 && !note, `${name}: ${width} × ${height} ${note}`);
    },
    'the shape closest to that of the wall is offered first': async ({ visit }) => {
      const page = await visit(); await start(page, 'pictures');
      for (const [width, height, shape, words] of [[160, 100, 'wide', 'Wide'], [110, 100, 'square', 'Nearly square'], [120, 200, 'tall', 'Tall'], [400, 40, 'wide', 'Wide']]) {
        await tab(page, 'box'); await page.fill('#width', String(width)); await page.fill('#height', String(height)); await ready(page); await tab(page, 'picture'); await open(page, shape);
        same(await page.locator('.shapes [aria-pressed=true]').textContent(), words); match(await page.locator('#pictureGalleryAdvice').textContent(), new RegExp(`^${words} pictures suit the front wall best`));
        await page.keyboard.press('Escape');
      }
      // Each wall of a box by its own shape.
      await tab(page, 'box'); for (const [id, v] of [['width', 200], ['depth', 60], ['height', 110]]) await page.fill('#' + id, String(v));
      await ready(page); await tab(page, 'picture');
      await page.click('[data-plate=left]'); await open(page, 'tall'); match(await page.locator('#pictureGalleryAdvice').textContent(), /^Tall pictures suit the left wall best/);
      await page.keyboard.press('Escape'); await page.click('[data-plate=front]'); await open(page, 'wide');
    },
    'a picture goes on the wall being worked on, just like a chosen file, and the others stay as they are': async ({ visit }) => {
      const page = await visit(), other = await visit(), name = 'Kingfisher', plate = all => Object.entries(all).filter(([file]) => file.includes('-right-')).map(([, sum]) => sum);
      for (const p of [page, other]) {
        await start(p, 'pictures'); await p.click('[data-plate=right]'); await p.focus('#box'); for (const key of ['+', '+', 'ArrowLeft']) await p.keyboard.press(key);
        await p.click('summary:text("Colours and print order")'); await p.selectOption('#colours', '3'); await ready(p);
      }
      const before = await parts(page), was = await faces(page); ok(was.right.zoom > 1 && was.right.colours === 3);
      await open(page, 'square'); await choose(page, name);
      await page.waitForFunction(() => document.querySelector('#placed').textContent); same(await page.locator('#placed').textContent(), `The right wall now has ${labelOf(name)}.`);
      same(await page.evaluate(() => [document.activeElement.id, document.querySelector('#placed').getAttribute('role')]), ['fromGallery', 'status']);
      const after = await parts(page), now = await faces(page); same({ ...now, right: 0 }, { ...was, right: 0 });
      same(now.right, { ...was.right, name, label: labelOf(name), zoom: 1, panX: 0.5, panY: 0.5, colours: 0, matches: {}, order: [] });
      const alike = Object.keys(before).filter(file => !file.includes('-right-')); same(alike.map(file => after[file]), alike.map(file => before[file])); same(Object.keys(after).length, Object.keys(before).length);
      ok(`${name}-right-faceplate.stl` in after); ok(plate(after)[0] !== plate(before)[0]);
      await other.setInputFiles('#file', { name: 'own.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(named(name).svg) }); await arrives(other, 'own.svg'); same(plate(await parts(other)), plate(after));
    },
    'a colour of a gallery picture is matched by hand, and comes back with the picture in a saved design': async ({ visit }) => {
      let page = await visit(); const name = 'Tropical Toucan', other = 'Red Poppies', matches = () => page.locator('#matches select').evaluateAll(all => all.map(s => [s.dataset.match, s.value])), whole = () => page.locator('#whole').evaluate(c => c.toDataURL());
      await start(page, 'pictures'); await open(page, 'square'); await choose(page, name); await ready(page);
      await page.click('summary:text("Colours and print order")'); const all = await matches(), used = all.map(([, id]) => id); ok(all.length > 1);
      for (const [i, [, ink]] of all.entries()) { // each colour in turn
        const free = (await page.locator(`#match${i} option`).evaluateAll(all => all.map(o => o.value))).find(id => id !== ink && !used.includes(id));
        await page.selectOption(`#match${i}`, free); used.push(free); await ready(page); same((await matches())[i], [all[i][0], free]);
      }
      const chosen = await matches(), picture = await whole(), files = await parts(page);
      const again = async () => { await tab(page, 'picture'); same(await page.locator('#name').textContent(), labelOf(name)); await ready(page); same([await matches(), await whole()], [chosen, picture]); same(await parts(page), files); };
      await tab(page, 'save'); await page.fill('#designName', 'Toucans'); await page.click('#saveDesign'); await page.waitForFunction(() => /^Saved as/.test(document.querySelector('#savedNote').textContent));
      const [, file] = await download(page, '#exportDesign');
      await page.close(); page = await visit(); await page.click('#carryOn'); await again(); // the last box, after a reload
      await open(page, 'square'); same(await tile(page, name).getAttribute('aria-pressed'), 'true'); same(await page.locator('.shelf [aria-pressed=true]').count(), 1); await choose(page, other); await ready(page);
      const reopen = async how => { await tab(page, 'load'); await how(); await page.click('#question button:text-is("Open without saving")').catch(() => {}); await page.waitForFunction(label => document.querySelector('#name').textContent === label, labelOf(name)); await again(); };
      await reopen(() => page.click('#designs li button:text-is("Open")'));
      await open(page, 'square'); await choose(page, other); await ready(page);
      await reopen(() => page.setInputFiles('#openDesign', { name: 'x.json', mimeType: 'application/json', buffer: file }));
    },
    'a wall that shows text gets a picture from the gallery only when that is wanted': async ({ visit }) => {
      const page = await visit(), placed = () => page.locator('#placed').textContent(), from = () => page.inputValue('#plateFrom'), [first, second, third] = ['Octopus', 'Kingfisher', 'Forest Stag'];
      await start(page, 'pictures'); await page.selectOption('#plateFrom', 'text'); await page.fill('#plateText', 'TEA'); await ready(page); ok(await page.isHidden('#fromGallery'));
      await page.selectOption('#plateFrom', 'picture'); await open(page, 'square'); await choose(page, first); await ready(page); same([await from(), await placed()], ['picture', `The front wall now has ${labelOf(first)}.`]);
      // Text is chosen while the picture is on its way. The text stays, and nothing else is said.
      await open(page, 'square'); await tile(page, second).evaluate(async b => { b.click(); await new Promise(done => setTimeout(done)); const from = document.querySelector('#plateFrom'); from.value = 'text'; from.dispatchEvent(new Event('input', { bubbles: true })); }); await arrives(page, labelOf(second)); await ready(page);
      same([await from(), await placed(), await page.inputValue('#plateText'), (await faces(page)).front.label], ['text', '', 'TEA', labelOf(second)]);
      await page.selectOption('#plateFrom', 'picture'); await ready(page); await open(page, 'square'); same(await tile(page, second).getAttribute('aria-pressed'), 'true'); await page.keyboard.press('Escape');
      // One that is dropped on text shows, and is said where it is read out in every section.
      await page.selectOption('#plateFrom', 'text'); await page.evaluate(svg => dispatchEvent(Object.assign(new Event('drop', { cancelable: true }), { dataTransfer: { files: [new File([svg], 'own.svg', { type: 'image/svg+xml' })] } })), named(third).svg); await tab(page, 'box');
      await arrives(page, 'own.svg'); same([await from(), await placed()], ['picture', 'The front wall now has own.svg.']); ok(await page.evaluate(() => !document.querySelector('#placed').closest('[hidden]')));
    },
    'a picture goes to the lid only when the lid is worked on': async ({ visit }) => {
      const page = await visit(), placed = () => page.locator('#placed').textContent(), names = async () => Object.fromEntries(Object.entries(await faces(page)).map(([s, f]) => [s, f.label])), status = () => page.locator('#status').textContent();
      const drop = (label, name = 'Octopus') => page.evaluate(([label, svg]) => dispatchEvent(Object.assign(new Event('drop', { cancelable: true }), { dataTransfer: { files: [new File([svg], label, { type: 'image/svg+xml' })] } })), [label, named(name).svg]);
      const lands = async (side, label) => { await page.waitForFunction(words => document.querySelector('#placed').textContent === words, `The ${side} now has ${label}.`); await ready(page); };
      await start(page, 'plain'); await tab(page, 'lid'); await page.check('#lid'); await page.selectOption('#lidDecor', 'picture'); await ready(page); await drop('lid.svg'); await lands('lid', 'lid.svg');
      await tab(page, 'picture'); await open(page, 'wide'); await page.keyboard.press('Escape'); same(await page.locator('#fit option').allTextContents(), ['Crop to fill', 'Show the whole image']);
      // With only plain walls, one that is dropped in Outer walls is for nothing, and that is said.
      await tab(page, 'walls'); await drop('wall.svg'); same([await status(), await names()], ['Give a wall a faceplate first, under Outer walls. To change the picture on the lid, open Lid.', { lid: 'lid.svg' }]);
      // With a faceplate it goes there, also from a plain wall, and also if the lid was picked in the list.
      await page.click('[data-wall=right]'); if (!await page.isVisible('[data-style=plate]')) await page.click('#styles summary'); await page.click('[data-style=plate]'); await ready(page); await page.click('[data-wall=front]'); await page.click('[data-view=lid]');
      await drop('wall.svg'); await lands('right wall', 'wall.svg'); same(await names(), { right: 'wall.svg', lid: 'lid.svg' }); same(await page.locator('[data-plate][aria-pressed=true]').getAttribute('data-plate'), 'right');
      await tab(page, 'lid'); await drop('new.svg'); await lands('lid', 'new.svg'); same(await names(), { right: 'wall.svg', lid: 'new.svg' });
      // The base layer is that of a faceplate, so it is out of sight for the lid. If it is wrong, the way to it is shown.
      await tab(page, 'picture'); await page.click('#panel-picture summary:text("Fine-tune")'); same([await page.isVisible('#thickness'), await page.isVisible('#step')], [false, true]);
      // A height that is left empty, or layers of none, are not told as a number.
      const fresh = await page.inputValue('#step'), layer = await page.inputValue('#layer'), told = async () => { await page.waitForSelector('#why'); await tab(page, 'lid'); const text = await page.textContent('#lidPictureNote'); await tab(page, 'picture'); return text.split('. ')[0]; };
      const higher = by => `The lid itself is the lowest filament of the picture, and each of the others stands ${by}higher`;
      await page.fill('#step', ''); same(await told(), higher('')); await page.fill('#step', fresh); await page.fill('#layer', '0'); same(await told(), higher('')); await page.fill('#layer', layer); await ready(page);
      await tab(page, 'lid'); same((await page.textContent('#lidPictureNote')).split('. ')[0], higher(`${fresh} mm `)); await tab(page, 'picture');
      await page.click('[data-plate=right]'); await page.fill('#thickness', '99'); await page.waitForSelector('#why'); same(await page.locator('#thickness').getAttribute('aria-invalid'), 'true');
      await page.click('[data-plate=lid]'); ok(await page.isHidden('#thickness') && await page.isVisible('#why')); same(await page.locator('#whichPlate').getAttribute('aria-describedby'), 'why');
      await tab(page, 'box'); await page.click('#status button'); same(await page.locator('[data-plate][aria-pressed=true]').getAttribute('data-plate'), 'right'); await page.fill('#thickness', '2'); await ready(page); same(await page.locator('#why').count(), 0);
    },
    'the image converter offers the same gallery': async ({ visit }) => {
      const page = await visit(CONVERTER); await ready(page); await open(page, 'wide'); match(await page.locator('#pictureGalleryAdvice').textContent(), /^Wide pictures suit this plate best/);
      await choose(page, 'Canal Houses'); await ready(page); same(await page.evaluate(() => [document.activeElement.id, document.querySelector('#name').getAttribute('role'), document.querySelector('#told').textContent]), ['fromGallery', 'status', '']);
      const [name, bytes] = await download(page, '#stl'); same(name, 'Canal Houses.stl'); ok(bytes.length > 1000);
      const [hex, ink] = await page.locator('#match1').evaluate(s => [s.dataset.match, s.value]), other = (await page.locator('#match1 option').evaluateAll(all => all.map(o => o.value))).find(id => id !== ink);
      await page.selectOption('#match1', other); await ready(page); same(await page.locator('#match1').evaluate(s => [s.dataset.match, s.value]), [hex, other]);
      await page.fill('#width', '60'); await open(page, 'tall'); await turn(page, 'wide'); same(await tile(page, 'Canal Houses').getAttribute('aria-pressed'), 'true');
      await page.click('dialog button:text-is("Close")'); same(await page.locator('#name').textContent(), labelOf('Canal Houses')); same(await page.evaluate(() => document.activeElement.id), 'fromGallery');
    },
    'the gallery works by keyboard, and gives names, themes and shapes to a screen reader': async ({ visit }) => {
      const page = await visit(), press = async (...keys) => { for (const key of keys) await page.keyboard.press(key); return focused(page); }, square = of('square').map(p => p.name), at = () => page.evaluate(() => { const b = document.activeElement.getBoundingClientRect(), s = document.querySelector('.shelves').getBoundingClientRect(), h = document.activeElement.closest('section').querySelector('h3').getBoundingClientRect(); return b.top >= Math.max(s.top, h.bottom) - 1 && b.bottom <= s.bottom + 1; });
      await start(page, 'pictures'); await page.focus('#fromGallery'); await press('Enter'); await shows(page, 'square'); same(await focused(page), square[0]);
      same([await press('ArrowRight', 'ArrowRight'), await press('ArrowLeft'), await press('ArrowLeft', 'ArrowLeft')], [square[2], square[1], square[0]]);
      // One stop for each theme, where it was left.
      const first = Object.values(FOLDERS).map(theme => of('square').find(p => p.theme === theme).name); await press('ArrowRight');
      same([await press('Tab'), await press('Tab'), await press('Tab'), await press('Shift+Tab', 'Shift+Tab', 'Shift+Tab')], [first[1], first[2], first[3], square[1]]); await press('ArrowLeft');
      const columns = await page.locator('.shelf').first().evaluate(e => getComputedStyle(e).gridTemplateColumns.split(' ').length);
      same([await press('ArrowDown'), await press('ArrowRight', 'ArrowUp')], [square[columns], square[1]]);
      for (let i = 0; i < 6; i++) { await press('ArrowDown'); ok(await at(), 'the picture reached is in view'); }
      for (let i = 0; i < 6; i++) { await press('ArrowUp'); ok(await at(), 'the picture reached is in view'); }
      same([await press('End'), await press('ArrowRight'), await press('Home')], [square.at(-1), square.at(-1), square[0]]);
      same([await press('Shift+Tab'), await press('Space')], ['Tall', 'Tall']); await shows(page, 'tall'); same(await focused(page), 'Tall');
      const dialog = page.getByRole('dialog', { name: 'Choose a picture' }), shapes = dialog.getByRole('group', { name: 'Shape of the pictures' });
      same(await shapes.getByRole('button', { pressed: true }).allTextContents(), ['Tall']);
      for (const theme of Object.values(FOLDERS)) same(await dialog.getByRole('group', { name: theme, exact: true }).getByRole('button').count(), of('tall').filter(p => p.theme === theme).length);
      ok(await dialog.getByRole('group', { name: 'Nature' }).getByRole('button', { name: 'Royal Plumes', exact: true }).isVisible());
      same(await press('Tab'), of('tall')[0].name); await press('Escape'); same([await page.isVisible('dialog'), await page.evaluate(() => document.activeElement.id), await page.locator('#name').textContent()], [false, 'fromGallery', 'Showing a sample picture']);
      await press('Enter'); await shows(page, 'square'); await press('ArrowRight', 'Enter'); await arrives(page, labelOf(square[1])); same(await page.evaluate(() => document.activeElement.id), 'fromGallery');
    },
    'the gallery fits a narrow page, and a very low one': async ({ visit }) => {
      for (const url of [MAKER, CONVERTER]) {
        const page = await visit(url); if (url === MAKER) await start(page, 'pens'); else await ready(page);
        for (const [width, height] of [[390, 844], [320, 568], [844, 390], [320, 256]]) {
          await page.setViewportSize({ width, height }); await page.locator('#fromGallery').scrollIntoViewIfNeeded(); await open(page, 'wide');
          for (const shape of SHAPES) {
            await turn(page, shape); await page.locator('.shelf button').last().scrollIntoViewIfNeeded();
            const wrong = await page.evaluate(() => { const d = document.querySelector('.picturegallery'), fits = e => e.scrollWidth <= e.clientWidth, box = d.getBoundingClientRect();
              return [!(box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight) && 'the dialog is off the page', ![d, ...d.querySelectorAll('.top,.shapes,.shelves')].every(fits) && 'it is wider than the page', [...d.querySelectorAll('button')].some(b => b.offsetHeight < 44 || b.offsetWidth < 44 || b.scrollWidth > b.clientWidth) && 'a button is too small'].filter(Boolean); });
            same(wrong, [], `${width} × ${height}, ${shape}`);
          }
          await page.locator('.shelf button').last().click(); await arrives(page, labelOf(of('tall').at(-1).name));
        }
        await page.close();
      }
    },
    'the pictures are only loaded when the gallery is opened, one shape at a time': async ({ visit }) => {
      for (const url of [MAKER, CONVERTER]) {
        const page = await visit(url), loaded = () => page.evaluate(() => Object.keys(globalThis.GALLERY || {})), scripts = () => page.locator('script[src*="images/gallery"]').count();
        if (url === MAKER) await start(page, 'pens'); else await ready(page);
        same([await loaded(), await scripts()], [[], 0]); await open(page, 'wide'); same(await loaded(), ['wide']); await turn(page, 'square'); await turn(page, 'wide'); same([await loaded(), await scripts()], [['wide', 'square'], 2]);
      }
    },
    'a gallery that is slow or missing says so, and can be closed and tried again': async ({ visit }) => {
      const page = await visit(), state = page.locator('.picturegallery .state'); await start(page, 'pens');
      // The script files are not found, and later only come when they are let go.
      await page.evaluate(() => { const append = document.head.append; document.head.append = function (script) { if (window.held) held.push({ shape: /(\w+)\.js$/.exec(script.src)[1], append: () => new Promise(done => { script.addEventListener('load', done); append.call(this, script); }) }); else { script.src += '.gone'; append.call(this, script); } }; });
      await page.click('#fromGallery'); await page.waitForFunction(() => /^The pictures are not there/.test(document.querySelector('.picturegallery .state').textContent)); same(await state.getAttribute('role'), 'status');
      await page.keyboard.press('Escape'); await page.evaluate(() => { window.held = []; });
      await page.click('#fromGallery'); same(await state.textContent(), 'Opening the gallery…'); await page.click('.shapes [data-shape=tall]'); await page.keyboard.press('Escape'); await page.click('#fromGallery'); // closed, and opened again, before anything has come
      // The shape that is wanted comes first, and the other one after it, which must change nothing. Then one comes after the gallery was closed for good.
      const come = shape => page.evaluate(async shape => { const go = held.splice(held.findIndex(h => h.shape === shape), 1)[0]; await go.append(); await new Promise(done => setTimeout(done)); }, shape);
      const there = async shape => same(await page.evaluate(() => [document.querySelector('.picturegallery .state').textContent, document.querySelector('.shelves').dataset.shape, document.querySelectorAll('.shelf button').length]), ['', shape, of(shape).length]);
      await come('wide'); await there('wide'); await come('tall'); await there('wide');
      await page.click('.shapes [data-shape=square]'); await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('.shelf')); await come('square'); same(await page.locator('.shelf, dialog[open]').count(), 0);
      await open(page, 'wide'); await choose(page, 'Grand Prix');
    },
    'the gallery can be opened again at once, and a key held down does nothing more': async ({ visit }) => {
      const page = await visit(), name = () => page.locator('#name').textContent(), whole = async () => { await shows(page, 'square'); same(await page.locator('.shelf button').count(), of('square').length); };
      await start(page, 'pictures'); await open(page, 'square');
      for (let i = 0; i < 20; i++) { await Promise.all([page.keyboard.press('Escape'), page.keyboard.press('Enter')]); await whole(); }
      // Closed as the browser does it, by its button and by choosing, each time opened again before anything else can happen.
      for (const how of ['dialog.close()', 'dialog.querySelector("[data-close]").click()', 'dialog.querySelectorAll(".shelf button")[3].click()']) {
        await page.evaluate(how => { const dialog = document.querySelector('.picturegallery'); eval(how); document.querySelector('#fromGallery').click(); }, how); await whole();
      }
      await arrives(page, labelOf(of('square')[3].name)); await choose(page, 'Octopus'); same(await page.isVisible('dialog'), false);
      same(await page.evaluate(async () => { // whoever asked first is answered too
        const { choose } = makePictureGallery(), ask = () => choose({ width: 1, height: 1, space: 'it', from: document.querySelector('#fromGallery') }), first = ask(), dialog = [...document.querySelectorAll('.picturegallery')].at(-1);
        dialog.close(); const second = ask(), answers = [await Promise.race([first, new Promise(done => setTimeout(done, 1000, 'none'))]), dialog.open]; dialog.close(); answers.push(await second); dialog.remove(); return answers;
      }), [null, true, null]);
      const hold = async key => { for (let i = 0; i < 5; i++) await page.keyboard.down(key); await page.keyboard.up(key); await page.waitForTimeout(100); };
      for (const [key, chosen] of [['Enter', 2], ['Space', 5]]) {
        const before = await name(); await page.focus('#fromGallery'); await hold(key); await whole(); same(await name(), before, `${key} held on the button`);
        await page.locator('.shelf button').nth(chosen).focus(); await hold(key); await arrives(page, labelOf(of('square')[chosen].name)); same(await page.isVisible('dialog'), false, `${key} held on a picture`);
      }
    },
    'every picture is a closed solid on a small wall': async ({ visit }) => solids(visit, 50, 34.6),
    'every picture is a closed solid on a usual wall': async ({ visit }) => solids(visit, 160, 100),
    'every picture is a closed solid on a large wall': async ({ visit }) => solids(visit, 400, 400),
    // This one takes the longest and the most of the processor, so it stays the last.
    'every picture is a closed solid on the largest lid': async ({ visit }) => solids(visit, 400, 60, { depth: 400, lid: true, lidDecor: 'picture' }),
  };
}
