// Sixteen faceplate ideas, drawn on a 160 x 100 mm canvas as flat colour art.
// Only filament colours are used, and each design lists its colours from the
// lowest level to the highest. render.mjs turns the art into relief previews.

export const FILAMENT = {
  blue: '#1f55a5', green: '#2f8049', white: '#f3f2ec', black: '#1c1c1f',
  silver: '#b7bcc2', grey: '#747a80', brown: '#754a2b',
};
const { blue: U, green: G, white: W, black: K, silver: S, grey: Y, brown: N } = FILAMENT;

// ---------- drawing helpers ----------
const f = n => (+n).toFixed(2);
const seeded = seed => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const range = n => [...Array(n).keys()];
const rect = (x, y, w, h, c, r = 0, extra = '') =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}" fill="${c}" ${extra}/>`;
const circle = (x, y, r, c, extra = '') =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}" ${extra}/>`;
const ellipse = (x, y, rx, ry, c, extra = '') =>
  `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${c}" ${extra}/>`;
const shape = (d, c, extra = '') => `<path d="${d}" fill="${c}" ${extra}/>`;
const line = (d, c, w = 1, extra = '') =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const group = (transform, ...inner) => `<g transform="${transform}">${inner.join('')}</g>`;
const poly = (pts, close = true) =>
  'M' + pts.map(p => `${f(p[0])},${f(p[1])}`).join('L') + (close ? 'Z' : '');
const text = (x, y, size, str, c, font, extra = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" font-family="${font}" fill="${c}" ${extra}>${str}</text>`;

// Shapes merged under one outline: `draw` is called with a fill and a stroke.
const outlined = (draw, fill, edge, w) =>
  `<g stroke="${edge}" stroke-width="${w * 2}" stroke-linejoin="round" stroke-linecap="round">${draw(edge)}</g>` + draw(fill);

// A smooth curve through points.
function curve(pts, steps = 14) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(i - 1, 0)], pts[i], pts[i + 1], pts[Math.min(i + 2, pts.length - 1)]];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t
        + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t
        + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
const normal = (pts, i) => {
  const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)];
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  return [-dy / l, dx / l];
};
const shifted = (pts, d) => pts.map((p, i) => {
  const n = normal(pts, i);
  return [p[0] + n[0] * d, p[1] + n[1] * d];
});
// A stroke whose half-width follows width(t), t running 0 to 1.
function ribbon(pts, width) {
  const left = [], right = [];
  pts.forEach((p, i) => {
    const n = normal(pts, i), w = width(i / (pts.length - 1));
    left.push([p[0] + n[0] * w, p[1] + n[1] * w]);
    right.unshift([p[0] - n[0] * w, p[1] - n[1] * w]);
  });
  return poly([...left, ...right]);
}
const taper = w => t => w * Math.sin(Math.PI * t) + 0.02;
const leaf = (x, y, angle, len, wide, c) =>
  group(`translate(${f(x)} ${f(y)}) rotate(${f(angle)})`,
    shape(`M0,0C${f(len * .25)},${f(-wide)} ${f(len * .6)},${f(-wide * .8)} ${len},0C${f(len * .6)},${f(wide * .6)} ${f(len * .25)},${f(wide * .8)} 0,0Z`, c));
const sprite = (rows, colours, x, y, s) => rows.map((row, j) =>
  [...row].map((ch, i) => colours[ch] ? rect(x + i * s, y + j * s, s, s, colours[ch]) : '').join('')).join('');

// ---------- woodcut ----------
// The breaking wave, reused by the ink bottle design.
function breaker() {
  const crest = curve([[-8, 66], [6, 44], [20, 27], [40, 14], [62, 9], [82, 13], [97, 24], [104, 37]]);
  const inner = curve([[104, 37], [95, 32], [84, 31], [74, 36], [68, 46], [67, 58], [73, 70], [86, 79], [103, 83], [122, 81], [142, 75], [168, 66]]);
  let out = outlined(c => shape(poly([...crest, ...inner, [168, 110], [-8, 110]]), c), U, K, 0.9);
  const face = inner.slice(22, 126);
  range(5).forEach(i => {
    out += shape(ribbon(shifted(face, 4.5 + i * 6.4).slice(4 + i * 5, 92 - i * 7), taper(1.5)), W);
  });
  const lip = [...crest.slice(36), ...inner.slice(0, 40)];
  const next = seeded(7);
  // Each finger of foam is [x, y, heading in degrees, length]; it hooks downwards.
  const fingers = [[60, 9, -38, 9], [69, 10, -28, 11], [78, 12, -16, 12], [86, 16, -4, 13], [93, 21, 8, 13], [99, 28, 22, 13],
    [103, 35, 42, 12], [97, 35, 72, 11], [90, 34, 84, 10], [83, 34, 92, 9], [76, 37, 98, 7]];
  const claws = fingers.flatMap(([x, y, heading, len]) => [[0, len, 2.5], [26, len * .62, 1.7]].map(([turn, l, wide]) => {
    const pts = [[x, y]];
    range(8).forEach(k => {
      const a = (heading + turn + k * k * 1.9) * Math.PI / 180, [px, py] = pts[pts.length - 1];
      pts.push([px + Math.cos(a) * l / 8, py + Math.sin(a) * l / 8]);
    });
    return ribbon(curve(pts, 3), t => wide * (1 - t) + .4);
  }));
  const foam = c => shape(ribbon(shifted(lip, 1.6), t => 2.8 * Math.sin(Math.PI * Math.min(1, .12 + t * .86)) + .4), c)
    + lip.slice(0, 26).filter((_, i) => i % 6 === 0).map((p, i) => circle(p[0], p[1], 2.1 + (i % 3) * .5, c)).join('')
    + claws.map(d => shape(d, c)).join('');
  out += outlined(foam, W, K, 0.75);
  range(16).forEach(() => { out += circle(112 + next() * 28, 12 + next() * 30, 0.7 + next() * 0.7, W); });
  return out;
}

