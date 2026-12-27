// The project's automatic check: every script parses, and every part of a range of sample
// boxes is a closed solid with a sensible volume. It also runs the checks of the list of
// parts, in check-parts.mjs, of stamping levels onto a part, in check-stamps.mjs, of the
// lid, in check-lids.mjs, of the finger
// cutouts, in check-cutouts.mjs, of the holes in the floor, in check-holes.mjs, of the
// dividers that can be taken out, in check-dividers.mjs, of the floors that lift out, in
// check-lifts.mjs, of the tray in its top, in check-tray.mjs, of how an inside is divided,
// in check-layout.mjs, of the three ways to measure a box, in check-sizes.mjs, of the
// rules that say whether a box can be made, in check-rules.mjs, of the boxes that start
// from an item, in check-items.mjs, of the format of saved designs, in check-designs.mjs,
// and of the files of the picture gallery, in gallery.mjs. Run it with `node
// scripts/check.mjs` after any change. It needs Node and nothing else.
//
// The samples are spread over threads by check-threads.mjs, and each of those runs this
// file as far as the call of shareOut. `--threads=1` does everything in one.
//
// The geometry is loaded the way the pages load it into their Web Worker: as the
// text of its functions, out of reach of anything defined in this file.
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isMainThread } from 'node:worker_threads';
import { checkParts } from './check-parts.mjs';
import { checkStamps } from './check-stamps.mjs';
import { checkLids } from './check-lids.mjs';
import { checkRules } from './check-rules.mjs';
import { checkDesigns } from './check-designs.mjs';
import { checkGallery } from './gallery.mjs';
import { checkLayout } from './check-layout.mjs';
import { checkSizes } from './check-sizes.mjs';
import { checkCutouts } from './check-cutouts.mjs';
import { checkHoles, wrongHoles } from './check-holes.mjs';
import { checkDividers, wrongDividers } from './check-dividers.mjs';
import { checkLifts, wrongLifts } from './check-lifts.mjs';
import { checkTray, trayed, wrongTray } from './check-tray.mjs';
import { checkItems, countsOf } from './check-items.mjs';
import { shareOut } from './check-threads.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let failures = 0;
const report = (name, passed, faults) => {
  console.log(`${faults.length ? 'FAIL' : 'pass'}  ${name}${passed.length ? ': ' + passed.join(', ') : ''}`);
  for (const fault of faults) console.log(`      ${fault}`);
  failures += faults.length;
};

// ---------- every script parses ----------
if (isMainThread) {
  const scripts = ['shared', 'maker', 'converter', 'gallery', 'scripts', 'images/gallery'].flatMap(folder => readdirSync(ROOT + folder).filter(f => /\.m?js$/.test(f)).map(f => `${folder}/${f}`));
  report(`syntax of ${scripts.length} scripts`, [], scripts.flatMap(file => {
    const { status, stderr } = spawnSync(process.execPath, ['--check', ROOT + file], { encoding: 'utf8' });
    return status ? [`${file} does not parse\n${stderr.trim()}`] : [];
  }));
  if (failures) process.exit(1);
  report('the pictures of the gallery', [], checkGallery());
}

// ---------- the geometry ----------
const text = file => readFileSync(ROOT + file, 'utf8');
const { engine, patterns, makeBoxParts, boxParts, defaults, SETTINGS, OTHER, TRAY_START, PRESETS, ITEMS, itemSettings, itemNote, boxFrom, limitsOf, RULES, conversionOf, LETTER, BEHIND, makeChecks, describeParts, partsToDraw, printedSize, viewsOf, viewFor, fitOnBed, wordsForFit, wordsForGaps, soundBed, makeDesigns, DESIGN_VERSION, MOST_SIDE, sections, measuring } = new Function(`${text('shared/engine.js')}
${text('shared/picturefile.js')}
${text('maker/patterns.js')}
${text('maker/box.js')}
${text('maker/settings.js')}
${text('maker/sections.js')}
${text('maker/checks.js')}
${text('maker/presets.js')}
${text('maker/items.js')}
${text('maker/parts.js')}
${text('maker/bed.js')}
${text('maker/designs.js')}
  const engine = makeEngine(), patterns = makePatterns();
  const defaults = { ...Object.fromEntries(SETTINGS.map(s => [s.name, s.initial])), ...OTHER };
  return { engine, patterns, defaults, SETTINGS, OTHER, TRAY_START, PRESETS, ITEMS, itemSettings, itemNote, boxFrom, limitsOf, RULES, conversionOf, LETTER, BEHIND, makeChecks, describeParts, partsToDraw, printedSize, viewsOf, viewFor, fitOnBed, wordsForFit, wordsForGaps, soundBed, makeDesigns, DESIGN_VERSION, MOST_SIDE, sections: { withSize, withMerge, withoutMerge, grown, soundSizes, soundMerges, withId, edgeName, soundEdges, sectionName, soundSections, dividerThere, sectionThere }, measuring: { measured, remeasured, relined, resized, joined, parted }, makeBoxParts, boxParts: makeBoxParts(engine.solid, patterns) };`)();

// A bitmap in the form the engine reads: bottom row first, `mm` to a pixel.
function bitmap(width, height, mm, at) {
  const W = Math.round(width / mm), H = Math.round(height / mm), map = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) map[y * W + x] = at((x + 0.5) * mm, (y + 0.5) * mm);
  return { map, W, H, mm };
}
// Stands in for lid text, which the page draws with the computer's fonts. It has
// what letters have: a hole, a slanted stroke, a dot, and corners that only touch.
const WORDS = [42, 12], drawn = (x, y) => {
  const ring = Math.abs(Math.hypot(x - 6, y - 6) - 4) < 1, slash = Math.abs(x - 16 - (y - 6) / 2) < 1 && y > 1 && y < 11;
  const dot = Math.hypot(x - 24, y - 3) < 1.2, steps = x > 30 && x < 40 && y > 1 && y < 11 && (Math.floor((x - 30) / 2.5) + Math.floor((y - 1) / 2.5)) % 2 === 0;
  return ring || slash || dot || steps ? 1 : 0;
};
const letters = bitmap(...WORDS, 0.1, drawn);
// Stands in for a faceplate's picture: a disc with a hole, a hill and a stripe, which meet
// and reach its edges. It is in as many colours as there are `inks`, up to five.
function picture(width, height, inks = INKS) {
  const perMm = Math.min(10, 1800 / Math.max(width, height)), W = Math.round(width * perMm), H = Math.round(height * perMm), img = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, r = Math.hypot(x - W * 0.5, y - H * 0.4) / Math.min(W, H);
    const colour = inks[Math.min(inks.length - 1, r < 0.05 && inks[4] ? 4 : r < 0.1 ? 2 : r < 0.25 ? 1 : v > 0.8 + 0.1 * Math.sin(u * 9) ? 3 : Math.abs(u - v) < 0.04 ? 1 : 0)];
    img.set([...[1, 3, 5].map(i => parseInt(colour.hex.slice(i, i + 2), 16)), 255], (y * W + x) * 4);
  }
  return { img, W, H };
}
// The same for text on a faceplate, as the page draws it: in two colours, in the middle.
// `size` is how big it is, 1 being as on the lid. Without any there is only the background.
function wording(width, height, size) {
  const perMm = Math.min(10, 1800 / Math.max(width, height)), W = Math.round(width * perMm), H = Math.round(height * perMm), img = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [u, v] = [(x - W / 2) / perMm / size + WORDS[0] / 2, (H / 2 - y) / perMm / size + WORDS[1] / 2], hex = size && drawn(u, v) ? LETTER : BEHIND;
    img.set([...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), 255], (y * W + x) * 4);
  }
  return { img, W, H };
}
const INKS = ['#f3f2ec', '#1f55a5', '#2f8049', '#1c1c1f'].map((hex, i) => ({ id: 'f' + i, hex })), FIVE = [...INKS, { id: 'f4', hex: '#754a2b' }];

