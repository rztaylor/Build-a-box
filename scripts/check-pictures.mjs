// The check of opening picture files, on both pages, straight from the folder: that the
// whole drawing of an SVG shows whatever it says about its size, that one that cannot be
// used is refused with the reason and leaves the picture that was there, and that nothing
// goes over the network. Run it after a change to how pictures are opened. It needs
// Playwright; pass its path, and the browsers to use if not all three. Any other words
// choose the checks that have them in their name, so they can run side by side.
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/check-pictures.mjs chromium
import { deepStrictEqual as same, ok, match } from 'node:assert';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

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
    const visit = async (url = CONVERTER) => { const page = await context.newPage(); page.on('pageerror', e => errors.push(String(e))); await page.goto(url); return page; };
    let fault = '';
    try { await test({ visit, beyond }); same(beyond, [], 'nothing goes over the network'); same(errors, [], 'no errors'); } catch (e) { fault = e.stack.split('\n').slice(0, 12).join('\n      '); failures++; }
    console.log(`${fault ? 'FAIL' : 'pass'}  ${name}: ${title}${fault ? '\n      ' + fault : ''}`);
    await context.close();
  }
  await browser.close();
}
process.exitCode = failures ? 1 : 0;

function tests() {
  // ---------- drawings ----------
  // In colours of the starting filaments, with a mark in every corner, so that it can
  // be seen on the page whether all of it is there and where.
  const BLUE = '#1f55a5', GREEN = '#2f8049', WHITE = '#f3f2ec', BLACK = '#1c1c1f';
  const box = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
  const flag = (w, h, x = 0, y = 0) => box(x, y, w, h, WHITE) + box(x, y, w / 2, h / 2, BLUE) + `<ellipse cx="${x + 0.75 * w}" cy="${y + 0.7 * h}" rx="${0.15 * w}" ry="${0.15 * h}" fill="${GREEN}"/>`
    + box(x, y, w / 5, h / 5, BLACK) + box(x + 0.8 * w, y, w / 5, h / 5, GREEN) + box(x, y + 0.8 * h, w / 5, h / 5, GREEN) + box(x + 0.8 * w, y + 0.8 * h, w / 5, h / 5, BLACK);
  const FLAG = [[0.03, 0.03, BLACK], [0.97, 0.03, GREEN], [0.03, 0.97, GREEN], [0.97, 0.97, BLACK], [0.3, 0.3, BLUE], [0.53, 0.47, WHITE], [0.75, 0.7, GREEN], [0.25, 0.75, WHITE]];
  const svg = (attributes, inside) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${attributes}>${inside}</svg>`;
  const file = (name, text, mimeType = 'image/svg+xml') => ({ name, mimeType, buffer: Buffer.from(text) });

  // ---------- using the pages ----------
  const choose = (page, f) => page.setInputFiles('#file', f);
  // What the page gets when a file is dropped on it or pasted. The files are made up, as
  // no browser lets a script put one on the clipboard.
  const hand = how => (page, f) => page.evaluate(([how, name, type, data]) => {
    const files = [new File([Uint8Array.from(atob(data), c => c.charCodeAt(0))], name, { type })];
    document.body.dispatchEvent(Object.assign(new Event(how, { bubbles: true, cancelable: true }), { [how === 'drop' ? 'dataTransfer' : 'clipboardData']: { files } }));
  }, [how, f.name, f.mimeType, f.buffer.toString('base64')]);
  const drop = hand('drop'), paste = hand('paste'), named = page => page.locator('#name').textContent();
  const arrives = (page, name) => page.waitForFunction(name => document.querySelector('#name').textContent === name, name);
  // The page waits a moment after a change before it starts, by its own clock.
  const ready = async page => { await page.evaluate(() => new Promise(done => setTimeout(done, 250))); await page.waitForFunction(() => /^Ready/.test(document.querySelector('#status').textContent)); };
  const told = async (page, words) => { await page.waitForFunction(() => document.querySelector('#told').textContent); match(await page.locator('#told').textContent(), words); };
  const whole = page => page.selectOption('#fit', 'whole'); // the picture uncropped on the plate
  // The colours at some places of a canvas, each as parts of the width and height.
  const colours = (page, id, places) => page.evaluate(([id, places]) => {
    const c = document.querySelector(id), g = c.getContext('2d');
    return places.map(([x, y]) => [...g.getImageData(Math.floor(x * c.width), Math.floor(y * c.height), 1, 1).data]);
  }, [id, places]);
  const shape = (page, id) => page.evaluate(id => { const c = document.querySelector(id); return c.width / c.height; }, id);
  const near = (got, hex, what) => ok([1, 3, 5].every((k, i) => Math.abs(parseInt(hex.slice(k, k + 2), 16) - got[i]) <= 8) && got[3] === 255, `${what}: ${got} is not ${hex}`);
  // The picture is this drawing, whole and in this shape, and so is the plate.
  async function shows(page, across, places, what) {
    const got = await shape(page, '#whole'); ok(Math.abs(got / across - 1) < 0.02, `${what}: ${got} times as wide as high, not ${across}`);
    (await colours(page, '#whole', places)).forEach((c, i) => near(c, places[i][2], `${what}, the picture at ${places[i].slice(0, 2)}`));
    if (page.url() === MAKER) return;
    await ready(page);
    const plate = await shape(page, '#flat'), [w, h] = [Math.min(1, across / plate), Math.min(1, plate / across)];
    (await colours(page, '#flat', places.map(([x, y]) => [0.5 + (x - 0.5) * w, 0.5 + (y - 0.5) * h]))).forEach((c, i) => near(c, places[i][2], `${what}, the plate at ${places[i].slice(0, 2)}`));
  }
  // Each file opens and shows what it should. They are chosen, dropped and pasted in turn.
  async function open(page, files) {
    for (const [i, [name, text, across, places = FLAG]] of files.entries()) {
      await [choose, drop, paste][i % 3](page, file(name + '.svg', text)); await arrives(page, name + '.svg'); await shows(page, across, places, name);
    }
  }
  async function refused(page, bad) {
    await choose(page, file('good.svg', svg('width="160" height="100"', flag(160, 100)))); await arrives(page, 'good.svg'); await ready(page);
    for (const [i, [f, reason]] of bad.entries()) {
      await [choose, drop][i % 2](page, f);
      await page.waitForFunction(source => new RegExp(source).test(document.querySelector('#told').textContent), reason.source).catch(async () => { throw new Error(`${f.name}: “${await page.locator('#told').textContent()}” is not ${reason}`); });
      same([await named(page), await page.locator('#told').getAttribute('class'), await page.isDisabled('#stl')], ['good.svg', 'bad', false], f.name); match(await page.locator('#status').textContent(), /^Ready/);
    }
    await shows(page, 1.6, FLAG, 'the picture that was there');
  }

  // ---------- samples, for both pages ----------
  const SIZED = [
    ['pixels', svg('width="100" height="100"', flag(100, 100)), 1],
    ['paper', svg('width="160mm" height="10cm" viewBox="0 0 80 50"', flag(80, 50)), 1.6],
    ['uneven', svg('width="24.5px" height="10.25" viewBox="0 0 49 20.5"', flag(49, 20.5)), 49 / 20.5],
    ['width-only', svg('width="300" viewBox="0 0 80 50"', flag(80, 50)), 1.6],
    ['styled', svg('width="100%" style="width:300px;height:200px;max-width:50px" viewBox="0 0 60 40"', flag(60, 40)), 1.5],
    ['percent-shapes', svg('width="200" height="100"', box(0, 0, '100%', '100%', GREEN) + box(0, 0, '50%', '100%', BLUE)), 2, [[0.03, 0.5, BLUE], [0.47, 0.97, BLUE], [0.53, 0.03, GREEN], [0.98, 0.98, GREEN]]],
  ];
  const BOXED = [
    ['wide', svg('viewBox="0 0 300 100"', flag(300, 100)), 3], ['tall', svg('viewBox="0 0 100 220"', flag(100, 220)), 1 / 2.2],
    ['icon', svg('viewBox="0,0,24,24" width="100%" height="100%"', flag(24, 24)), 1], ['off-centre', svg('viewBox="-50 -20 100 60"', flag(100, 60, -50, -20)), 100 / 60],
    ['tiny', svg('viewBox="0 0 1.6 1"', flag(1.6, 1)), 1.6], ['long-logo', svg('viewBox="0 0 110.82 16.47"', flag(110.82, 16.47)), 110.82 / 16.47], ['small-logo', svg('viewBox="0 0 7.3 1.4"', flag(7.3, 1.4)), 7.3 / 1.4],
  ];
  const ring = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${WHITE}" stroke="${BLUE}" stroke-width="${r / 2}"/>`, RING = [[0.03, 0.5, BLUE], [0.97, 0.5, BLUE], [0.5, 0.03, BLUE], [0.5, 0.97, BLUE], [0.5, 0.5, WHITE]];
  const SIZELESS = [
    ['plain', svg('', flag(160, 100)), 1.6], ['small', svg('', flag(8, 5)), 1.6], ['negative', svg('', flag(100, 60, -70, -900)), 100 / 60], ['large', svg('', flag(30000, 10000, 5000, 2000)), 3],
    ['far-off', svg('', flag(400, 400, 60000, 9000)), 1], ['percentages', svg('width="100%" height="100%"', flag(160, 100)), 1.6],
    ['outlined', svg('', ring(500, 400, 100)), 1, RING], ['moved', svg('', `<g transform="translate(900 200) scale(3 -3)">${ring(5, 5, 8)}</g>`), 1, RING],
    ['with-hidden', svg('', `<defs>${box(0, 0, 900, 900, BLACK)}</defs><rect width="999" height="999" display="none"/><rect width="999" height="999" fill="none"/>${flag(90, 60, 10, 10)}`), 1.5],
    ['own-background', svg('', `<style>svg{background:${GREEN}}</style>${ring(50, 50, 20)}`), 1, [...RING, [0.02, 0.02, GREEN], [0.98, 0.98, GREEN]]], ['inline-background', svg(`style="background-color:${GREEN}"`, ring(50, 50, 20)), 1, [...RING, [0.02, 0.02, GREEN], [0.98, 0.98, GREEN]]],
    ['own-effects', svg('', `<style>svg{transform:scale(.5);border:9px solid;margin:20px;padding:10px;clip-path:circle(400px)}</style>${flag(160, 100)}`), 1.6],
    ['root-fill', svg('', `<style>:root{fill:${GREEN}}</style><rect width="60" height="40"/>`), 1.5, [[0.05, 0.05, GREEN], [0.9, 0.9, GREEN]]], ['root-colour', svg('', `<style>:root{color:${BLUE}}</style><rect width="60" height="40" fill="currentColor"/>`), 1.5, [[0.05, 0.05, BLUE], [0.9, 0.9, BLUE]]],
    ['backdrop', svg('', box(0, 0, '100%', '100%', GREEN) + box(20, 20, 140, 80, BLUE)), 1.6, [[0.03, 0.03, GREEN], [0.5, 0.5, BLUE], [0.97, 0.97, BLUE], [0.03, 0.97, GREEN]]],
    ['centred', svg('', ring('50%', '50%', 20)), 1, RING],
    ['all-relative', svg('', box(0, 0, '100%', '100%', GREEN) + box(0, 0, '50%', '50%', BLUE)), 1.6, [[0.03, 0.03, BLUE], [0.47, 0.47, BLUE], [0.53, 0.47, GREEN], [0.97, 0.97, GREEN]]],
    ['framed', svg('', `<rect width="100%" height="100%" fill="${GREEN}" stroke="${BLUE}" stroke-width="80"/>`), 1680 / 1080, [[0.02, 0.5, BLUE], [0.5, 0.97, BLUE], [0.5, 0.5, GREEN], [0.1, 0.1, GREEN]]],
  ];
  const HUGE = [
    ['huge', svg('width="20000" height="20000"', flag(20000, 20000)), 1], ['huge-with-view', svg('width="20000" height="12500" viewBox="0 0 16 10"', flag(16, 10)), 1.6],
    ['huge-view', svg('viewBox="0 0 3000000 1000000"', flag(3e6, 1e6)), 3], ['huge-sizeless', svg('', flag(500000, 400000)), 1.25],
  ];
  const DAMAGED = [
    [file('cut.svg', svg('width="100" height="100"', `\n${flag(100, 100)}`).slice(0, 200)), /damaged or incomplete. It cannot be read past line 2\./], [file('crossed.svg', '<svg xmlns="http://www.w3.org/2000/svg">\n\n<g>\n</svg>'), /cannot be read past line 4\./],
    [file('empty.svg', ''), /damaged or incomplete/], [file('words.svg', 'nothing'), /damaged or incomplete/], [file('page.svg', '<html xmlns="http://www.w3.org/1999/xhtml"></html>'), /no SVG in it/], [file('bare.svg', '<svg width="9" height="9"/>'), /first tag needs xmlns/],
    [{ name: 'packed.svgz', mimeType: 'image/svg+xml', buffer: gzipSync(svg('', flag(9, 9))) }, /compressed/],
  ];
  const EMPTY = [
    [file('nothing.svg', svg('width="100" height="100"', '')), /nothing to see in that SVG/], [file('nothing-sizeless.svg', svg('', '<g/>')), /nothing to see in that SVG/], [file('outside.svg', svg('viewBox="0 0 10 10"', box(20, 20, 5, 5, BLUE))), /nothing to see in that SVG/],
    [file('invisible.svg', svg('width="100" height="100"', '<rect width="100" height="100" opacity="0"/>')), /nothing to see in that SVG/], [file('elsewhere.svg', svg('width="100" height="100"', '<image href="photo.png" width="100" height="100"/>')), /not in it, and they are never fetched/],
    [file('online.svg', svg('viewBox="0 0 100 100"', '<image href="https://example.com/photo.png" width="100" height="100"/>')), /not in it, and they are never fetched/],
  ];
  // Everything in an SVG that could ask for something else, or run.
  const reaching = (at, attributes) => `<?xml version="1.0"?><!DOCTYPE svg PUBLIC "x" "${at}/a.dtd"><?xml-stylesheet href="${at}/b.css" type="text/css"?>${svg(`${attributes} onload="top.hurt=1;parent.hurt=1"`, `<style>@import url(${at}/c.css);@font-face{font-family:F;src:url(${at}/d.woff2)}.e{fill:url(${at}/e.svg#p)}</style>
    <script>fetch('${at}/f')</script><script href="${at}/g.js"/>${flag(160, 100)}<image href="${at}/h.png" width="9" height="9"/><image xlink:href="${at}/i.png" width="9" height="9" onerror="parent.hurt=1"/><use href="${at}/j.svg#a"/>
    <filter id="k"><feImage href="${at}/k.png"/></filter><rect class="e" x="20" y="20" width="9" height="9"/><rect x="20" y="20" width="9" height="9" filter="url(#k)" style="mask:url('${at}/l.svg#m')"/><text x="20" y="40" font-size="4" font-family="F">a</text>
    <foreignObject x="20" y="20" width="9" height="9"><div xmlns="http://www.w3.org/1999/xhtml"><img src="${at}/m.png" onerror="parent.hurt=1"/><iframe src="${at}/n.html"/><link rel="stylesheet" href="${at}/o.css"/></div></foreignObject><animate attributeName="x" onbegin="parent.hurt=1"/>`)}`;

  return {
    'an SVG with a stated size shows whole': async ({ visit }) => { const page = await visit(); await whole(page); await open(page, SIZED); },
    'an SVG with only a viewBox shows whole': async ({ visit }) => { const page = await visit(); await whole(page); await open(page, BOXED); },
    'an SVG that says nothing about its size shows whole': async ({ visit }) => { const page = await visit(); await whole(page); await open(page, SIZELESS); },
    'an SVG reaches the edges of its picture and keeps its shape': async ({ visit }) => {
      const page = await visit();
      // The rows and columns of nothing on the left, top, right and bottom.
      const bare = text => page.evaluate(async text => {
        const { canvas: { width: w, height: h }, canvas } = await makePictureFiles().open(text), { data } = canvas.getContext('2d').getImageData(0, 0, w, h), solid = (x, y) => data[(y * w + x) * 4 + 3] === 255;
        const rows = [...Array(h).keys()].filter(y => solid(w >> 1, y)), columns = [...Array(w).keys()].filter(x => solid(x, h >> 1));
        return [columns[0], rows[0], w - 1 - columns.at(-1), h - 1 - rows.at(-1)];
      }, text);
      for (const [name, text] of [...SIZED, ...BOXED, ...SIZELESS.filter(([, , , places]) => !places), ...HUGE]) same(await bare(text), [0, 0, 0, 0], name);
      for (const size of ['width="1.6" height="1"', 'width="160" height="100"']) same(await bare(svg(`${size} viewBox="0 0 10 10"`, flag(10, 10))), [450, 0, 450, 0], `a square in ${size}`);
    },
    'an enormous SVG shows whole': async ({ visit }) => { const page = await visit(); await whole(page); await open(page, HUGE); },
    'the border colour shows through an SVG where it is see-through, and one colour is allowed': async ({ visit }) => {
      const page = await visit(); await whole(page); await page.fill('#behind', GREEN);
      await choose(page, file('icon.svg', svg('viewBox="0 0 160 100"', `<circle cx="80" cy="50" r="40" fill="${BLACK}"/>`))); await arrives(page, 'icon.svg'); await ready(page);
      const [corner, middle] = await colours(page, '#flat', [[0.05, 0.05], [0.5, 0.5]]); near(corner, GREEN, 'the corner'); near(middle, BLACK, 'the middle');
      await choose(page, file('one.svg', svg('viewBox="0 0 160 100"', box(0, 0, 160, 100, BLUE)))); await arrives(page, 'one.svg'); await shows(page, 1.6, [[0.05, 0.05, BLUE], [0.9, 0.9, BLUE]], 'one colour'); same(await page.locator('#told').textContent(), '');
    },
    'an SVG with nothing to see is refused': async ({ visit }) => { const page = await visit(); await whole(page); await refused(page, EMPTY); },
    'a damaged file is refused with the reason': async ({ visit }) => {
      const page = await visit(); await whole(page); await refused(page, [...DAMAGED, [file('x.png', 'nothing', 'image/png'), /not an image this browser can open/], [file('x.txt', 'nothing', 'text/plain'), /not an image this browser can open/]]);
      await choose(page, file('fine.svg', svg('', flag(16, 10)))); await arrives(page, 'fine.svg'); same(await page.locator('#told').textContent(), ''); // the reason goes with the next picture
    },
    'nothing outside an SVG is fetched, and nothing in it runs': async ({ visit, beyond }) => {
      const hits = [], server = createServer((q, a) => { hits.push(q.url); a.end(); }); await new Promise(done => server.listen(0, '127.0.0.1', done));
      try {
        const at = `http://127.0.0.1:${server.address().port}`, page = await visit(); await whole(page);
        await page.evaluate(url => new Promise(done => { const i = new Image(); i.onerror = done; i.src = url; }), at + '/heard'); same([hits, beyond], [['/heard'], [at + '/heard']], 'a request would be noticed'); hits.length = beyond.length = 0;
        for (const [name, attributes] of [['sized', 'width="160" height="100"'], ['sizeless', '']]) {
          await choose(page, file(name + '.svg', reaching(at, attributes))); await arrives(page, name + '.svg'); await ready(page); await told(page, new RegExp(`^${name}.svg needs pictures, fonts or other files that are not in it`));
          await shows(page, 1.6, FLAG.filter(([, , c]) => c !== BLUE), name);
        }
        await page.waitForTimeout(500); same([hits, await page.evaluate(() => typeof window.hurt)], [[], 'undefined']);
        // Addresses that are only names, links to click on, and what is in the file itself, need nothing.
        await choose(page, file('own.svg', svg('viewBox="0 0 160 100"', `<style>@namespace url(http://www.w3.org/2000/svg);</style><defs><linearGradient id="g"><stop stop-color="${BLUE}"/></linearGradient></defs><a href="https://example.com/">${flag(160, 100)}</a><rect width="1" height="1" fill="url( '#g' )"/><use href="#g"/>`)));
        await arrives(page, 'own.svg'); same(await page.locator('#told').textContent(), '');
      } finally { server.close(); }
    },
    'an SVG opens without a type, in another encoding, and with a picture or a web page in it': async ({ visit }) => {
      const page = await visit(); await whole(page); const drawn = flag(160, 100), sized = 'width="160" height="100"';
      for (const give of [drop, paste]) for (const type of ['', 'text/plain']) { const name = `${give === drop}-${type.length}.SVG`; await give(page, file(name, svg(sized, drawn), type)); await arrives(page, name); await shows(page, 1.6, FLAG, `type “${type}”`); }
      const latin = `<?xml version="1.0" encoding="ISO-8859-1"?><!DOCTYPE svg [<!ENTITY ns "http://www.w3.org/2000/svg">]><svg xmlns="&ns;" ${sized}><title>Zoë</title>${drawn}</svg>`;
      const encoded = [['latin', Buffer.from(latin, 'latin1')], ['utf16', Buffer.from('\ufeff' + latin.replace('ISO-8859-1', 'UTF-16'), 'utf16le')], ['marked', Buffer.from('\ufeff' + svg(sized, drawn))], ['misnamed', Buffer.from(latin.replace('ISO-8859-1', 'UTF-16'))]];
      const html = svg(sized, `${drawn}<foreignObject x="20" y="60" width="50" height="25"><div xmlns="http://www.w3.org/1999/xhtml" style="background:${BLACK};height:25px"></div></foreignObject>`);
      for (const [name, buffer] of [...encoded, ['web', Buffer.from(html)]]) { await choose(page, { name: name + '.svg', mimeType: 'image/svg+xml', buffer }); await arrives(page, name + '.svg'); await shows(page, 1.6, name === 'web' ? [...FLAG.slice(0, 7), [0.25, 0.75, BLACK]] : FLAG, name); }
      const png = readFileSync(new URL('images/koi.png', root)), places = [[0.1, 0.1], [0.5, 0.5], [0.8, 0.3], [0.3, 0.8]];
      await choose(page, { name: 'koi.png', mimeType: 'image/png', buffer: png }); await arrives(page, 'koi.png'); const before = await colours(page, '#whole', places);
      await choose(page, file('held.svg', svg(sized, `<image width="160" height="100" preserveAspectRatio="none" href="data:image/png;base64,${png.toString('base64')}"/>`))); await arrives(page, 'held.svg'); const after = await colours(page, '#whole', places);
      ok(after.every((c, i) => c.every((v, k) => Math.abs(v - before[i][k]) < 40)), `a picture in it: ${after.join(' / ')} and not ${before.join(' / ')}`); same(await page.locator('#told').textContent(), '');
    },
    'the text of an SVG opens as well as a file': async ({ visit }) => {
      const page = await visit(), text = svg('viewBox="0 0 160 100"', flag(160, 100));
      same(await page.evaluate(async text => { const { open } = makePictureFiles(), { canvas, note } = await open(text), [x, y] = [canvas.width, canvas.height]; return [x, y, note, ...canvas.getContext('2d').getImageData(x * 0.3, y * 0.3, 1, 1).data]; }, text), [2400, 1500, '', 0x1f, 0x55, 0xa5, 255]);
      same(await page.evaluate(() => makePictureFiles().open('<svg').catch(e => e.message.split('.')[0])), 'That SVG is damaged or incomplete');
    },
    'a PNG or JPEG is only made smaller if it is too big': async ({ visit }) => {
      const page = await visit();
      same(await page.evaluate(async () => {
        const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height }), pixels = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        const made = canvas(5000, 700), g = made.getContext('2d'), wrong = [];
        for (let i = 0; i < 400; i++) { g.fillStyle = `hsla(${i * 37 % 360},70%,50%,${i % 10 / 10 + 0.05})`; g.fillRect(i * 97 % 5000, i * 61 % 700, 300, 90); }
        for (const [width, type] of [[900, 'image/png'], [900, 'image/jpeg'], [5000, 'image/png'], [5000, 'image/jpeg']]) {
          const c = canvas(width, 700); c.getContext('2d').drawImage(made, 0, 0);
          const blob = await new Promise(done => c.toBlob(done, type)), img = new Image(); img.src = URL.createObjectURL(blob); await img.decode();
          const wanted = width > 4000 ? canvas(4000, 560) : canvas(width, 700); wanted.getContext('2d').drawImage(img, 0, 0, wanted.width, wanted.height);
          const { canvas: got } = await makePictureFiles().open(new File([blob], 'x')), [a, b] = [pixels(got), pixels(wanted)];
          if (got.width !== wanted.width || a.length !== b.length || a.some((v, i) => v !== b[i])) wrong.push(type + width);
        }
        return wrong;
      }), []);
    },
    'the picture chosen last is the one that shows': async ({ visit }) => {
      const page = await visit(); await whole(page);
      await page.evaluate(files => { for (const [name, text] of files) dispatchEvent(Object.assign(new Event('drop', { cancelable: true }), { dataTransfer: { files: [new File([text], name, { type: 'image/svg+xml' })] } })); }, [['slow.svg', svg('', ring('50%', '50%', 20))], ['fast.svg', svg('width="16" height="10"', flag(16, 10))]]);
      await arrives(page, 'fast.svg'); await page.waitForTimeout(1500); same(await named(page), 'fast.svg'); await shows(page, 1.6, FLAG, 'the last');
    },
    'the box maker opens the same files for a faceplate': async ({ visit }) => {
      const page = await visit(MAKER), refusal = words => page.waitForFunction(source => new RegExp(source).test(document.querySelector('#status').textContent), words.source);
      await page.click('#presets button:has(img[src$="/pens.png"])'); await ready(page); await page.click('#tab-picture');
      await open(page, [...SIZED, ...BOXED, ...SIZELESS.filter(([name]) => /plain|negative|outlined|backdrop/.test(name)), ...HUGE]); await ready(page);
      await paste(page, file('untyped.svg', svg('', flag(16, 10)), '')); await arrives(page, 'untyped.svg'); await shows(page, 1.6, FLAG, 'no type'); await ready(page); same(await page.locator('#told').textContent(), '');
      for (const [f, reason] of [DAMAGED[0], EMPTY[0], EMPTY[4]]) { await choose(page, f); await refusal(reason); same(await named(page), 'untyped.svg'); }
      await shows(page, 1.6, FLAG, 'the picture that was there');
      // On a wall that shows text, one that is refused changes nothing, and one that opens takes its place, unless text is chosen while it is on its way.
      const from = () => page.inputValue('#plateFrom'), type = async () => { await page.selectOption('#plateFrom', 'text'); await page.fill('#plateText', 'Hi'); await ready(page); };
      await type(); await drop(page, DAMAGED[0][0]); await refusal(DAMAGED[0][1]); same([await from(), await page.inputValue('#plateText')], ['text', 'Hi']);
      await paste(page, file('text.svg', svg('', flag(16, 10)), '')); await arrives(page, 'text.svg'); same(await from(), 'picture'); await shows(page, 1.6, FLAG, 'in place of text');
      await drop(page, file('late.svg', svg('', ring('50%', '50%', 20) + '<image href="photo.png" width="9" height="9"/>'))); await type(); await told(page, /late\.svg needs/); same(await from(), 'text');
      await page.selectOption('#plateFrom', 'picture'); await arrives(page, 'late.svg'); await shows(page, 1, RING, 'behind the text');
      await choose(page, file('more.svg', svg('viewBox="0 0 160 100"', flag(160, 100) + '<image href="photo.png" width="9" height="9"/>'))); await arrives(page, 'more.svg'); await ready(page); await told(page, /more\.svg needs pictures, fonts or other files that are not in it/);
    },
  };
}