function greatWave() {
  const fuji = 'M88,80C101,71 109,62 116,52L122,52C129,62 137,71 152,80V90H88Z';
  const cap = 'M108,63C111,59.500 113.500,56 116,52L122,52C124.500,56 127,59.500 130,63L126,61.500L123,66L119,62L115,66.500L112,61.500Z';
  const swell = curve([[70, 104], [88, 97], [104, 92], [118, 86], [130, 83.5], [142, 87], [154, 92], [168, 95]]);
  const boat = curve([[84, 69], [93, 77], [107, 80], [122, 77.5], [134, 69]]);
  return rect(0, 0, 160, 100, S)
    + outlined(c => shape(fuji, c), U, K, 0.7) + shape(cap, W)
    + breaker()
    + outlined(c => shape(ribbon(boat, t => 2.7 * Math.sin(Math.PI * t) + .4), c), W, K, 0.8)
    + range(5).map(i => circle(98 + i * 5, 75.2 - Math.abs(i - 2) * .35, 1.6, K)).join('')
    + outlined(c => shape(poly([...swell, [168, 110], [70, 110]]), c), U, K, 0.8)
    + outlined(c => shape(ribbon(shifted(swell, 1).slice(30, 84), t => 2.2 * Math.sin(Math.PI * t) + .3), c) + swell.slice(38, 76).filter((_, i) => i % 5 === 0).map((p, i) => circle(p[0], p[1] - .4, 1.7 + (i % 2) * .5, c)).join(''), W, K, 0.7)
    + shape(ribbon(shifted(swell, 5).slice(14, 84), taper(1.1)), W)
    + shape(ribbon(shifted(swell, 10).slice(26, 90), taper(1.1)), W);
}

function koiFish(id, body, mark) {
  const spine = curve(range(9).map(i => {
    const a = (-134 + i * 17) * Math.PI / 180;
    return [80 + 43 * Math.cos(a), 50 + 28 * Math.sin(a)];
  }).reverse(), 10);
  const last = spine.length - 1;
  const width = t => 8.2 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(.995, t + .002), .5)), .75) * (1 - .35 * t) + .9 * t;
  const at = t => spine[Math.round(t * last)];
  const dir = t => { const i = Math.round(t * last), n = normal(spine, i); return Math.atan2(-n[0], n[1]) * 180 / Math.PI; };
  const fin = (t, side, len, w, turn, c) => {
    const p = at(t), n = normal(spine, Math.round(t * last)), o = width(t) * .8 * side;
    return leaf(p[0] + n[0] * o, p[1] + n[1] * o, dir(t) + side * turn, len, w, c);
  };
  const tail = c => { const p = at(.98), a = dir(.98); return leaf(p[0], p[1], a + 26, 21, 5, c) + leaf(p[0], p[1], a - 24, 19, 5, c) + leaf(p[0], p[1], a, 13, 4, c); };
  const draw = c => shape(ribbon(spine, width), c) + tail(c)
    + fin(.27, 1, 15, 5, 42, c) + fin(.27, -1, 15, 5, 42, c) + fin(.62, 1, 8, 3, 30, c) + fin(.62, -1, 8, 3, 30, c);
  const patches = [[.03, 5, 4], [.24, 7, 6], [.47, 8, 6], [.72, 6, 5]].map(([t, rx, ry], i) => {
    const p = at(t), n = normal(spine, Math.round(t * last)), o = (i % 2 ? 2.5 : -2.5);
    return ellipse(p[0] + n[0] * o, p[1] + n[1] * o, rx, ry, mark, `transform="rotate(${f(dir(t) + 20)} ${f(p[0])} ${f(p[1])})"`);
  }).join('');
  const eye = side => { const t = .1, p = at(t), n = normal(spine, Math.round(t * last)); return circle(p[0] + n[0] * 4.2 * side, p[1] + n[1] * 4.2 * side, 1.5, W, `stroke="${K}" stroke-width="1"`); };
  return outlined(draw, body, body === K ? W : K, 0.8)
    + `<clipPath id="${id}"><path d="${ribbon(spine, t => width(t) - .2)}"/></clipPath><g clip-path="url(#${id})">${patches}</g>`
    + eye(1) + eye(-1)
    + line(poly(spine.slice(Math.round(last * .34), Math.round(last * .66)), false), body === K ? W : K, 1.1);
}
function koi() {
  const pad = (x, y, r, turn) => group(`translate(${x} ${y}) rotate(${turn})`,
    outlined(c => shape(`M0,0L${f(r * .94)},${f(-r * .34)}A${r},${r} 0 1 0 ${f(r * .94)},${f(r * .34)}Z`, c), G, K, 0.8),
    range(5).map(i => { const a = (60 + i * 60) * Math.PI / 180; return line(`M${f(-r * .1)},0L${f(Math.cos(a) * r * .72)},${f(Math.sin(a) * r * .72)}`, K, .8); }).join(''));
  const ripple = (x, y, r, from, to) => { const p = a => [x + r * 1.5 * Math.cos(a), y + r * Math.sin(a)]; return line(poly(range(40).map(i => p(from + (to - from) * i / 39)), false), W, 0.9); };
  return rect(0, 0, 160, 100, U)
    + [6, 11, 16].map(r => ripple(80, 50, r, r / 9, r / 9 + 5)).join('')
    + [44, 50].map((r, i) => ripple(80, 50, r, 2.4 + i * .1, 3.9)).join('') + [44, 50].map((r, i) => ripple(80, 50, r, -.75 + i * .1, .75)).join('')
    + koiFish('k1', W, K) + group('rotate(180 80 50)', koiFish('k2', K, W))
    + pad(14, 13, 12, 30) + pad(33, 5, 7, 80) + pad(147, 89, 13, 210) + pad(127, 97, 7, 260);
}