// ---------- the sample boxes ----------
// Each sample is what it changes from a plain box with one open space, within the
// limits the page allows. The ready-made boxes are worked out as the page does it.
const every = style => ({ front: style, right: style, back: style, left: style });
const PLAIN = {
  width: 160, depth: 80, height: 100, wall: 4, floor: 4, walls: every('plain'), lid: 0, pull: 'ridge', text: null, letters: null, lidPattern: null, lidPicture: null, colours: 4,
  layout: { columns: [null], rows: [null], merged: [] }, divider: 2, raise: 0, dividerHeight: null, cutouts: null, holes: null, loose: null, lifts: null, trays: null,
  pattern: { size: 12, line: 1.6, depth: 1.2, swap: false }, ribWidth: 3, ribDepth: 1.2, ribPitch: 6,
  frame: 7, lip: 2, gap: 0.3, ease: 0.2, plate: 2, step: 1, recess: null,
};
const RECESS = { radius: 5.15, depth: 1.1, inset: 8 };
const RAISED = { text: { depth: 0.6 }, letters }, INSET = { text: { depth: -0.6 }, letters };
const SIDED = { front: 'plate', right: 'ribs', back: 'ribs', left: 'ribs' }, grid = (columns, rows, merged = []) => ({ layout: { columns: Array(columns).fill(null), rows: Array(rows).fill(null), merged } }), MANY = grid(4, 2);
const styles = ['plain', 'ribs', 'plate', ...Object.keys(patterns.list)];
const samples = [
  ...PRESETS.map(p => { const b = boxFrom({ ...defaults, ...p.set }); return [`ready-made: ${p.name}`, { ...b, letters: b.text && letters }]; }),
  // Every number of every item, but for those that give the same box as a smaller number.
  ...ITEMS.flatMap(item => { const seen = new Set(); return countsOf(item).flatMap(n => { const set = itemSettings(item, n), key = JSON.stringify(set); return seen.has(key) ? [] : (seen.add(key), [[`from an item: ${item.name}, ${n} ${item.many}`, boxFrom({ ...defaults, ...set })]]); }); }),
  ...styles.flatMap(style => [0, 3].map(lid => [`${style} walls, ${lid ? 'lid' : 'no lid'}`, { walls: every(style), lid }])),
  ...[0, 3].flatMap(lid => {
    const end = lid ? ', lid' : ', no lid';
    return [
      ['many sections' + end, { lid, ...MANY }],
      ['raised front row' + end, { lid, ...MANY, raise: 30 }],
      ['short dividers' + end, { lid, ...MANY, dividerHeight: 50 }],
      ['short dividers and a raised front row' + end, { lid, ...MANY, dividerHeight: 50, raise: 30 }],
      ['faceplate in front, ribs elsewhere, many sections' + end, { lid, ...MANY, walls: SIDED }],
      ['faceplates on two walls that meet' + end, { lid, walls: { ...every('plain'), front: 'plate', right: 'plate' } }],
      ['faceplates on opposite walls, patterns between' + end, { lid, walls: { front: 'plate', back: 'plate', left: 'hexagons', right: 'waves' } }],
      ['a different style on each wall' + end, { lid, ...MANY, walls: { front: 'plate', right: 'ribs', back: 'bricks', left: 'plain' } }],
      ['pattern with raised and flat swapped' + end, { lid, walls: every('hexagons'), pattern: { ...PLAIN.pattern, swap: true } }],
      ['smallest box' + end, { lid, width: 50, depth: lid ? 30 : 20, height: 40, wall: lid ? 3 : 0.8, floor: 0.6 }],
      ['largest box' + end, { lid, width: 400, depth: 400, height: 400, ...grid(20, 20) }],
    ];
  }),
  // Sections of different sizes, and merged ones. The dividers of the pinwheel all end
  // at another one, and those laid like bricks do at every row.
  ...[0, 3].flatMap(lid => {
    const end = lid ? ', lid' : ', no lid', layout = (columns, rows, merged = []) => ({ layout: { columns, rows, merged } }), pinwheel = layout([30, null, 45.5], [20, null, 15], [[0, 0, 2, 1], [2, 0, 1, 2], [0, 1, 1, 2], [1, 2, 2, 1]]);
    const bricks = Array.from({ length: 20 }, (_, r) => Array.from({ length: r % 2 ? 9 : 10 }, (_, i) => [2 * i + r % 2, r, 2, 1])).flat();
    return [
      ['uneven sections' + end, { lid, ...layout([67, null, 12.35], [null, 20]) }],
      ['uneven sections with nothing automatic' + end, { lid, ...layout([67, 69, 12], [48, 22]) }],
      ['sections merged across and to the back' + end, { lid, ...grid(4, 2, [[0, 0, 2, 1], [2, 0, 1, 2]]) }],
      ['every section merged into one' + end, { lid, ...grid(4, 2, [[0, 0, 4, 2]]), dividerHeight: 50, raise: 30 }],
      ['pinwheel of merged sections' + end, { lid, ...pinwheel }],
      ['pinwheel, short dividers and a raised front row' + end, { lid, ...pinwheel, dividerHeight: 50, raise: 30 }],
      ['uneven and merged sections behind faceplates' + end, { lid, ...pinwheel, walls: SIDED }],
      ['uneven and merged sections in the lowest box' + end, { lid, ...pinwheel, height: 12, floor: 1, raise: 3, dividerHeight: 4 }],
      ['uneven sections in the smallest box' + end, { lid, ...layout([12, null], [null]), width: 50, depth: lid ? 30 : 20, height: 12, wall: lid ? 3 : 0.8, floor: 0.6 }],
      ['the most sections, laid like bricks' + end, { lid, ...grid(20, 20, bricks), width: 400, depth: 400, height: 12 }],
    ];
  }),
  // Measured by section, which the settings turn into a box like any other.
  ...[
    ['two decks of cards, a raised front row, lid', { columns: 2, rows: 2, columnWidths: [67, 67], rowDepths: [93, 20.5], height: 30, raise: 8, lid: true }],
    ['as big as a box may be', { columns: 3, rows: 1, columnWidths: [130, 128, 130], rowDepths: [392], height: 396 }],
    ['one section, as small as a box may be, lid', { dividers: false, columnWidths: [44], rowDepths: [24], height: 5, wall: 3, lid: true }],
  ].map(([name, set]) => ['measured by section, ' + name, boxFrom({ ...defaults, sizeBy: 'section', walls: every('plain'), ...set })]),
  // Finger cutouts, in walls of each style, in dividers of every kind, and with as little
  // left of the wall around them as the rules allow. Under a lid only the front wall has one.
  ...[0, 3].flatMap(lid => {
    const end = lid ? ', lid' : ', no lid', cut = (at, width = 25, depth = 20) => ({ cutouts: { at: at.split(' '), width, depth } }), all = lid ? 'front0' : 'front0 right0 back0 left0', small = { lid, width: 60, depth: 50, height: 40 + lid };
    const many = (columns, rows) => boxParts.layOut({ left: 0, front: 0, width: 400, depth: 400, divider: 2 }, grid(columns, rows).layout).edges.map(e => e.id).filter(id => !lid || !/^[brl]/.test(id)).join(' ');
    return [
      ...styles.filter(style => style !== 'plate').map(style => [`cutouts in ${style} walls` + end, { ...small, walls: every(style), ...cut(all) }]),
      ['cutouts in every wall and divider' + end, { lid, ...MANY, ...cut(many(4, 2)) }],
      ['cutouts in every wall and divider, a different style on each wall' + end, { lid, ...MANY, walls: { front: 'dots', right: 'ribs', back: 'bricks', left: 'plain' }, ...cut(many(4, 2)) }],
      ['cutouts beside a faceplate, short dividers and a raised front row' + end, { lid, ...MANY, walls: SIDED, dividerHeight: 60, raise: 20, ...cut(lid ? 'x0,0 y1,0 x2,1' : 'back0 right1 left0 x0,0 y1,0 x2,1') }],
      ['cutouts around merged sections' + end, { lid, ...grid(4, 2, [[0, 0, 2, 1], [2, 0, 1, 2]]), ...cut(lid ? 'front0 front2 y0,0 x1,0 x2,1' : 'front0 front2 back2 right1 y0,0 x1,0 x2,1') }],
      ['cutouts as wide and deep as they may be' + end, { ...small, ...cut(all, 36, 33) }], // of the shorter walls: a pattern has no room below them
      ...['ribs', 'hexagons'].map(style => [`cutouts as wide and deep as they may be, ${style}` + end, { ...small, walls: every(style), ...cut(all, 36, 33) }]),
      ['cutouts as small as they may be, thin walls' + end, { ...small, wall: lid ? 3 : 0.8, ...cut(all, 10, 3) }],
      ['cutouts in the lowest box' + end, { lid, height: 12, floor: 2, ...cut(all, 25, 7 - lid) }],
      ['the most cutouts' + end, { lid, ...grid(20, 20), width: 400, depth: 400, height: 20, ...cut(many(20, 20), 10, 8) }],
      ['cutouts as the page asks for them' + end, { ...boxFrom({ ...defaults, dividers: true, lid: !!lid, cutouts: ['front0', 'x0,0'] }) }],
    ];
  }),
  // Holes in the floor: in one section and in many, with a raised front row, which has none,
  // with cutouts above them, and as large and as small as they may be.
  ...[0, 3].flatMap(lid => {
    const end = lid ? ', lid' : ', no lid', hole = (at, width = 25) => ({ holes: { at, width } }), small = { lid, width: 60, depth: 50, height: 20 }, pinwheel = grid(3, 3, [[0, 0, 2, 1], [2, 0, 1, 2], [0, 1, 1, 2], [1, 2, 2, 1]]);
    const all = (columns, rows) => boxParts.layOut({ left: 0, front: 0, width: 400, depth: 400, divider: 2 }, grid(columns, rows).layout).sections.map(s => s.id);
    return [
      ['hole in the floor' + end, { ...small, ...hole(['s0,0']) }],
      ['holes in some sections' + end, { ...small, ...grid(3, 2), ...hole(['s0,0', 's2,1'], 10) }],
      ['holes in every section' + end, { lid, height: 20, ...MANY, ...hole(all(4, 2)) }],
      ['holes behind a raised front row' + end, { lid, ...MANY, height: 30, raise: 8, dividerHeight: 15, ...hole(['s0,1', 's3,1']) }],
      ['holes among merged sections, a raised front row and cutouts' + end, { lid, ...pinwheel, width: 120, depth: 120, height: 30, raise: 5, ...hole(['s0,0', 's2,0', 's0,1', 's1,1', 's1,2'], 20), cutouts: { at: lid ? ['front0', 'x0,1'] : ['back1', 'front0', 'left1', 'x0,1'], width: 15, depth: 10 } }],
      ['holes behind a faceplate, ribs elsewhere' + end, { lid, ...MANY, walls: SIDED, ...hole(['s1,0', 's2,1']) }],
      ['hole as large as it may be, thinnest floor' + end, { ...small, floor: 0.6, wall: lid ? 3 : 0.8, ...hole(['s0,0'], (lid ? 44 : 48.4) - 6) }],
      ['largest hole there is' + end, { lid, width: 400, depth: 400, height: 12, wall: 3, ...hole(['s0,0'], 388) }],
      ['smallest holes, in the smallest sections' + end, { ...small, depth: 46, wall: 3, ...grid(4, 3), ...hole(all(4, 3), 5) }],
      ['the most holes, as large as they may be' + end, { lid, ...grid(20, 20), width: 400, depth: 400, height: 12, ...hole(all(20, 20), 11.7) }],
      ['holes as the page asks for them' + end, boxFrom({ ...defaults, dividers: true, lid: !!lid, floorHoles: ['s0,1', 's2,0'] })],
    ];
  }),
  // Removable dividers: between walls and dividers, with extra slots and slots on both sides
  // of a divider, past the end of a fixed one, on a raised floor, over a hole and with
  // cutouts, and in walls and dividers as thin as they may be. Every plate is tried in its
  // slots by wrongDividers.
  ...[0, 3].flatMap(lid => {
    const end = lid ? ', lid' : ', no lid', loose = (at, spacing = null) => ({ loose: { at: at.split(' '), every: spacing } }), TEE = grid(3, 2, [[1, 0, 1, 2]]), small = { lid, width: 90, depth: 70, height: 30 };
    return [
      ['removable divider' + end, { ...small, ...grid(2, 1), ...loose('x0,0') }],
      ['removable dividers and extra slots' + end, { lid, ...MANY, divider: 3, ...loose('x0,0 x2,1', 12) }],
      ['removable dividers both ways, with extra slots' + end, { lid, ...grid(3, 2), ...loose('x0,0 y2,0', 9) }],
      ['removable dividers on both sides of a divider' + end, { ...small, ...grid(2, 3), divider: 3, ...loose('x0,0 x0,1 x0,2', 7) }],
      ['removable dividers past the end of a fixed one' + end, { lid, ...TEE, ...loose('x0,0 x0,1 x1,0 x1,1', 20) }],
      ['removable dividers past a step in the floor' + end, { lid, ...TEE, raise: 30, ...loose('x0,0 x0,1') }],
      ['removable dividers, low, on a raised front row' + end, { lid, ...MANY, raise: 30, dividerHeight: 33, ...loose('x0,0 x1,0', 15) }],
      ['removable dividers with cutouts, over holes' + end, { ...small, ...grid(2, 2), ...loose('x0,0', 8), cutouts: { at: ['x0,0', 'y0,0', 'front1'], width: 15, depth: 10 }, holes: { at: ['s0,0', 's1,0'], width: 12 } }],
      ['removable dividers in the thinnest walls' + end, { ...small, ...grid(2, 2), wall: lid ? 3.95 : 1.9, divider: 1.9, ...loose('x0,0', 5) }],
      ['removable dividers with the smallest gap' + end, { ...small, ...grid(2, 1), gap: 0.1, divider: 0.8, ...loose('x0,0', 4) }],
      ['removable dividers with the biggest gap' + end, { ...small, ...grid(2, 2), gap: 1, wall: 5, divider: 5.8, ...loose('x0,0 x0,1', 10) }],
      ['removable dividers behind a faceplate, ribs elsewhere' + end, { lid, ...grid(4, 1), walls: SIDED, ...loose('x0,0 x1,0 x2,0', 10) }],
      ['removable dividers in the lowest box' + end, { lid, ...grid(4, 1), height: 12, ...loose('x0,0 x1,0 x2,0', 5) }],
      ['removable dividers in the most sections' + end, { lid, ...grid(20, 20), width: 400, depth: 400, height: 30, divider: 3, ...loose(Array.from({ length: 19 }, (_, i) => `x${i},${i % 2}`).join(' '), 6) }],
      ['removable dividers as the page asks for them' + end, boxFrom({ ...defaults, dividers: true, divider: 3, lid: !!lid, looseDividers: ['x0,0', 'x2,1'], spareSlots: true })],
    ];
  }),
  // Lifting floors: in the whole box and in some or all sections, held through cutouts, over
  // low dividers and from behind, over holes, on a raised floor and between removable
  // dividers, and in sections as small and as low as they may be. Every one is tried in its
  // place by wrongLifts.
  ...[0, 3].flatMap(lid => {
    const end = lid ? ', lid' : ', no lid', lift = at => ({ lifts: { at: at.split(' ') } }), cut = (at, width = 25, depth = 20) => ({ cutouts: { at: at.split(' '), width, depth } }), small = { lid, width: 90, depth: 70, height: 30 }, pinwheel = grid(3, 3, [[0, 0, 2, 1], [2, 0, 1, 2], [0, 1, 1, 2], [1, 2, 2, 1]]);
    const all = (columns, rows) => Array.from({ length: columns * rows }, (_, i) => `s${i % columns},${Math.floor(i / columns)}`).join(' ');
    return [
      ['lifting floor in the whole box' + end, { lid, ...lift('s0,0') }],
      ['lifting floor held through cutouts' + end, { ...small, ...grid(1, 2), ...cut('front0 y0,0'), ...lift('s0,0') }],
      ['lifting floors in some sections' + end, { ...small, ...grid(2, 2), width: 120, ...cut('front0 x0,1'), ...lift('s0,0 s1,1') }],
      ['lifting floors in every section, each held through one cutout' + end, { ...lid ? { lid, ...grid(4, 1), depth: 48 } : MANY, ...cut(lid ? 'front0 front1 front2 front3' : 'front0 front1 front2 front3 back0 back1 back2 back3'), ...lift(all(4, lid ? 1 : 2)) }],
      ['lifting floors in merged sections, on a raised front row' + end, { lid, ...pinwheel, width: 180, depth: 180, height: 60, raise: 20, ...lift('s0,0 s2,0 s0,1 s1,1 s1,2'), ...cut('x1,0 y0,0') }],
      ['lifting floors over low dividers' + end, { lid, ...grid(4, 2), dividerHeight: 32, ...lift('s1,0 s2,1') }],
      ['lifting floors over holes' + end, { ...small, ...grid(2, 1), width: 120, ...lift('s0,0 s1,0'), holes: { at: ['s0,0', 's1,0'], width: 25 } }],
      ['lifting floors beside removable dividers with extra slots' + end, { lid, ...grid(3, 2), depth: 100, wall: 5, divider: 3, loose: { at: ['x0,0', 'x1,1'], every: 10 }, ...cut('x0,0 y2,0'), ...lift('s0,0 s2,0') }],
      ['lifting floor behind a faceplate, ribs elsewhere' + end, { lid, ...grid(2, 2), width: 160, depth: 110, walls: SIDED, ...lift('s0,0 s1,1') }],
      ['lifting floor as low as it may be' + end, { ...small, height: 17 + lid, ...lift('s0,0') }],
      ['lifting floor as small as it may be, from behind' + end, { ...small, wall: 3, width: 6 + 1 + 4 + 12 + 30, depth: 30, ...lift('s0,0') }],
      ['lifting floor as small as it may be, through cutouts' + end, { ...small, wall: 3, ...grid(3, 1), divider: 1.6, depth: 30, layout: { columns: [null, 17, null], rows: [null], merged: [] }, ...cut('x0,0 x1,0', 16, 12), ...lift('s1,0') }],
      ['lifting floor as narrow as it may be' + end, { ...small, wall: 3, depth: lid ? 30 : 22, ...lid ? { layout: { columns: [null], rows: [16, null], merged: [] }, divider: 1.6 } : {}, ...lift('s0,0') }],
      ...[0.1, 1].map(gap => [`lifting floor with a gap of ${gap} mm` + end, { ...small, gap, ...lift('s0,0') }]),
      ['the largest lifting floor' + end, { lid, width: 400, depth: 400, height: 400, ...lift('s0,0') }],
      ['the most lifting floors' + end, { lid, ...grid(20, 20), width: 400, depth: 400, height: 40, dividerHeight: 12, ...lift(Array.from({ length: 162 }, (_, i) => [2 * (i % 9) + 1 + Math.floor(i / 9) % 2, Math.floor(i / 9) + 1]).map(([c, r]) => `s${c},${r}`).join(' ')) }], // like the squares of a chessboard, but not at the walls
      ['lifting floors as the page asks for them' + end, boxFrom({ ...defaults, dividers: true, lid: !!lid, cutouts: ['x0,0', 'x1,0'], liftingFloors: ['s0,0', 's2,0'] })],
    ];
  }),
  // Trays, on a ledge, on the dividers and on the floor, one or several, with one section and with many, over everything
  // that may be under one, and as shallow, deep, small and large as they may be. Every one
  // is tried in its place by wrongTray.
  ...[false, true].flatMap(lid => {
    const end = lid ? ', lid' : ', no lid', tray = changes => boxFrom(trayed({ ...defaults, walls: every('plain'), lid, tray: true, trayRest: 'ledge', ...changes }, TRAY_START)), OPEN = { dividers: false }, ON = { trayRest: 'below' }, TWELVE = { trayColumns: 4, trayRows: 3 }, FOUR = [{}, {}, {}, {}], sides = lid ? [] : ['left0', 'right0'];
    return [
      ['tray with one section on a ledge' + end, tray({ ...OPEN, trayColumns: 1 })],
      ['tray with sections of its own on a ledge' + end, tray({ trayColumns: 3, trayRows: 2, trayColumnWidths: [40], trayMergedSections: [[1, 0, 2, 1]] })],
      ['tray with one section on the dividers' + end, tray({ ...ON, trayColumns: 1 })],
      ['tray with many sections on the dividers' + end, tray({ ...ON, trayColumns: 4, trayRows: 3 })],
      ['tray on the dividers round merged sections' + end, tray({ ...ON, columns: 4, rows: 3, depth: 120, mergedSections: [[1, 1, 2, 1]] })],
      ['tray on dividers with cutouts and a raised front row' + end, tray({ ...ON, columns: 4, rows: 2, raise: 30, cutouts: ['x0,0', 'y1,0', 'front0'], cutoutDepth: 30 })],
      ['tray held at the front and the back' + end, tray({ width: 80, depth: 170, columns: 2, trayColumns: 1, trayRows: 3 })],
      ['tray on what cutouts leave of a ledge' + end, tray({ rows: 1, columns: 2, cutouts: sides, cutoutWidth: 66, cutoutDepth: 93 })],
      ['tray over cutouts in every wall' + end, tray({ columns: 2, rows: 2, cutouts: lid ? ['front0', 'front1'] : ['front0', 'front1', 'back0', 'left0', 'left1', 'right0'], cutoutDepth: 40 })],
      ['tray over holes, lifting floors and removable dividers' + end, tray({ width: 260, depth: 110, divider: 3, wall: 5, floorHoles: ['s0,1'], liftingFloors: ['s1,0', 's2,0'], cutouts: ['x0,0'], looseDividers: ['x0,1', 'x2,1'], spareSlots: true })],
      ['tray on the dividers, some of them removable' + end, tray({ ...ON, divider: 3, wall: 5, columns: 4, rows: 3, depth: 130, looseDividers: ['x1,0', 'x1,1'] })],
      ['tray behind a faceplate, ribs elsewhere' + end, tray({ walls: SIDED, height: 90 })],
      ['shallowest tray in the lowest box' + end, tray({ ...OPEN, trayDepth: 10, height: 4 + 5 + 1.6 + 10 + 1 + 3 * lid })],
      ['deepest tray' + end, tray({ trayDepth: 100, height: 130 })],
      ['smallest tray' + end, tray({ ...OPEN, trayColumns: 1, trayDepth: 10, width: 50, depth: 30, wall: 3, height: 25 })],
      ['narrowest finger holds' + end, tray({ ...OPEN, trayColumns: 1, wall: 3, width: 80, depth: lid ? 30 : 6 + 1 + 3.2 + 15, height: 35 })],
      ['largest tray, with the most sections' + end, tray({ width: 400, depth: 400, height: 60, trayColumns: 20, trayRows: 20, trayColumnWidths: [28, ...Array(18).fill(null), 28] })],
      ...[0.1, 1].flatMap(gap => [OPEN, ON].map(rest => [`tray ${rest.trayRest ? 'on the dividers' : 'on a ledge'} with a gap of ${gap} mm` + end, tray({ ...rest, gap })])),
      ['four trays of twelve sections on the floor' + end, tray({ ...ON, ...OPEN, ...TWELVE, stack: FOUR })],
      ['four trays of twelve sections on the dividers' + end, tray({ ...ON, ...TWELVE, stack: FOUR })],
      ['four trays of twelve sections on a ledge' + end, tray({ ...TWELVE, stack: FOUR })],
      ['three different trays on dividers of a given height' + end, tray({ ...ON, columns: 4, rows: 2, fullDividers: false, dividerHeight: 25, stack: [{ trayDepth: 10, trayColumns: 5 }, { trayDepth: 17.5, trayColumnWidths: [40] }, { trayDepth: 12, trayRows: 3, trayMergedSections: [[0, 0, 1, 3]] }] })],
      ['as many trays as there can be' + end, tray({ ...ON, ...OPEN, height: 130, trayDepth: 10, stack: Array(10).fill({}) })],
      ['one tray on the floor of a high box' + end, tray({ ...ON, ...OPEN, height: 160 })],
      ['two trays on a raised floor, with cutouts and a faceplate' + end, tray({ ...ON, columns: 1, rows: 1, raise: 12, walls: { front: 'plate', right: 'ribs', back: 'dots', left: 'plain' }, cutouts: lid ? [] : ['left0', 'right0', 'back0'], cutoutDepth: 60, trayDepth: 15, stack: [{}, {}] })],
      ['two trays over a hole in the floor, with a gap of 1 mm' + end, tray({ ...ON, ...OPEN, gap: 1, floorHoles: ['s0,0'], stack: [{}, { trayDepth: 30 }] })],
      ['two trays over lifting floors and removable dividers' + end, tray({ ...ON, columns: 4, rows: 3, depth: 130, height: 110, divider: 3, wall: 5, liftingFloors: ['s1,0'], cutouts: ['x0,0'], looseDividers: ['x1,0', 'x1,1'], stack: [{}, { trayColumns: 5 }] })],
      ['two trays on the floor, measured by section' + end, tray({ ...ON, ...OPEN, sizeBy: 'section', columnWidths: [150], rowDepths: [80], height: 60, stack: [{}, {}] })],
      ['tray, measured by section' + end, tray({ sizeBy: 'section', columns: 2, rows: 1, columnWidths: [67, 67], rowDepths: [93], height: 30, trayDepth: 15 })],
    ];
  }),
  // The lowest there may be, which check-rules.mjs holds the rules to. Under a lid the
  // front wall is lower, so its pattern needs that much more height.
  ...[0, 3].flatMap(lid => {
    const end = `, ${lid ? 'lid' : 'no lid'}`;
    return [
      ...['plain', 'ribs'].map(style => [`lowest box, ${style} walls` + end, { lid, height: 12, walls: every(style) }]),
      ...Object.keys(patterns.list).map(style => [`lowest box, ${style} walls` + end, { lid, height: 20.4 + lid, walls: every(style) }]),
      ['lowest box, small deep pattern' + end, { lid, height: 18 + lid, walls: every('cubes'), pattern: { size: 4, line: 0.8, depth: 4, swap: true } }],
      ['lowest box, small flat pattern' + end, { lid, height: 12 + lid, walls: every('basket'), pattern: { size: 4, line: 0.8, depth: 1, swap: false } }],
      ['lowest box, faceplates' + end, { lid, height: 34.6, walls: every('plate') }],
      ['lowest box, faceplate in front, ribs elsewhere, many sections' + end, { lid, ...MANY, height: 34.6, walls: SIDED }],
      ['lowest box, many sections' + end, { lid, ...MANY, height: 12 }],
      ['lowest box, raised front row' + end, { lid, ...MANY, height: 12, floor: 1, raise: 3 }],
      ['lowest box, short dividers' + end, { lid, ...MANY, height: 12, dividerHeight: 1 }],
      ['lowest and smallest box' + end, { lid, width: 50, depth: lid ? 30 : 20, height: 12, wall: lid ? 3 : 0.8, floor: 0.6 }],
      ['lowest and largest box' + end, { lid, width: 400, depth: 400, height: 12, ...grid(20, 20) }],
    ];
  }),
  ['lowest box, raised lid text', { lid: 3, height: 12, ...RAISED }],
  ['lowest box, inset lid text', { lid: 3, height: 12, ...INSET }],
  ['lowest box, thickest lid', { lid: 8, height: 13.6, floor: 0.6 }],
  ...[0.1, 1].map(gap => [`lowest box, gap of ${gap} mm, lid`, { lid: 3, height: 12, gap }]),
  ['raised lid text', { lid: 3, ...RAISED }],
  ['inset lid text', { lid: 3, ...INSET }],
  ['raised lid text over a faceplate', { lid: 3, ...RAISED, ...MANY, walls: SIDED }],
  // Each pull, on the thinnest lid it can have and the thickest, on the smallest lid
  // there is, and with text. The samples above have the ridge.
  ...['ridge', 'scoop', 'notch', 'none'].flatMap(pull => {
    const least = boxParts.leastLid(pull) || 2, small = { width: 50, depth: 30, height: 20, wall: 3, floor: 0.6 };
    return [
      [`lid with ${pull}`, { lid: 3, pull }],
      [`lid with ${pull}, raised text`, { lid: 3, pull, ...RAISED }],
      [`lid with ${pull}, inset text`, { lid: 3, pull, ...INSET }],
      [`lid with ${pull}, deep inset text as low as a hollow`, { lid: 3, pull, letters, text: { depth: -2.2 } }],
      [`lid with ${pull}, over a faceplate`, { lid: 3, pull, ...RAISED, walls: SIDED }],
      [`thinnest lid with ${pull}`, { lid: least, pull, ...RAISED }],
      [`thickest lid with ${pull}`, { lid: 8, pull, ...INSET }],
      ...[0.1, 1].map(gap => [`smallest box, lid with ${pull}, gap of ${gap} mm`, { lid: least, pull, gap, ...small }]),
      [`smallest box, thickest lid with ${pull}`, { lid: 8, pull, ...small }],
      [`largest box, lid with ${pull}`, { lid: 3, pull, width: 400, depth: 400, height: 12, ...INSET }],
    ];
  }),
  // Recesses under the base, with every wall style, and at the limits of the rules: 0.8 mm
  // left above them, round them and between them.
  ...[0, 3].flatMap(lid => {
    const end = lid ? ', lid' : ', no lid', recess = RECESS, small = { width: 60, depth: 50, height: 40 };
    const under = changes => boxFrom(trayed({ ...defaults, walls: every('plain'), lid: !!lid, floor: 1.9, recesses: true, tray: true, trayRest: 'below', ...changes }, TRAY_START));
    return [
      ...styles.map(style => [`recesses, ${style} walls` + end, { lid, recess, ...small, walls: every(style) }]),
      ['recesses, raised front row, short dividers, a different style on each wall' + end, { lid, recess, ...MANY, raise: 30, dividerHeight: 50, walls: { front: 'plate', right: 'ribs', back: 'bricks', left: 'plain' } }],
      ['recesses, raised front row' + end, { lid, recess, ...MANY, raise: 30 }],
      ['recesses, lowest box, thinnest floor' + end, { lid, height: 12, floor: 1.1, recess: { radius: 5.15, depth: 0.3, inset: 5.95 } }],
      ['recesses, as close as can be on the smallest box' + end, { lid, width: 50, depth: lid ? 30 : 20, height: 12, wall: lid ? 3 : 0.8, floor: 1.9, recess: lid ? { radius: 6.9, depth: 1.1, inset: 7.7 } : { radius: 4.4, depth: 1.1, inset: 5.2 } }],
      ['recesses, as near a hole in the floor as can be' + end, { lid, ...small, floor: 1.9, recess: { ...recess, inset: 14.6 }, holes: { at: ['s0,0'], width: 25 } }],
      ['recesses, under slots of removable dividers and holes, thinnest floor' + end, { lid, ...small, ...grid(3, 2), floor: 1.9, recess, wall: 5, divider: 3, loose: { at: ['x0,0', 'x1,1'], every: 5 }, holes: { at: ['s1,0'], width: 9 } }],
      ['recesses, under lifting floors and holes, thinnest floor' + end, { lid, ...small, width: 120, ...grid(2, 1), floor: 1.9, recess, lifts: { at: ['s0,0', 's1,0'] }, holes: { at: ['s0,0', 's1,0'], width: 25 } }],
      ['recesses, largest box, widest and deepest' + end, { lid, width: 400, depth: 400, height: 40, floor: 10.9, ...grid(20, 20), ribWidth: 0.4, ribPitch: 0.8, walls: every('ribs'), recess: { radius: 12.65, depth: 10.1, inset: 100 } }],
      ['recesses, under four trays on the floor and a hole, thinnest floor' + end, under({ dividers: false, floorHoles: ['s0,0'], stack: [{}, {}, {}, {}] })],
      ['recesses, under trays on dividers, lifting floors and slots, thinnest floor' + end, under({ columns: 4, rows: 3, depth: 130, height: 110, divider: 3, wall: 5, liftingFloors: ['s1,0'], cutouts: ['x0,0'], looseDividers: ['x1,0', 'x1,1'], stack: [{}, { trayColumns: 5 }] })],
      ['recesses, under a tray on a ledge that cutouts go through, thinnest floor' + end, under({ trayRest: 'ledge', rows: 1, columns: 2, cutouts: lid ? ['front0'] : ['left0', 'right0'], cutoutWidth: 60, cutoutDepth: 90 })],
      ['recesses, under a tray, measured by section' + end, under({ trayRest: 'ledge', sizeBy: 'section', columns: 2, rows: 1, columnWidths: [67, 67], rowDepths: [73], height: 30, trayDepth: 15 })],
    ];
  }),
  ...ITEMS.map(item => [`from an item, with recesses: ${item.name}, ${item.most} ${item.many}`, boxFrom({ ...defaults, ...itemSettings(item, item.most), recesses: true })]),
  // Each pattern on the lid, without text and with both kinds, at its limits, round each
  // pull, and on the smallest lid and the largest.
  ...Object.keys(patterns.list).flatMap(style => {
    const lidPattern = { style, size: 12, line: 1.6, depth: 0.6 }, b = { lid: 3, width: 70, depth: 50, height: 12, lidPattern };
    return [
      [`${style} on the lid`, b], [`${style} on the lid, raised text`, { ...b, ...RAISED }], [`${style} on the lid, inset text`, { ...b, pull: 'none', ...INSET }],
      [`${style} on the smallest lid, small and thin`, { ...b, width: 50, depth: 30, wall: 3, lid: 2, lidPattern: { style, size: 4, line: 0.8, depth: 0.2 } }],
    ];
  }),
  ...['ridge', 'scoop', 'notch', 'none'].flatMap(pull => [RAISED, INSET].map(text => [`pattern on a lid with ${pull}, ${text === INSET ? 'inset' : 'raised'} text`, { lid: 8, pull, width: 90, height: 20, lidPattern: { style: 'cubes', size: 9, line: 2, depth: 2 }, ...text }])),
  ...['hexagons', 'dots'].flatMap(style => [
    [`${style} on the lid, lines as wide as they can be`, { lid: 3, lidPattern: { style, size: 12, line: 8.4, depth: 0.6 } }],
    [`${style} on the lid, as big as they can be`, { lid: 3, lidPattern: { style, size: 80, line: 20, depth: 2 }, ...RAISED }],
  ]),
  ...[0.1, 1].map(gap => [`pattern on the lid, gap of ${gap} mm, over a faceplate`, { lid: 3, gap, width: 90, depth: 60, height: 40, walls: SIDED, lidPattern: { style: 'waves', size: 12, line: 1.6, depth: 0.6 } }]),
  ['pattern on the largest lid, inset text', { lid: 3, width: 400, depth: 400, height: 12, lidPattern: { style: 'hexagons', size: 12, line: 1.6, depth: 0.6 }, ...INSET }],
  ...[...ITEMS.map(item => [item.name, itemSettings(item, item.most)]), ...PRESETS.map(p => [p.name, p.set])].map(([name, set], i) => [`pattern on the lid: ${name}`, { ...boxFrom({ ...defaults, ...set, lid: true, lidDecor: 'pattern', lidPattern: Object.keys(patterns.list)[i], lidText: 'HI', lidTextStyle: i % 2 ? 'inset' : 'raised' }), letters }]),
  ...[
    ['four trays on a ledge, raised text', { lidPattern: 'waves', trayRest: 'ledge', stack: [{}, { trayColumns: 3 }, {}, { trayDepth: 12 }] }],
    ['trays on the dividers, inset text, scoop', { lidPattern: 'petals', lidPull: 'scoop', lidThickness: 4, lidTextStyle: 'inset', trayRest: 'below', stack: [{}, {}] }],
    ['a tray in the lowest box for it, the highest pattern', { lidPattern: 'cubes', lidPatternDepth: 2, height: 29.6, dividers: false, trayRest: 'below', lidPull: 'none' }],
    ['a tray, recesses, measured by section', { lidPattern: 'dots', sizeBy: 'section', columns: 2, rows: 1, columnWidths: [67, 67], rowDepths: [73], height: 30, trayRest: 'ledge', recesses: true, lidPull: 'notch' }],
  ].map(([name, set]) => [`pattern on the lid over ${name}`, { ...boxFrom(trayed({ ...defaults, walls: every('plain'), lid: true, lidDecor: 'pattern', lidText: 'HI', tray: true, ...set }, TRAY_START)), letters }]),
  // Large faces of exact diagonal lines were once not closed, or came out with ten times
  // the triangles. The last number is the most that a part may have.
  ['herringbone on a large lid', { lid: 3, pull: 'none', width: 345, depth: 389, height: 12, lidPattern: { style: 'herringbone', size: 12, line: 1.2, depth: 0.6 } }, 1e5],
  ['small herringbone on a large lid with a ridge', { lid: 3, width: 350, depth: 350, height: 12, lidPattern: { style: 'herringbone', size: 5, line: 0.8, depth: 0.6 } }, 5e5], // with tiles of 128 dots it has 4.8 million
  // Pictures on the lid, of which `colours` says how many they have: round each pull, at the
  // limits of the lid and of a step, where there is only just room, and on the widest lid.
  ...[['ridge', 2], ['scoop', 3], ['notch', 4], ['none', 5]].flatMap(([pull, colours]) => {
    const b = { lid: 3, pull, colours, width: 60, depth: 60, height: 12, lidPicture: { step: 0.6 } };
    return [
      [`picture of ${colours} colours on a lid with ${pull}`, b],
      [`picture of ${colours} colours on the thinnest lid with ${pull}, in thin steps`, { ...b, lid: boxParts.leastLid(pull) || 2, lidPicture: { step: 0.1 }, gap: 0.1 }],
      [`picture of ${colours} colours on the thickest lid with ${pull}, in steps of 5 mm`, { ...b, lid: 8, height: 20, lidPicture: { step: 5 }, gap: 1 }],
      [`picture of ${colours} colours where a lid with ${pull} has only just room`, { ...b, width: 50, depth: { ridge: 47.1, scoop: 53.1, notch: 53.1, none: 32.1 }[pull] }],
    ];
  }),
  ['picture on the lid, over a faceplate', { lid: 3, width: 60, depth: 50, height: 40, walls: SIDED, lidPicture: { step: 1 } }],
  ...[...ITEMS.map(item => [item.name, itemSettings(item, item.most)]), ...PRESETS.map(p => [p.name, p.set])].map(([name, set]) => [`picture on the lid: ${name}`, { ...boxFrom({ ...defaults, ...set, lid: true, lidDecor: 'picture' }), colours: 3 }]),
  ...[
    ['two trays on a ledge', { trayRest: 'ledge', stack: [{}, { trayColumns: 3 }] }],
    ['a tray in the lowest box for it, no pull', { height: 29.6, dividers: false, trayRest: 'below', lidPull: 'none' }],
    ['trays on the dividers, scoop', { trayRest: 'below', lidPull: 'scoop', lidThickness: 4, stack: [{}, {}] }],
  ].map(([name, set]) => [`picture on the lid over ${name}`, { ...boxFrom(trayed({ ...defaults, walls: every('plain'), lid: true, lidDecor: 'picture', tray: true, ...set }, TRAY_START)), colours: 3 }]),
  ['picture on a lid as wide as it can be', { lid: 3, width: 400, depth: 60, height: 12, colours: 5, lidPicture: { step: 1 } }],
  ['thickest lid, with a faceplate in front', { lid: 8, frame: 10, walls: SIDED }],
  ...[0.1, 1].map(gap => [`gap of ${gap} mm, lid and faceplates`, { lid: 3, gap, walls: every('plate') }]),
  // Text on faceplates, of which `size` says how big it is.
  ...['raised', 'inset'].flatMap(plateTextStyle => [
    [`${plateTextStyle} text on faceplates, lid`, { lid: 3, words: { size: 1.4, plateTextStyle }, walls: every('plate') }],
    [`${plateTextStyle} text on faceplates, tiny`, { words: { size: 0.25, plateTextStyle }, walls: SIDED }],
    [`${plateTextStyle} text on the lowest faceplates, from edge to edge`, { height: 34.6, depth: 58, width: 58, words: { size: 1.02, plateTextStyle }, walls: every('plate') }],
  ]),
  ['inset text on the largest faceplate, thin', { width: 400, depth: 400, height: 400, plate: 0.8, step: 0.1, words: { size: 0.3, plateTextStyle: 'inset' }, walls: SIDED }],
  ['faceplates made from text, without any', { words: { size: 0 }, walls: SIDED }],
];

