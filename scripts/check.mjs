// The project's automatic check: every script parses, and every part of a range of sample
// boxes is a closed solid with a sensible volume. It also runs the checks of the list of
// parts, in check-parts.mjs, of stamping levels onto a part, in check-stamps.mjs, of the
// lid, in check-lids.mjs, of the finger
// cutouts, in check-cutouts.mjs, of the holes in the floor, in check-holes.mjs, of the
// dividers that can be taken out, in check-dividers.mjs, of the floors that lift out, in
// check-lifts.mjs, of the tray in its top, in check-tray.mjs, of how an inside is divided,
// in check-layout.mjs, of the three ways to measure a box, in check-sizes.mjs, of the
// rules that say whether a box can be made, in check-rules.mjs, of the boxes that start
// from an item, in check-items.mjs, of the format of saved designs, in check-designs.mjs, of
// how the engine matches colours and text, in check-engine.mjs, of the recesses, in
// check-recesses.mjs, and of the files of the picture gallery, in gallery.mjs. The sample boxes
// are in check-samples.mjs, and load-maker.mjs loads the maker's own functions. Run it with
// `node scripts/check.mjs` after any change. It needs Node and nothing else.
//
// The samples are spread over threads by check-threads.mjs, and each of those runs this
// file as far as the call of shareOut. `--threads=1` does everything in one.
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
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
import { checkItems } from './check-items.mjs';
import { shareOut } from './check-threads.mjs';
import { checkMatches, checkWording } from './check-engine.mjs';
import { checkRecesses, roundArea } from './check-recesses.mjs';
import {
  picture, wording, INKS, FIVE, every, PLAIN, RAISED, INSET, grid, styles, samples, textOptions,
} from './check-samples.mjs';
import {
  ROOT, engine, fill, patterns, makeBoxParts, boxParts, defaults, SETTINGS, OTHER, TRAY_START, PRESETS, ITEMS,
  itemSettings, itemNote, boxFrom, limitsOf, RULES, makeChecks, describeParts, partsToDraw, printedSize,
  viewsOf, viewFor, fitOnBed, wordsForFit, wordsForGaps, soundBed, makeDesigns, DESIGN_VERSION, MOST_SIDE,
  sections, measuring,
} from './load-maker.mjs';

let failures = 0;
const report = (name, passed, faults) => {
  console.log(`${faults.length ? 'FAIL' : 'pass'}  ${name}${passed.length ? ': ' + passed.join(', ') : ''}`);
  for (const fault of faults) console.log(`      ${fault}`);
  failures += faults.length;
};

// ---------- every script parses ----------
if (isMainThread) {
  const scripts = ['shared', 'maker', 'converter', 'gallery', 'scripts', 'images/gallery'].flatMap(folder => readdirSync(ROOT + folder, { recursive: true }).filter(f => /\.m?js$/.test(f)).map(f => `${folder}/${f}`));
  report(`syntax of ${scripts.length} scripts`, [], scripts.flatMap(file => {
    const { status, stderr } = spawnSync(process.execPath, ['--check', ROOT + file], { encoding: 'utf8' });
    return status ? [`${file} does not parse\n${stderr.trim()}`] : [];
  }));
  if (failures) process.exit(1);
  report('the pictures of the gallery', [], checkGallery());
}

// ---------- checking them ----------
// A box with the picture on its lid converted, as the page asks for it.
function withPicture(b) {
  if (!b.lidPicture) return b;
  const { width, height } = boxParts.pictureRoom(b), inks = FIVE.slice(0, b.colours);
  return { ...b, picture: engine.convert({ ...picture(width, height, inks), imageKey: `lid ${width} ${height} ${b.colours}`, options: { colours: 0, overrides: {}, order: [], smoothing: 0.3, minimum: 0.8, speck: 0.6, filaments: FIVE, keepDrawn: true, placeNew: true, width, height, thickness: b.lid, step: b.lidPicture.step, levelsOnly: true } }) };
}
// What is wrong with a part, if anything. A solid cannot be empty, inside out or
// bigger than the space it fits in.
function wrongWith({ positions, open, forced = 0, volume }) {
  const around = printedSize(positions).reduce((product, side) => product * side, 1);
  return [
    open !== 0 && `open edges: ${open}`, forced !== 0 && `forced fills: ${forced}`,
    !(volume > 0 && volume <= around * 1.0001) && `a volume of ${volume} mm³ in a space of ${around} mm³`,
  ].filter(Boolean);
}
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
report('stamping levels onto a part', [], checkStamps(engine.solid, fill));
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
report('filaments chosen by hand', [], checkMatches());
report('text on faceplates', [], checkWording());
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