function heron() {
  const next = seeded(21);
  const neck = curve([[93, 52], [84, 46], [80, 38], [85, 31], [90, 25], [87, 18.500], [80, 17.500]]);
  const bird = c => shape('M93,44C82,41 75,50 78,60C82,69 102,71 130,78C122,68 112,48 93,44Z', c)
    + shape(ribbon(neck, t => 4.6 - 2.7 * Math.min(1, t * 1.5) - (t > .9 ? (t - .9) * 14 : 0)), c) + ellipse(83.5, 18, 5, 3.5, c);
  const reed = (x, h, lean, head) => {
    const s = curve([[x, 100], [x + lean * .3, 100 - h * .5], [x + lean, 100 - h]]);
    const tip = s[s.length - 1];
    return line(poly(s, false), K, 1.2) + (head ? ellipse(tip[0], tip[1] + 5, 1.9, 6.5, K, `transform="rotate(${lean} ${f(tip[0])} ${f(tip[1])})"`) + ellipse(tip[0] + .2, tip[1] - 1.2, 2.2, 1.5, W) : '');
  };
  const blade = (x, h, lean) => shape(ribbon(curve([[x, 101], [x + lean * .25, 100 - h * .6], [x + lean, 100 - h]]), t => 1.5 * (1 - t) + .3), K);
  return rect(0, 0, 160, 100, U) + circle(108, 36, 25, S)
    + range(75).map(() => circle(next() * 160, next() * 92, .6 + next() * .9, W)).join('')
    + line('M92,68L91,82L89,95M99,70L103,82L100,95M89,95L83,96M100,95L94,96', K, 1.7)
    + outlined(bird, W, K, 0.9)
    + shape('M95,54C106,54 118,64 130,78C116,74 104,70 95,54Z', K)
    + line('M99,59C107,62 114,67 121,73M100,64C106,68 111,70 117,73', W, .9)
    + shape('M80,16.200L59,21.500L80,20.200Z', K) + circle(83, 17.300, .95, K)
    + shape(ribbon(curve([[85, 15.500], [93, 16], [101, 21]]), t => 1.2 * (1 - t) + .3), K)
    + reed(16, 66, 5, 1) + reed(26, 50, -4, 1) + reed(38, 38, 5, 1) + reed(146, 58, -5, 1) + reed(154, 42, 3, 1)
    + blade(8, 48, -9) + blade(20, 58, 14) + blade(31, 34, -7) + blade(44, 27, 10) + blade(139, 40, -11) + blade(150, 66, 7) + blade(158, 34, -9)
    + shape('M0,92C20,86 38,89 58,93C84,97 110,95 128,91C142,88 152,88 160,90L160,100L0,100Z', W);
}

function bamboo() {
  const stalk = (x, w, first, gap, c, lean = 0) => group(`rotate(${lean} ${x} 100)`,
    range(9).map(i => {
      const y = first - gap + i * gap;
      return shape(`M${x - w / 2 - .5},${y + .7}Q${x},${y + 2} ${x + w / 2 + .5},${y + .7}L${x + w / 2 - .3},${y + 4}L${x + w / 2 - .3},${y + gap - 4}L${x + w / 2 + .5},${y + gap - .7}Q${x},${y + gap + .6} ${x - w / 2 - .5},${y + gap - .7}L${x - w / 2 + .3},${y + gap - 4}L${x - w / 2 + .3},${y + 4}Z`, c)
        + (c === G && w > 7 ? line(`M${x - w * .22},${y + 6}L${x - w * .22},${y + gap - 7}`, K, .9) : '');
    }).join(''));
  const spray = (x, y, turn, size, c) => [-38, -12, 14, 40].map((a, i) => leaf(x, y, turn + a, size * [.8, 1, 1.05, .75][i], size * .13, c)).join('');
  return rect(0, 0, 160, 100, Y) + circle(98, 43, 32, W)
    + stalk(40, 3.4, 14, 27, K, 2) + stalk(120, 3.4, 6, 25, K, -2) + stalk(72, 3, 20, 29, K, 1)
    + stalk(13, 11, 8, 31, G) + stalk(30, 7.500, 22, 27, G, -1) + stalk(57, 12, 17, 34, G, 1) + stalk(149, 13, 26, 33, G, -1) + stalk(132, 7, 10, 28, G, 2)
    + line('M149,26C136,22 124,21 108,26M132,21.500C126,16 120,13 112,12M57,51C66,45 74,43 84,45M13,39C20,33 26,31 34,32', K, 1.300)
    + spray(108, 26, 150, 17, K) + spray(112, 12, 165, 15, K) + spray(124, 22, 110, 15, K) + spray(84, 45, 40, 16, K) + spray(73, 44, 75, 13, K) + spray(34, 32, 35, 14, K) + spray(22, 33, 80, 13, K)
    + spray(160, 4, 150, 17, K) + spray(0, 8, 40, 16, K);
}