// ---------- checking them ----------
// A box with the picture on its lid converted, as the page asks for it.
function withPicture(b) {
  if (!b.lidPicture) return b;
  const { width, height } = boxParts.pictureRoom(b), inks = FIVE.slice(0, b.colours);
  return { ...b, picture: engine.convert({ ...picture(width, height, inks), imageKey: `lid ${width} ${height} ${b.colours}`, options: { colours: 0, overrides: {}, order: [], smoothing: 0.3, minimum: 0.8, speck: 0.6, filaments: FIVE, keepDrawn: true, placeNew: true, width, height, thickness: b.lid, step: b.lidPicture.step, levelsOnly: true } }) };
}
// How the page has a faceplate converted that is made from text.
const textOptions = ({ size, ...changes }) => conversionOf(defaults, { ...defaults, plateFrom: 'text', plateInk: 'f3', plateGround: 'f2', ...changes });
// What is wrong with a part, if anything. A solid cannot be empty, inside out or
// bigger than the space it fits in.
function wrongWith({ positions, open, forced = 0, volume }) {
  const around = printedSize(positions).reduce((product, side) => product * side, 1);
  return [
    open !== 0 && `open edges: ${open}`, forced !== 0 && `forced fills: ${forced}`,
    !(volume > 0 && volume <= around * 1.0001) && `a volume of ${volume} mm³ in a space of ${around} mm³`,
  ].filter(Boolean);
}
const roundArea = r => 32 * r * r * Math.sin(Math.PI / 32); // of a round pocket, which has 64 corners
// How much a box with plain walls and no lid is out from what its layout comes to: the
// walls, the dividers and the floor of each section, less its cutouts, holes and recesses.
// A box can be a closed solid with the wrong sections in it. What is round is made of short
// lines, so it may be out by a hundredth. Where each hole is, wrongHoles looks at.
function wrongLayout(b, volume) {
  const { on, list, floor: thick } = b.trays || {}, ledge = on === 'ledge' ? b.trays.ledge : 0, under = !on || on === 'floor' || on === 'dividers' && b.dividerHeight !== null ? Infinity : b.height - 1 - list.reduce((sum, t) => sum + t.depth + thick, 0); // how high the lowest tray rests, if that is lower than the dividers would be
  const inside = { left: b.wall + ledge, front: b.wall, width: b.width - 2 * b.wall - 2 * ledge, depth: b.depth - 2 * b.wall, divider: b.divider }, area = inside.width * inside.depth, step = 2 * ledge * inside.depth;
  const sections = boxParts.layOut(inside, b.layout).sections.map(s => { const raised = s.row === 0 && s.down === 1 && b.raise > 0; return { area: (s.x1 - s.x0) * (s.y1 - s.y0), floor: b.floor + (raised ? b.raise : 0), holed: !raised && b.holes?.at.includes(s.id) }; }), sum = of => sections.reduce((total, s) => total + of(s), 0);
  const cut = boxParts.insideOf(b).edges.map(e => boxParts.cutoutOn(b, e)).filter(Boolean).reduce((total, c) => total + (c.width * (c.top - c.bottom) - (2 - Math.PI / 2) * c.round ** 2) * (c.along === 'x' ? c.y1 - c.y0 : c.x1 - c.x0), 0);
  const holed = sections.filter(s => s.holed).length * (Math.PI / 4 * b.holes?.width ** 2 * b.floor || 0);
  const recessed = b.recess ? 4 * roundArea(b.recess.radius) * b.recess.depth : 0;
  const right = (b.width * b.depth - area - step) * b.height + (step && step * under) + (area - sum(s => s.area)) * Math.min(b.height, under, b.floor + (b.dividerHeight ?? Infinity)) + sum(s => s.area * s.floor) - cut - holed - recessed;
  return Math.abs(volume - right) > 1e-4 * right + 0.01 * (cut + holed) ? [`a volume of ${volume} mm³, and its layout comes to ${right} mm³`] : [];
}
// What is wrong with the floor of a box that has recesses: it must be as thick above them as
// it is said to be. So nothing may face up lower than that, whatever stands on the floor or
// slides in and out above it.
function wrongFloor(b, { positions: p }) {
  for (let i = 0; i < p.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.subarray(i, i + 9), low = Math.min(az, bz, cz), x = (ax + bx + cx) / 3, y = (ay + by + cy) / 3;
    if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) > 1e-3 && low < b.floor - 1e-3 && x > 0 && x < b.width && y > 0 && y < b.depth) return [`a floor only ${low} mm high at ${x}, ${y}`];
  }
  return [];
}
const plates = new Map(); // walls of the same size have the same faceplate, so each is made once
function faceplate(b, side) { // as the page asks for it
  const z = boxParts.sizes(b, side), { pictureWidth: width, pictureHeight: height, reach } = z;
  const options = {
    ...b.words ? textOptions(b.words) : { colours: 0, overrides: {}, order: [], smoothing: 0.3, minimum: 0.8, speck: 0.6 }, filaments: INKS, keepDrawn: true, placeNew: true,
    width, height, thickness: b.plate, step: b.step, side: reach, below: reach + b.gap,
  }, key = JSON.stringify([options, b.words]);
  if (!plates.has(key)) plates.set(key, engine.convert({ ...b.words ? wording(width, height, b.words.size) : picture(width, height), imageKey: key, options }));
  return plates.get(key);
}
// The parts of a sample, listed as the page lists them.
const colours = { box: INKS[0].hex, lid: INKS[1].hex };
function partsOf(changes) {
  const box = withPicture({ ...PLAIN, ...changes }), sides = boxParts.sides.filter(s => box.walls[s] === 'plate');
  const plates = Object.fromEntries(sides.map(s => [s, { name: 'sample', mesh: faceplate(box, s) }]));
  const meshes = boxParts.make(box), list = describeParts({ box, meshes, plates, picture: box.picture?.levels.map(l => ({ ...l, hex: FIVE.find(k => k.id === l.filament).hex })), colours, layer: 0.2, sizes: boxParts.sizes });
  for (const key in meshes) if (!list.some(p => p.mesh === meshes[key])) throw new Error(`${key} is made but not listed`);
  return list;
}
const { resultOf, stopped } = shareOut(new URL(import.meta.url), samples.length, i => checkSample(...samples[i].slice(1))); // a thread stops here, and what a sample needs is above
report('the list of parts', [], checkParts({ partsToDraw, printedSize, viewsOf, viewFor, fitOnBed, wordsForFit, soundBed, partsOf, colours }));
report('stamping levels onto a part', [], checkStamps(engine.solid));
// What the engine is given for a lid.
const drawnLid = b => { let given; makeBoxParts((rects, more) => { given = more; return engine.solid(rects); }, patterns).makeLid(b); return given; };
report('the lid', [], checkLids({ ...boxParts, withPicture, drawnLid, boxOf: changes => ({ ...PLAIN, ...changes }), RAISED, INSET, styles: Object.keys(patterns.list) }));
// An engine that cannot cut any part properly stands in for the rare pattern it cannot.
const uncut = makeBoxParts((...shape) => ({ ...engine.solid(...shape), forced: 2 }), patterns);
report('a lid that was not cut properly is not offered', [], [[{}, 'a slightly different size for its text'], [{ lidPattern: { style: 'waves', size: 12, line: 1.6, depth: 0.6 } }, 'a slightly different size for its pattern'], [{ lidPicture: { step: 1 }, text: null, letters: null }, 'more smoothing for its picture, or a slightly different crop']].flatMap(([changes, way]) => {
  const box = withPicture({ ...PLAIN, ...RAISED, lid: 3, ...changes }), listed = make => describeParts({ box, meshes: make(box), plates: {}, colours, layer: 0.2, sizes: boxParts.sizes });
  const bad = listed(uncut.make), { open } = bad.find(p => p.key === 'lid').mesh, said = wordsForGaps(bad, box), wanted = `The sliding lid has gaps in it. Try ${way}.`;
  return [open !== 2 && `it has ${open} gaps, and not 2`, said !== wanted && `the page says “${said}”`, wordsForGaps(listed(boxParts.make), box) && 'a good lid is said to have gaps'].filter(Boolean);
}));
report('finger cutouts', [], checkCutouts({ ...boxParts, boxOf: changes => ({ ...PLAIN, ...changes }), grid }));
report('holes in the floor', [], checkHoles({ ...boxParts, boxOf: changes => ({ ...PLAIN, ...changes }), grid }));
report('removable dividers', [], checkDividers({ ...boxParts, boxOf: changes => ({ ...PLAIN, ...changes }), grid }));
report('lifting floors', [], checkLifts({ ...boxParts, boxOf: changes => ({ ...PLAIN, ...changes }), grid }));
report('the trays', [], checkTray({ ...boxParts, withPicture, boxOf: changes => boxFrom(trayed({ ...defaults, walls: every('plain'), tray: true, ...changes }, TRAY_START)) }));
report('how the inside is divided', [], checkLayout({ ...boxParts, ...sections, boxFrom, defaults }));
report('the three ways to measure a box', [], checkSizes({ ...boxParts, ...measuring, ...makeChecks(boxParts), boxFrom, limitsOf, SETTINGS, PRESETS, defaults }));
report('the boxes that start from an item', [], checkItems({ ...boxParts, ...makeChecks(boxParts), ...measuring, ITEMS, itemSettings, itemNote, boxFrom, designs: makeDesigns({ sides: boxParts.sides, styles, fonts: [] }), SETTINGS, OTHER, defaults }));
report('the rules for what can be made', [], checkRules({ ...makeChecks(boxParts), ...measuring, insideOf: boxParts.insideOf, limitsOf, RULES, boxFrom, SETTINGS, TRAY_START, PRESETS, defaults, sides: boxParts.sides, styles }));
report('the format of saved designs', [], checkDesigns({ makeDesigns, TRAY_START, DESIGN_VERSION, MOST_SIDE, SETTINGS, PRESETS, defaults, sides: boxParts.sides, styles }));
// Filaments chosen by hand stay with their colour of the picture, whatever the order of
// the filaments and if it has shifted a little, and a colour that is gone is reported.
// So does an order chosen by hand, but a background it does not know goes to the bottom.
function checkMatches() {
  const convert = (overrides, filaments = INKS, order = [], placeNew = true) => engine.convert({ ...picture(40, 30), imageKey: 'matches', options: { colours: 0, filaments, overrides, order, keepDrawn: true, placeNew, smoothing: 0.3, minimum: 0.8, speck: 0.6, width: 40, height: 30, thickness: 2, step: 1 } });
  const inkFor = (out, hex) => out.colours.find(c => c.hex === hex)?.filament, faults = [], [, blue, green] = INKS;
  for (const [what, hex, filaments] of [['the same list', blue.hex], ['a list in another order', blue.hex, [...INKS].reverse()], ['a shade that has shifted', '#2157a7']]) {
    const out = convert({ [hex]: green.id }, filaments);
    if (inkFor(out, blue.hex) !== green.id || out.unmatched.length) faults.push(`a filament chosen by hand is lost with ${what}`);
  }
  // Two for one colour, as when it was another shade before: the nearer one has it.
  const two = convert({ '#2157a7': INKS[0].id, [blue.hex]: green.id }), taken = two.colours.find(c => c.hex === blue.hex);
  if (taken.filament !== green.id || taken.chosen !== blue.hex || two.unmatched.join() !== '#2157a7') faults.push('of two filaments chosen for one colour, the wrong one is used or the other is not reported');
  for (const [hex, far] of [[blue.hex, false], ['#2157a7', false], ['#275db0', true]]) {
    const { colours, unmatched } = convert({ [hex]: green.id });
    if (unmatched.length || colours.find(c => c.chosen === hex)?.shifted !== far) faults.push(`a filament chosen for ${hex} is used for ${blue.hex}, and it is not said whether that looks the same`);
  }
  const levels = (order, filaments) => convert({}, filaments, order).levels.map(l => l.filament).join(), auto = levels([]).split(','), [ground, a, b, c] = auto;
  if (convert({}, INKS, [c, b, a], false).levels.at(-1).filament !== ground) faults.push('a filament that the order does not name is not on top, as the converter has it');
  const rest = INKS.filter(k => k.id !== ground), [next] = levels([], rest).split(','), others = rest.map(k => k.id).filter(id => id !== next);
  for (const [what, got, wanted] of [
    ['naming every filament', levels([c, ground, b, a]), [c, ground, b, a]], ['naming more than are used', levels([c, ground, 'x', b, a]), [c, ground, b, a]],
    ['that leaves one out', levels([ground, c, b]), [ground, a, c, b]], ['that leaves the background out', levels([c, b, a]), [ground, c, b, a]],
    ['whose background is not ticked', levels([ground, ...others, next], rest).split(',')[0], [next]],
  ]) {
    if (got !== wanted.join()) faults.push(`an order ${what} gives ${got} and not ${wanted}`);
  }
  const { unmatched, colours } = convert({ '#ff00ff': green.id });
  if (unmatched.join() !== '#ff00ff' || colours.some(c => c.filament !== INKS.find(k => k.hex === c.hex)?.id)) faults.push('a colour that is not in the picture changes its filaments, or is not reported');
  return faults;
}
report('filaments chosen by hand', [], checkMatches());
// Text on a faceplate has the two filaments chosen for it, in the order of its style,
// whatever they are and however little text there is. Not a full stop of it goes.
function checkWording() {
  const faults = [], [white, blue, , black] = INKS, twin = { id: 'twin', hex: '#f3f2ed' };
  const convert = (size, changes, [width, height] = [50, 20]) => engine.convert({ ...wording(width, height, size), imageKey: `words ${size} ${width}`, options: { ...textOptions(changes), filaments: [...INKS, twin], keepDrawn: true, placeNew: true, width, height, thickness: 2, step: 1 } });
  const all = [white, twin, blue]; // two of them alike
  for (const ink of all) for (const ground of all) for (const plateTextStyle of ['raised', 'inset']) {
    if (ink === ground) continue;
    const { levels, open, forced } = convert(1, { plateInk: ink.id, plateGround: ground.id, plateTextStyle }), wanted = [ground.id, ink.id];
    if (levels.map(l => l.filament).join() !== (plateTextStyle === 'raised' ? wanted : wanted.reverse()).join() || open || forced) faults.push(`${plateTextStyle} text in ${ink.id} on ${ground.id} has ${levels.map(l => l.filament)}, with ${open} open edges`);
  }
  const bare = convert(0, { plateInk: blue.id, plateGround: black.id }); if (bare.levels.map(l => l.filament).join() !== black.id) faults.push('a faceplate without text is not in its background colour');
  const chosen = { plateInk: blue.id, plateGround: white.id }, pieces = ({ map, W, H }) => { // how many there are of the text
    const seen = new Uint8Array(map.length); let n = 0;
    map.forEach((v, i) => { if (!v || seen[i]) return; n++; for (const todo = [i]; todo.length;) { const j = todo.pop(), x = j % W; if (seen[j] || !map[j]) continue; seen[j] = 1; if (x) todo.push(j - 1); if (x < W - 1) todo.push(j + 1); if (j >= W) todo.push(j - W); if (j < W * (H - 1)) todo.push(j + W); } });
    return n;
  };
  for (const [size, room] of [[0.25, [145, 85]], [0.25, [386, 386]], [1, [50, 20]]]) { const n = pieces(convert(size, chosen, room)); if (n < 4) faults.push(`text of size ${size} has ${n} pieces, and not all 4`); }
  return faults;
}
report('text on faceplates', [], checkWording());
// Recesses under the base are where the box says, as wide and as deep, whatever stands out
// from its walls, and change nothing else. The fit test has none.
function checkRecesses() {
  const faults = [], corners = ({ positions }, z) => { const found = new Map(); for (let i = 0; i < positions.length; i += 3) if (Math.abs(positions[i + 2] - z) < 1e-4) found.set(`${positions[i]},${positions[i + 1]}`, [positions[i], positions[i + 1]]); return [...found.values()]; };
  for (const [name, changes] of [['plain walls', {}], ['a lid and a different style on each wall', { lid: 3, ...MANY, raise: 30, walls: { front: 'plate', right: 'ribs', back: 'bricks', left: 'plate' } }], ['whatever else goes in a box', { ...MANY, divider: 3, cutouts: { at: ['front0', 'x1,0'], width: 15, depth: 20 }, holes: { at: ['s1,0', 's2,1'], width: 25 }, loose: { at: ['x0,0', 'x2,1'], every: 12 }, lifts: { at: ['s1,0'] }, trays: boxFrom(trayed({ ...defaults, tray: true, trayRest: 'ledge', stack: [{}, { trayDepth: 15 }] }, TRAY_START)).trays }]]) {
    const box = { ...PLAIN, ...changes, recess: RECESS }, { radius, depth, inset } = RECESS, made = boxParts.make(box), without = boxParts.make({ ...box, recess: null });
    const places = [[inset, inset], [box.width - inset, inset], [inset, box.depth - inset], [box.width - inset, box.depth - inset]], round = ([x, y], [cx, cy]) => Math.abs(Math.hypot(x - cx, y - cy) - radius) < 1e-4;
    if (JSON.stringify(boxParts.recessesOf(box)) !== JSON.stringify(places.map(p => [...p, radius])) || boxParts.recessesOf({ ...box, recess: null }).length) faults.push(`${name}: recessesOf gives ${JSON.stringify(boxParts.recessesOf(box))}`);
    const tops = corners(made.box, depth);
    for (const at of places) for (const [what, points] of [['mouth', corners(made.box, 0)], ['top', tops]]) { const n = points.filter(p => round(p, at)).length; if (n !== 64) faults.push(`${name}: the ${what} of the recess at ${at} has ${n} corners, and not 64`); }
    if (tops.length !== 256) faults.push(`${name}: there is something else as high as the recesses are deep`);
    const taken = without.box.volume - made.box.volume, right = 4 * roundArea(radius) * depth;
    if (Math.abs(taken / right - 1) > 1e-3) faults.push(`${name}: the recesses take ${taken} mm³ and not ${right} mm³`);
    for (const key in made) if (key !== 'box' && Buffer.compare(Buffer.from(made[key].positions.buffer), Buffer.from(without[key].positions.buffer))) faults.push(`${name}: the recesses change the ${key}`);
  }
  const { recess } = boxFrom({ ...defaults, recesses: true, recessWidth: 10, recessDepth: 1, recessInset: 8 });
  if (JSON.stringify(recess) !== JSON.stringify(RECESS) || boxFrom(defaults).recess !== null) faults.push(`the settings give ${JSON.stringify(recess)}`);
  return faults;
}
report('recesses under the base', [], checkRecesses());
// What came of a sample, which only says so in words and numbers. No part of it may have
// more than `most` triangles.
function checkSample(changes, most = Infinity) {
  const passed = [], faults = []; let parts = 0;
  try {
    const box = { ...PLAIN, ...changes }, simple = !box.lid && !box.loose && !(box.trays && box.cutouts) && Object.values(box.walls).every(style => style === 'plain'), list = partsOf(changes), meshes = Object.fromEntries(list.map(p => [p.key, p.mesh]));
    const loose = box.loose && boxParts.looseIn(box), unfit = loose ? wrongDividers(box, meshes, loose) : []; faults.push(...unfit, ...box.lifts ? wrongLifts(box, meshes, boxParts.insideOf) : [], ...box.trays ? wrongTray(box, meshes) : []);
    for (const { key, name: part, mesh } of list) {
      const wrong = [...wrongWith(mesh), ...simple && key === 'box' ? wrongLayout(box, mesh.volume) : [], ...box.holes && key === 'box' ? wrongHoles(box, mesh, boxParts.insideOf) : [], ...box.recess && key === 'box' ? wrongFloor(box, mesh) : [], ...mesh.positions.length / 9 > most ? [`${mesh.positions.length / 9} triangles, and not ${most} at most`] : []];
      if (wrong.length) faults.push(`${part}: ${wrong.join(', ')}`); else passed.push(part.toLowerCase());
      parts++;
    }
  } catch (e) { faults.push(`could not be made: ${e.stack}`); }
  return { passed, faults, parts };
}
let parts = 0;
for (const [i, [name]] of samples.entries()) {
  const result = await resultOf(i);
  report(name, result?.passed || [], result ? result.faults : ['was not checked, as its thread stopped']);
  parts += result?.parts || 0;
}
if (stopped.size) report('the threads', [], [...stopped].map(why => `one stopped: ${why}`));
console.log(failures ? `\n${failures} failed. Checked ${samples.length} boxes with ${parts} parts.` : `\nAll ${parts} parts of ${samples.length} boxes are closed solids.`);
process.exitCode = failures ? 1 : 0;
