// Renders each design as a relief preview: every colour becomes one height, lit
// from the top left. Needs Playwright; pass the module's path as PLAYWRIGHT.
//   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node render.mjs [id ...]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESIGNS, FILAMENT } from './designs.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'site', 'plates');
mkdirSync(out, { recursive: true });
const only = process.argv.slice(2);
const SCALE = 15; // pixels per millimetre before halving
const [W, H] = [160 * SCALE, 100 * SCALE];

const browser = await chromium.launch();
const fonts = 'https://fonts.googleapis.com/css2?family=Bangers&family=Dela+Gothic+One&family=Rubik+Mono+One&family=Share+Tech+Mono&display=block';

const queue = DESIGNS.filter(d => !only.length || only.includes(d.id));
async function worker() {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  for (let design; (design = queue.shift());) await render(page, design);
}
async function render(page, design) {
  await page.setContent(`<link rel="stylesheet" href="${fonts}"><style>*{margin:0}svg{display:block}</style>
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 160 100" shape-rendering="crispEdges">${design.art}</svg>`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const flat = (await page.screenshot()).toString('base64');
  const result = await page.evaluate(async ({ flat, levels, names, W, H, SCALE }) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + flat;
    await img.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, W, H), data = px.data;
    const rgb = levels.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
    // Which level is each pixel? Blended edge pixels take a neighbour's level.
    const level = new Int8Array(W * H);
    let blended = 0;
    for (let i = 0; i < W * H; i++) {
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
      level[i] = rgb.findIndex(c => c[0] === r && c[1] === g && c[2] === b);
      if (level[i] < 0) blended++;
    }
    for (let pass = 0; pass < 12; pass++) {
      const before = level.slice();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (before[i] >= 0) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [nx, ny] = [x + dx, y + dy];
          if (nx >= 0 && ny >= 0 && nx < W && ny < H && before[ny * W + nx] >= 0) { level[i] = before[ny * W + nx]; break; }
        }
      }
    }
    const share = levels.map(() => 0);
    const reach = Math.round(SCALE * 0.55), max = levels.length - 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, h = Math.max(0, level[i]);
      share[h]++;
      let light = 1;
      for (let s = 1; s <= reach * (max - h); s++) {
        if (x < s || y < s) break;
        if (level[i - s * W - s] - h >= s / reach) { light = 0.66; break; }
      }
      const up = x > 2 && y > 2 ? level[i - 2 * W - 2] : h, down = x < W - 3 && y < H - 3 ? level[i + 2 * W + 2] : h;
      if (light === 1 && up < h) light = 1.16;
      else if (down < h) light *= 0.86;
      for (let k = 0; k < 3; k++) {
        const c = rgb[h][k];
        data[i * 4 + k] = light > 1 ? c + (255 - c) * (light - 1) * 1.3 : c * light;
      }
    }
    ctx.putImageData(px, 0, 0);
    const small = Object.assign(document.createElement('canvas'), { width: W / 2, height: H / 2 });
    const sc = small.getContext('2d');
    sc.imageSmoothingQuality = 'high';
    sc.drawImage(canvas, 0, 0, W / 2, H / 2);
    return { webp: small.toDataURL('image/webp', 0.86).split(',')[1], blended, share: share.map(s => Math.round(s / W / H * 1000) / 10) };
  }, { flat, levels: design.levels, W, H, SCALE });
  writeFileSync(join(out, design.id + '.webp'), Buffer.from(result.webp, 'base64'));
  console.log(design.id.padEnd(12), 'level shares %', result.share.join(' '), ' blended', result.blended);
}
await Promise.all([1, 2, 3, 4].map(worker));

if (!only.length) {
  const list = DESIGNS.map(({ id, theme, name, note, colours }) => ({ id, theme, name, note, colours }));
  writeFileSync(join(here, 'site', 'designs.js'), 'const DESIGNS = [\n' + list.map(x => JSON.stringify(x)).join(',\n') + '\n];\n');
}
await browser.close();