// ---------- stationery ----------
function blueprint() {
  const o = `stroke="${W}" stroke-width="1.1" stroke-linejoin="round"`;
  const sans = "'Share Tech Mono',monospace";
  const call = (n, x, y, tx) => line(`M${tx},${y}L${x},20`, W, .8) + circle(x, 15, 4.600, U, o) + text(x, 17.300, 6.500, n, W, sans, 'text-anchor="middle"');
  const y = 47;
  return rect(0, 0, 160, 100, U) + rect(4, 4, 152, 92, 'none', 0, `stroke="${W}" stroke-width="1"`)
    + range(14).map(i => range(8).map(j => circle(15 + i * 10, 15 + j * 10, .45, W)).join('')).join('')
    + line(`M8,${y}H152`, W, .8, 'stroke-dasharray="7 2.500 1 2.500"')
    // cap and clip
    + shape(`M16,${y - 8}H46V${y + 8}H16Q10,${y + 8} 10,${y}Q10,${y - 8} 16,${y - 8}Z`, U, o) + line(`M41,${y - 8}V${y + 8}M43.500,${y - 8}V${y + 8}M15,${y - 8}V${y + 8}`, W, .8)
    + shape(`M15,${y - 11}H37Q40,${y - 11} 40,${y - 8.500}Q37,${y - 9} 35,${y - 9}H15Z`, W)
    // nib
    + shape(`M52,${y}C58,${y - 2} 62,${y - 6} 68,${y - 6}H76V${y + 6}H68C62,${y + 6} 58,${y + 2} 52,${y}Z`, U, o) + line(`M53,${y}H65`, W, .9) + circle(67, y, 1.7, U, o)
    // grip
    + shape(`M82,${y - 5}L97,${y - 6.500}V${y + 6.500}L82,${y + 5}Z`, U, o) + rect(97, y - 4.500, 6, 9, U, 0, o) + line(`M99,${y - 4.500}V${y + 4.500}M101,${y - 4.500}V${y + 4.500}`, W, .8)
    // converter
    + rect(108, y - 3.500, 13, 7, U, 1, o) + rect(108, y - 3.500, 8, 7, W) + line(`M121,${y}H124.500M124.500,${y - 2.500}V${y + 2.500}`, W, 1.200)
    // barrel
    + shape(`M129,${y - 7}H143Q152,${y - 6} 152,${y}Q152,${y + 6} 143,${y + 7}H129Z`, U, o) + line(`M132,${y - 7}V${y + 7}`, W, .8)
    + call('1', 26, y - 11, 28) + call('2', 62, y - 5, 66) + call('3', 90, y - 6, 91) + call('4', 114, y - 3.500, 114) + call('5', 140, y - 7, 139)
    + line(`M10,59V70M152,59V70M10,67H152M10,67L14,65.500M10,67L14,68.500M152,67L148,65.500M152,67L148,68.500`, W, .8)
    + rect(69, 63.500, 24, 7, U) + text(81, 69.300, 6.500, '142 mm', W, sans, 'text-anchor="middle"')
    + rect(84, 76, 72, 20, U, 0, `stroke="${W}" stroke-width="1"`) + line('M84,87H156M130,87V96', W, .8)
    + text(88, 84.300, 8, 'Fountain pen', W, sans) + text(88, 93.700, 5.500, 'Exploded view', W, sans) + text(133, 93.700, 5.500, 'Sheet 1', W, sans)
    + circle(22, 84, 8, U, o) + circle(22, 84, 5, U, o) + circle(22, 84, 1.7, W) + line('M11,84H33M22,74.500V93.500', W, .8, 'stroke-dasharray="3 1.500"')
    + shape('M44,84C50,82 54,77.500 61,77.500H70V90.500H61C54,90.500 50,86 44,84Z', U, o) + line('M45,84H57', W, .9) + circle(59, 84, 1.700, U, o);
}

function pencils() {
  const w = 18;
  const pencil = (x, top, c) => {
    const facet = c === K ? W : K, tip = 24, l = x, r = x + w;
    return shape(`M${l},${top + tip}L${l + w / 2},${top}L${r},${top + tip}Z`, N)
      + shape(`M${l},${top + tip}Q${l + w / 6},${top + tip - 7} ${l + w / 3},${top + tip}Q${l + w / 2},${top + tip - 9} ${l + 2 * w / 3},${top + tip}Q${l + 5 * w / 6},${top + tip - 7} ${r},${top + tip}V130H${l}Z`, c)
      + line(`M${l + w / 3},${top + tip}V130M${l + 2 * w / 3},${top + tip}V130`, facet, .9)
      + shape(`M${l + w / 2 - 3.200},${top + 8.500}L${l + w / 2},${top}L${l + w / 2 + 3.200},${top + 8.500}Q${l + w / 2},${top + 6.800} ${l + w / 2 - 3.200},${top + 8.500}Z`, c === N ? K : c);
  };
  const snap = 'M102,62L106,55L109,63L113,54L116,61L120,56V110H102Z';
  return rect(0, 0, 160, 100, W)
    + pencil(6, 14, U) + pencil(30, 30, K) + pencil(54, 6, U) + pencil(78, 22, K)
    + pencil(126, 10, K) + pencil(150, 27, U)
    + shape(snap, U) + line('M108,59V100M114,58V100', K, .9)
    + `<clipPath id="snapped"><path d="M-14,-60H14V9L9,8L5,1L1,9L-3,0L-6,7L-14,2Z"/></clipPath>`
    + group('translate(111 40) rotate(24)', `<g clip-path="url(#snapped)">${group('translate(-9 -34)', pencil(0, 0, U))}</g>`)
    + [[101, 50, 1.4], [98, 57, 1], [121, 51, 1.3], [124, 45, .9]].map(([x, y, r]) => shape(poly([[x - r, y + r], [x, y - r * 1.5], [x + r, y + r * .5]]), N)).join('');
}

