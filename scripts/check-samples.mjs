// The sample boxes that check.mjs makes every part of, with the pictures and the text that go on
// them. Each is what it changes from a plain box. Add one here for every new kind of part.
import {
  patterns, boxParts, defaults, TRAY_START, PRESETS, ITEMS, itemSettings, boxFrom, conversionOf, LETTER,
  BEHIND,
} from './load-maker.mjs';
import { countsOf } from './check-items.mjs';
import { trayed } from './check-tray.mjs';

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
export function picture(width, height, inks = INKS) {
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
export function wording(width, height, size) {
  const perMm = Math.min(10, 1800 / Math.max(width, height)), W = Math.round(width * perMm), H = Math.round(height * perMm), img = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [u, v] = [(x - W / 2) / perMm / size + WORDS[0] / 2, (H / 2 - y) / perMm / size + WORDS[1] / 2], hex = size && drawn(u, v) ? LETTER : BEHIND;
    img.set([...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), 255], (y * W + x) * 4);
  }
  return { img, W, H };
}
// How the page has a faceplate converted that is made from text.
export const textOptions = ({ size, ...changes }) => conversionOf(defaults, { ...defaults, plateFrom: 'text', plateInk: 'f3', plateGround: 'f2', ...changes });
export const INKS = ['#f3f2ec', '#1f55a5', '#2f8049', '#1c1c1f'].map((hex, i) => ({ id: 'f' + i, hex })), FIVE = [...INKS, { id: 'f4', hex: '#754a2b' }];

// ---------- the sample boxes ----------
// Each sample is what it changes from a plain box with one open space, within the
// limits the page allows. The ready-made boxes are worked out as the page does it.
export const every = style => ({ front: style, right: style, back: style, left: style });
export const PLAIN = {
  width: 160, depth: 80, height: 100, wall: 4, floor: 4, walls: every('plain'), lid: 0, pull: 'ridge', text: null, letters: null, lidPattern: null, lidPicture: null, colours: 4,
  layout: { columns: [null], rows: [null], merged: [] }, divider: 2, raise: 0, dividerHeight: null, cutouts: null, holes: null, loose: null, lifts: null, trays: null,
  pattern: { size: 12, line: 1.6, depth: 1.2, swap: false }, ribWidth: 3, ribDepth: 1.2, ribPitch: 6,
  frame: 7, lip: 2, gap: 0.3, ease: 0.2, plate: 2, step: 1, recess: null,
};
export const RECESS = { radius: 5.15, depth: 1.1, inset: 8 };
export const RAISED = { text: { depth: 0.6 }, letters }, INSET = { text: { depth: -0.6 }, letters };
export const SIDED = { front: 'plate', right: 'ribs', back: 'ribs', left: 'ribs' }, grid = (columns, rows, merged = []) => ({ layout: { columns: Array(columns).fill(null), rows: Array(rows).fill(null), merged } }), MANY = grid(4, 2);
export const styles = ['plain', 'ribs', 'plate', ...Object.keys(patterns.list)];
export const samples = [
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
  ['big waves on a large lid, inset text', { lid: 3, width: 317, depth: 200, height: 12, lidPattern: { style: 'waves', size: 15.5, line: 5.2, depth: 0.6 }, ...INSET }], // cutting it leaves needles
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