function inkBottle() {
  const stream = 'M52,37C62,37 67,45 68,58C69,72 58,79 40,83C22,87 8,86 -4,90V104H164V86C140,96 104,92 90,82C78,73 77,52 70,41C65,33 57,30 50,31Z';
  return rect(0, 0, 160, 100, W)
    + '<clipPath id="crest"><path d="M-10,-20H140V58H104V120H-10Z"/></clipPath>'
    + group('translate(182 8) scale(-1 1) scale(.92)', `<g clip-path="url(#crest)">${breaker()}</g>`)
    + shape(stream, U)
    + shape(ribbon(curve([[62, 42], [69, 54], [70, 68], [60, 80]]), taper(1.2)), W)
    + shape(ribbon(curve([[8, 93], [30, 91], [52, 88], [66, 83]]), taper(1.1)), W)
    + group('translate(28 31) rotate(98)',
      rect(-18, -9, 36, 32, K, 5), rect(-9, -16, 18, 9, K, 1), rect(-11.500, -20, 23, 5.500, K, 1.500),
      rect(-13, -2, 26, 18, W, 1.500), text(0, 10.500, 10.5, 'INK', K, "'Dela Gothic One',sans-serif", 'text-anchor="middle"'))
    + [[63, 29, 2], [69, 23, 1.3], [60, 22, 1.1], [72, 33, 1.1]].map(([x, y, r]) => circle(x, y, r, U)).join('');
}

// ---------- pop art ----------
function scribble() {
  const next = seeded(5);
  const burst = (k, dx = 0, dy = 0) => poly(range(32).map(i => {
    const a = i / 32 * Math.PI * 2 + .06, r = i % 2 ? .69 : 1 + (i * 37 % 7) / 28;
    return [80 + dx + Math.cos(a) * 64 * r * k, 50 + dy + Math.sin(a) * 37 * r * k];
  }));
  const dots = range(24).flatMap(j => range(34).map(i => {
    const x = i * 5 + (j % 2) * 2.5, y = j * 4.4, r = .5 + 2 * Math.min(1, Math.hypot(x - 80, (y - 50) * 1.3) / 100);
    return circle(x, y, r, U);
  })).join('');
  const word = (dx, dy, c, extra) => text(80 + dx, 62 + dy, 35, 'SCRIBBLE!', c, 'Bangers,sans-serif', `text-anchor="middle" letter-spacing=".8" ${extra || ''}`);
  return rect(0, 0, 160, 100, W) + dots
    + shape(burst(1, 3, 3.5), K) + shape(burst(1), W, `stroke="${K}" stroke-width="2.400" stroke-linejoin="miter"`)
    + line(burst(.88), U, 1)
    + group('rotate(-7 80 50)', word(2, 2.4, K, `stroke="${K}" stroke-width="3.500" stroke-linejoin="round"`), word(0, 0, K, `stroke="${K}" stroke-width="3.500" stroke-linejoin="round"`), word(0, 0, U));
}

function sharpeners() {
  const one = (x, bg, body, blade, pencil, ink) => group(`translate(${x} 0)`,
    rect(0, 0, 40.2, 100, bg),
    rect(13, -2, 14, 34, pencil), line('M17.700,-2V31M22.300,-2V31', bg, .9),
    outlined(c => shape('M5,30H35L31,72H9Z', c), body, ink, 1),
    range(5).map(i => line(`M${f(7.4 + i * .5)},${37 + i * 6.500}h3.500M${f(32.600 - i * .5)},${37 + i * 6.500}h-3.500`, ink, 1.200)).join(''),
    group('rotate(8 20 51)', outlined(c => rect(14.500, 35, 11, 32, c, 1), blade, ink, .9), circle(20, 51, 3.500, ink), line('M18.200,51H21.800', blade, 1)),
    outlined(c => shape('M20,75C30,74 36,80 33,87C30,94 17,95 11,89C8,85 10,81 14,81C12,86 18,89 24,87C30,84 26,79 20,79Z', c), pencil, ink, .8));
  return one(0, S, U, W, K, K).replaceAll(S, Y) + one(40, W, K, Y, U, U) + one(80, U, W, Y, K, K) + one(120, K, Y, U, W, W);
}

// ---------- film posters ----------
function thriller() {
  const spin = turns => range(260).map(i => { const t = i / 259, a = t * turns * 2 * Math.PI, r = 1.5 + t * 66; return [109 + Math.cos(a) * r, 47 + Math.sin(a) * r]; });
  const man = shape('M-5,-8L-17,-17L-21,-14L-7,-1L-5,7L-13,17L-21,17L-21,21L-10,22L1,9L7,18L5,29L9,30L13,17L7,5L8,-3L19,-14L16,-18L5,-9Z', K) + ellipse(.5, -12.5, 3.800, 4.800, K);
  const word = (x, y, s, t, turn) => text(0, 0, s, t, K, "'Rubik Mono One',sans-serif", `transform="translate(${x} ${y}) rotate(${turn}) scale(.8 1)"`);
  return rect(0, 0, 160, 100, U)
    + shape(ribbon(spin(5), t => .5 + t * 2.900), W)
    + shape('M-2,-2H56L49,30L60,55L46,102H-2Z', W)
    + shape('M0,74L40,78L45,102H-2Z', K)
    + word(6, 26, 15, 'THE', -4) + word(5, 45, 15, 'LAST', 3) + word(6, 65, 13, 'DRAFT', -3)
    + shape('M160,60L148,72L160,102H112L126,88L150,84Z', K)
    + group('translate(108 47) rotate(148) scale(1.150)', man);
}

function horror() {
  const finger = pts => shape(ribbon(curve(pts, 8), t => 1.5 * (1 - t) + .3), K);
  const steps = range(9).map(i => [160 - i * 19, 36 + i * 9]);
  let stair = 'M170,30';
  steps.forEach(([x, y]) => { stair += `L${x + 9},${y}L${x + 9},${y + 9}`; });
  return rect(0, 0, 160, 100, Y)
    + shape('M8,-2L122,-2L138,58L30,100L-2,100L-2,52Z', W)
    // hat, hunched coat, reaching arm
    + shape('M84,5L104,8L101,20L110,23L109,26L75,21L76,18L82,18Z', K)
    + shape('M81,20C78,26 73,29 76,32C77,38 82,40 86,39C78,42 72,46 68,49L52,42L49,48L66,60L72,59C70,74 66,90 56,102H136C132,84 126,60 116,48C111,42 104,40 99,38C104,33 104,27 102,23Z', K)
    + shape('M56,49L40,40L36,36L33,43L39,47L51,54Z', K)
    + finger([[38, 40], [30, 32], [27, 24], [30, 17]]) + finger([[36, 40], [25, 34], [19, 28], [19, 20]]) + finger([[36, 42], [23, 39], [14, 36], [11, 29]])
    + finger([[37, 44], [25, 44], [15, 44], [9, 40]]) + finger([[40, 46], [31, 50], [23, 51], [18, 49]])
    + shape(stair + 'V110H170Z', K)
    + steps.slice(0, 8).map(([x, y]) => rect(x - 1, y - 22, 1.6, 32, K)).join('')
    + line('M172,7.500L6,86', K, 3.200) + circle(5, 84, 4, K) + rect(2.5, 84, 5, 20, K);
}

function saucer() {
  const next = seeded(12);
  const house = (x, w, h, roof) => rect(x, 90 - h, w, h + 12, K) + (roof ? shape(`M${x - 1.500},${90 - h}L${x + w / 2},${90 - h - roof}L${x + w + 1.500},${90 - h}Z`, K) : '')
    + range(Math.floor(w / 5)).flatMap(i => range(Math.floor(h / 7)).map(j => next() > .35 ? rect(x + 1.700 + i * 5, 92 - h + j * 7, 2.200, 3, S) : '')).join('');
  return rect(0, 0, 160, 100, U)
    + range(42).map(() => circle(next() * 160, next() * 62, .5 + next() * .7, S)).join('')
    + shape('M66,36L42,96H118L94,36Z', S)
    + group('translate(80 64) rotate(-24)', shape('M-3.500,-13H3.500V9L0,17L-3.500,9Z', K), rect(-3.500, -17, 7, 3, K, 1), line('M-3,9H3M-3.500,-10.500H3.500', S, .9))
    + line('M66,60L62,64M97,57L101,60M69,75L65,80M96,76L101,80', K, 1.200)
    + outlined(c => shape('M62,20C62,4 98,4 98,20Z', c), S, K, 1) + line('M69,17C70,11 74,9 79,8.500', K, 1)
    + outlined(c => ellipse(80, 26, 43, 9.500, c), S, K, 1) + shape('M38,28C48,40 112,40 122,28C110,34 50,34 38,28Z', K)
    + range(7).map(i => circle(50 + i * 10, 26 + (3 - Math.abs(i - 3)) * .7, 1.900, i % 2 ? U : K)).join('')
    + shape('M0,90C30,84 60,90 80,90C110,90 130,85 160,89V100H0Z', K)
    + house(4, 12, 12, 7) + house(20, 11, 20, 0) + house(34, 10, 9, 5) + house(118, 11, 10, 6) + house(132, 11, 22, 0) + house(146, 12, 13, 7)
    + line('M25,70V62M22,64H28M137,68V59M137,59L141,62', K, 1.100);
}

// ---------- video games ----------
function aliens() {
  const squid = ['...#####...', '.#########.', '##...#...##', '##...#...##', '.#########.', '..#.#.#.#..', '..#.#.#.#..', '.##..#..##.'];
  const bug = ['....###....', '#..#####..#', '#.##.#.##.#', '###########', '.#########.', '...#.#.#...', '..#..#..#..', '.#.......#.'];
  const brute = ['##.......##', '.#########.', '##..###..##', '###########', '####...####', '.#########.', '.##.....##.', '###.....###'];
  const ship = ['......#......', '.....###.....', '.....###.....', '.###########.', '#############', '####.###.####'];
  const row = (art, c, y, dx, skip = []) => range(5).map(i => skip.includes(i) ? '' : sprite(art, { '#': c }, 14 + dx + i * 28, y, 2)).join('');
  const wall = ['..######..', '.########.', '##########', '###....###', '##......##'];
  return rect(0, 0, 160, 100, K)
    + row(squid, W, 4, 0) + row(bug, G, 24, 0, [3]) + row(brute, W, 44, 0)
    + sprite(['#...#', '.#.#.', '#...#', '.#.#.', '#...#'], { '#': W }, 104, 27, 2)
    + [12, 50, 88, 126].map(x => sprite(wall, { '#': G }, x, 68, 2)).join('')
    + sprite(ship, { '#': W }, 98, 86, 2) + rect(110, 62, 2, 8, G) + rect(110, 74, 2, 8, G) + rect(40, 62, 2, 4, W) + rect(42, 64, 2, 4, W);
}

function platformer() {
  const knight = ['...KKKKK....', '..KWWWWWK...', '..KWWWWWK..K', '..KWKKKKK.KW', '..KWWWWWK.KW', '...KKKKK..KW', '..KUWWWUKKKW', '.KWUWWWUWKNK', '.KWUWWWUWKK.', '..KKWWWKK...', '..KWWKWWK...', '..KKK.KKK...'];
  const slime = ['....KKKKK...', '..KKGGGGGKK.', '.KGWWGGGGGGK', '.KGWGGGGGGGK', 'KGGGKGGGKGGK', 'KGGGKGGGKGGK', 'KGGGGKKKGGGK', 'KGGGGGGGGGGK', '.KKKKKKKKKK.'];
  const cloud = ['....WWWW......', '..WWWWWWWW.WW.', '.WWWWWWWWWWWWW', 'WWWWWWWWWWWWWW'];
  const c = { K, W, U, G, N };
  const next = seeded(9);
  const turf = (x, y, w, h) => rect(x, y, w, h, N) + rect(x, y, w, 4, G) + range(w / 4).map(i => i % 2 ? rect(x + i * 4, y + 4, 4, 2, G) : '').join('')
    + rect(x, y - 2, w, 2, K) + range(Math.floor(w * h / 90)).map(() => rect(x + 2 * Math.floor(next() * (w / 2 - 2)), y + 8 + 2 * Math.floor(next() * Math.max(1, (h - 10) / 2)), 4, 2, K)).join('');
  return rect(0, 0, 160, 100, U)
    + sprite(cloud, c, 12, 10, 2) + sprite(cloud, c, 84, 6, 2) + sprite(cloud, c, 126, 24, 2)
    + turf(0, 80, 104, 20) + turf(120, 80, 40, 20) + turf(56, 44, 44, 10) + rect(56, 54, 44, 2, K)
    + sprite(knight, c, 14, 54, 2) + sprite(slime, c, 72, 60, 2)
    // a pencil instead of a flag pole
    + sprite(['..K..', '.KKK.', '.NNN.', 'NNNNN', 'WWKWW', 'WWKWW', 'WWKWW', 'WWKWW', 'WWKWW', 'WWKWW', 'WWKWW', 'WWKWW', 'WWKWW', 'WWKWW'], c, 134, 50, 2)
    + sprite(['.KKKKK.', 'KWWWWWK', 'KWKKKWK', 'KWWWWWK', '.KKKKK.'], c, 70, 28, 2);
}

// ---------- wildcards ----------
function circuit() {
  const next = seeded(31);
  let out = rect(0, 0, 160, 100, G);
  const pad = (x, y) => circle(x, y, 1.900, S) + circle(x, y, .75, G);
  range(8).forEach(i => {
    const o = -14 + i * 4, spread = (i - 3.500) * 6.200, far = 20 + Math.abs(i - 3.500) * 5;
    [-1, 1].forEach(s => {
      const bx = 80 + s * (33 - Math.abs(i - 3.500) * 2.500), ex = 80 + s * (50 + ((i * 5 + (s > 0 ? 3 : 0)) % 8) * 3.300);
      const dy = 50 + spread * 1.85, kx = bx + s * Math.abs(dy - 50 - o);
      out += line(`M${80 + s * 18},${50 + o}H${f(bx)}L${f(kx)},${f(dy)}H${f(Math.max(4, Math.min(156, Math.max(s * ex, s * (kx + s * 4)) * s)))}`, S, 1.200)
        + pad(Math.max(4, Math.min(156, Math.max(s * ex, s * (kx + s * 4)) * s)), dy);
      const by = 50 + s * (22 + Math.abs(i - 3.500) * .9), ey = 50 + s * (38 + (i % 3) * 4);
      const kx2 = 80 + o * 1.550, ky = by + s * Math.abs(o * .55);
      out += line(`M${80 + o},${50 + s * 18}V${f(by)}L${f(kx2)},${f(ky)}V${f(ey)}`, S, 1.200) + pad(kx2, ey);
      out += rect(80 + s * 18 - 2.500, 50 + o - .9, 5, 1.800, S) + rect(80 + o - .9, 50 + s * 18 - 2.500, 1.800, 5, S);
    });
  });
  const chip = (x, y, w, h, n) => range(n).map(i => rect(x + 1.500 + i * (w - 3) / (n - 1) - .8, y - 2, 1.600, h + 4, S)).join('') + rect(x, y, w, h, K, .6) + circle(x + 2.400, y + h - 2.400, .8, S);
  const cap = (x, y, r) => circle(x, y, r + 1, S) + circle(x, y, r, K) + shape(`M${x - r * .7},${y - r * .7}A${r},${r} 0 0 1 ${x + r * .7},${y - r * .7}Z`, S);
  out += chip(8, 42, 22, 10, 6) + chip(130, 47, 22, 10, 6) + cap(43, 50, 4) + cap(119, 50, 4)
    + [[4, 4], [156, 4], [4, 96], [156, 96]].map(([x, y]) => circle(x, y, 3, S) + circle(x, y, 1.500, K)).join('');
  // The main chip carries a pen nib.
  return out + rect(63, 33, 34, 34, K, 1.500) + circle(67, 63, 1.300, S)
    + group('translate(80 50) rotate(45)', shape('M0,14C-2,8 -7,3 -7,-4L-4,-12H4L7,-4C7,3 2,8 0,14Z', S), line('M0,12V-1', K, 1.100), circle(0, -2, 1.900, K));
}

// Repeated colours sit at several heights, so they get invisible variants.
const variant = (hex, n) => hex.slice(0, 5) + (parseInt(hex.slice(5), 16) + n).toString(16).padStart(2, '0');
const CONTOUR = [U, variant(U, 1), G, variant(G, 1), variant(G, 2), N, variant(N, 1), variant(N, 2), W, variant(W, 1)];
function contours() {
  const hills = [[44, 40, 27, 20, 1.02], [62, 58, 20, 17, .45], [112, 58, 22, 18, .82], [128, 34, 20, 15, .5], [86, 14, 24, 11, .33], [14, 78, 18, 15, .4], [80, 92, 22, 9, .25], [150, 84, 16, 12, .36]];
  const height = (x, y) => .07 * Math.sin(x / 7 + Math.sin(y / 9) * 2) * Math.cos(y / 8 + x / 23) + .025 * Math.sin(x / 2.900 + y / 4) + hills.reduce((s, [a, b, p, q, h]) => s + h * Math.exp(-(((x - a) / p) ** 2 + ((y - b) / q) ** 2)), 0);
  const cuts = [.1, .2, .31, .42, .53, .64, .75, .87, .99];
  const paths = CONTOUR.map(() => '');
  const step = .125;
  for (let y = 0; y < 100; y += step) {
    let from = 0, level = -1;
    for (let x = 0; x <= 160; x += step) {
      const h = height(x, y), l = x >= 160 ? -2 : cuts.filter(c => h > c).length;
      if (l !== level) { if (level >= 0) paths[level] += `M${from},${y}H${x}V${y + step}H${from}Z`; from = x; level = l; }
    }
  }
  return paths.map((d, i) => shape(d, CONTOUR[i])).join('');
}

// ---------- the list ----------
const d = (id, theme, name, note, colours, draw, levels) => ({ id, theme, name, note, colours, art: draw(), levels: levels || colours.map(c => FILAMENT[c]) });
export const DESIGNS = [
  d('great-wave', 'Japanese woodcut', 'Great wave', 'After Hokusai: a clawing breaker, a distant snowy peak and one long boat.', ['silver', 'blue', 'white', 'black'], greatWave),
  d('koi', 'Japanese woodcut', 'Circling koi', 'A white koi and a black koi chase each other between lily pads.', ['blue', 'green', 'white', 'black'], koi),
  d('heron', 'Japanese woodcut', 'Heron in snow', 'A white heron among reeds, with a low winter moon behind.', ['blue', 'silver', 'white', 'black'], heron),
  d('bamboo', 'Japanese woodcut', 'Bamboo moon', 'Thick green stalks and brushed black leaves across a full moon.', ['grey', 'white', 'green', 'black'], bamboo),
  d('blueprint', 'Stationery', 'Fountain pen blueprint', 'The pen in exploded view. Only one filament change.', ['blue', 'white'], blueprint),
  d('pencils', 'Stationery', 'Pencil line-up', 'Oversized pencils in a row, one of them snapped.', ['white', 'blue', 'brown', 'black'], pencils),
  d('ink', 'Stationery', 'Ink wave', 'A tipped ink bottle whose spill rears up into a wave.', ['white', 'blue', 'black'], inkBottle, [U, W, K]),
  d('scribble', 'Pop art', 'Scribble!', 'A comic-book burst over halftone dots.', ['white', 'blue', 'black'], scribble),
  d('sharpeners', 'Pop art', 'Four sharpeners', 'One humble object, four colourways, gallery style.', ['grey', 'white', 'blue', 'black'], sharpeners),
  d('thriller', 'Film posters', 'The last draft', 'A cut-paper thriller poster for a film that never existed.', ['blue', 'white', 'black'], thriller),
  d('horror', 'Film posters', 'Shadow on the stairs', 'Silent-era horror: a long-fingered shadow climbs the wall.', ['grey', 'white', 'black'], horror),
  d('saucer', 'Film posters', 'They came for the pencils', 'A 1950s flying saucer beams up a pencil from a sleeping town.', ['blue', 'silver', 'black'], saucer),
  d('aliens', 'Video games', 'Alien rows', 'Original arcade sprites. Every pixel is a 2 mm raised square.', ['black', 'green', 'white'], aliens),
  d('platformer', 'Video games', 'Knight and slime', 'A side-scroller scene with a giant pencil as the goal post.', ['blue', 'brown', 'green', 'white', 'black'], platformer),
  d('circuit', 'Wildcards', 'Circuit board', 'Silver traces on green, with a pen nib on the main chip.', ['green', 'silver', 'black'], circuit),
  d('contours', 'Wildcards', 'Contour map', 'Stepped islands in ten heights. The one design that would also work in a single colour.', ['blue', 'green', 'brown', 'white'], contours, CONTOUR),
];
DESIGNS.find(x => x.id === 'ink').levels = [W, U, K];
