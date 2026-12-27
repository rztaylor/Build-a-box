// The check of the trays that lift out of the top of a box, run by check.mjs. It puts the
// mesh of each into the mesh of its box, one on the other, and measures: that nothing of
// the box is in its way up, with the gap all round, that it rests where it should and does
// not tip, even when it is pushed right over to a side and the one below it to the other,
// that the lid goes over them, that it has no hole and that both finger holds have room for
// a finger. `wrongTray` does this for one box, and check.mjs also uses it for each of its
// samples.
// Then: when the dividers are said to hold them, what the finger holds take of the sections,
// which trays are one part, and that nothing else about the box changes.
// It is given the maker's own functions and says what is wrong, if anything. What there
// should be is worked out here from the settings of the tray alone, so that a mistake there
// shows.
import { deepStrictEqual as same, ok } from 'node:assert';
import { looker } from './check-cutouts.mjs';

const EASE = 0.2, FINGER = 15, GRIP = 10, BELOW = 1, NEAR = 20, HAIR = 0.02, TINY = 2e-3;
const sizeOf = p => [0, 1, 2].map(k => { let low = Infinity, high = -Infinity; for (let i = k; i < p.length; i += 3) { low = Math.min(low, p[i]); high = Math.max(high, p[i]); } return [low, high]; });
const spread = (from, to, count) => Array.from({ length: count + 1 }, (_, i) => from + (to - from) * i / count);
// Whether something resting on these spots stays level with a load at (x, y): whichever way
// one looks from there, there is a spot at or past it.
const steady = (spots, x, y) => Array.from({ length: 72 }, (_, i) => i * Math.PI / 36).every(turn => spots.some(([a, c]) => (a - x) * Math.cos(turn) + (c - y) * Math.sin(turn) > -1e-6));

// Settings with trays, from what every tray has for itself among those of the box, and from
// `stack`, a list of what is different for each, the top one first.
export function trayed({ stack = [{}], ...set }, start) {
  const own = Object.fromEntries(Object.keys(start).filter(name => name in set).map(name => [name, set[name]]));
  return { ...Object.fromEntries(Object.entries(set).filter(([name]) => !(name in start))), trays: stack.map(t => ({ ...start, ...own, ...t })) };
}
// The trays among the meshes of a box, the top one first, each with its mesh and its place.
const stackIn = meshes => Object.entries(meshes).filter(([key]) => key.startsWith('tray-')).flatMap(([, mesh]) => mesh.places.map(({ at, number }) => ({ mesh, at, number }))).sort((a, b) => a.number - b.number);

// What is wrong with the trays of a box, given its meshes.
export function wrongTray(b, meshes) {
  const { list, on } = b.trays, all = stackIn(meshes), faults = new Map(), clear = b.gap + EASE, box = looker(meshes.box, 2), within = (px, py) => box(px, py) ?? 0;
  const standing = part => { const [, [low, high]] = sizeOf(part.positions); return high - low; }; // a divider is printed lying down
  const fault = (n, what) => { const text = `tray ${n} ${what}`, kind = text.replace(/[\d.-]+/g, ''); if (!faults.has(kind)) faults.set(kind, text); }; // each kind once
  if (all.length !== list.length || all.some((t, i) => t.number !== i + 1)) return ['a tray is missing'];
  // How high each should be: on the floor or on dividers of a given height, or else from the top down.
  const highs = list.map(t => t.depth + b.trays.floor), stack = highs.reduce((sum, v) => sum + v, 0), one = b.layout.columns.length * b.layout.rows.length === 1 || b.layout.merged.some(([c, r, w, d]) => c + r === 0 && w >= b.layout.columns.length && d >= b.layout.rows.length);
  const highest = b.height - b.lid - BELOW, base = on === 'ledge' ? highest - stack : one ? b.floor + (b.raise && (b.layout.rows.length === 1) ? b.raise : 0) : b.dividerHeight === null ? highest - stack : b.floor + b.dividerHeight;
  if (base + stack > highest + TINY) fault(1, `is ${base + stack} mm up, and only ${highest} is free`);
  let above = base + stack;
  for (const [i, { mesh, at: [x, y, z] }] of all.entries()) {
    const n = i + 1, p = mesh.positions, size = sizeOf(p), [length, width, high] = size.map(([low, high]) => high - low), top = looker(mesh, 2), under = all[n]; above -= highs[i];
    if (size.some(([low]) => Math.abs(low) > TINY)) fault(n, 'does not begin at zero');
    for (let t = 0; t < p.length; t += 9) { const area = (p[t + 3] - p[t]) * (p[t + 7] - p[t + 1]) - (p[t + 6] - p[t]) * (p[t + 4] - p[t + 1]); if (area < -1e-6 && Math.max(p[t + 2], p[t + 5], p[t + 8]) > TINY) fault(n, 'has something that faces down above the bed'); }
    for (const [at, wanted] of [[x, b.wall + clear], [y, b.wall + clear], [x + length, b.width - b.wall - clear], [y + width, b.depth - b.wall - clear], [z, above], [high, highs[i]]]) if (!(Math.abs(at - wanted) < TINY)) fault(n, `is at ${at} mm, and not at ${wanted}`);
    // Nothing between the walls is higher than its underside, so it comes straight up wherever
    // in its gap it is. The rim that holds a lid leans in over the walls only.
    for (const px of spread(b.wall + HAIR, b.width - b.wall - HAIR, 90)) for (const py of spread(b.wall + HAIR, b.depth - b.wall - HAIR, 70)) if (within(px, py) > z + TINY) fault(n, `has the box in its way at ${px}, ${py}, up to ${within(px, py)} mm`);
    // Where it stands, on the box or on the tray below it, in the middle of its gap and pushed
    // over into each corner, with the tray below pushed the other way. That is looked for on
    // a grid, and just inside every corner there is at that height.
    const [holder, ox, oy, oz] = under ? [under.mesh, ...under.at] : [meshes.box, 0, 0, 0], below = under ? looker(holder, 2) : box, far = under ? 2 * clear : clear;
    const corners = [0, 1].map(k => { const all = new Set(), { positions } = holder; for (let i = 0; i < positions.length; i += 3) if (Math.abs(positions[i + 2] + oz - z) < TINY) all.add(Math.round((positions[i + k] + [ox, oy][k]) * 100) / 100); return [...all].flatMap(v => [v - 0.02, v + 0.02]); });
    const lines = (from, to, more) => { const near = [0.05, 0.3, 0.8, 1.3, 1.8, 2.3, 2.8, 4]; return [...near.map(v => from + v), ...spread(from + 5, to - 5, 60), ...near.map(v => to - v), ...more.filter(v => v > from && v < to)]; };
    const spots = lines(b.wall, b.width - b.wall, corners[0]).flatMap(px => lines(b.wall, b.depth - b.wall, corners[1]).filter(py => Math.abs((below(px - ox, py - oy) ?? 0) + oz - z) < TINY).map(py => [px, py]));
    for (const [dx, dy] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(way => way.map(v => v * far))) {
      const [x0, y0, x1, y1] = [x + dx, y + dy, x + length + dx, y + width + dy], held = spots.filter(([px, py]) => px > x0 && px < x1 && py > y0 && py < y1), [near, deep] = [length, width].map(v => Math.min(NEAR, v / 4));
      for (const px of [x0 + near, x1 - near]) for (const py of [y0 + deep, y1 - deep]) if (!steady(held, px, py)) fault(n, `tips with a load at ${px}, ${py}, if it is moved by ${dx}, ${dy}`);
      // On another tray, its wall is on a wall at all four sides, beside a finger hold up to 25 mm wide, and not
      // only at the corners.
      if (under) for (const [k, edge, from, to] of [[0, x0, y0, y1], [0, x1, y0, y1], [1, y0, x0, x1], [1, y1, x0, x1]]) if (to - from > 25 + 4 * (b.trays.wall + far) && !held.some(spot => Math.abs(spot[k] - edge) < b.trays.wall + TINY && spot[1 - k] > from + b.trays.wall + far && spot[1 - k] < to - b.trays.wall - far)) fault(n, `has nothing under one of its edges if it is moved by ${dx}, ${dy}`);
    }
    // What else is in the box ends below the lowest one. A divider that can be taken out
    // stays clear of it, so that it cannot lift it off the fixed ones.
    if (!under) for (const [key, part] of Object.entries(meshes)) if (/^(divider|lift)-/.test(key)) for (const { at: [, , low] } of part.places) {
      const [, , [, tall]] = key.startsWith('divider') ? [0, 0, [0, standing(part)]] : sizeOf(part.positions); if (low + tall > z - (key.startsWith('divider') ? 0.4 : BELOW) + TINY) fault(n, `is ${z - low - tall} mm above ${key}`);
    }
    // It has a floor everywhere, and two holds that are open to the wall of the box.
    const thick = Math.max(1.6, Math.max(b.width, b.depth) / 100 - b.wall / 50); // a hundredth of the longer side inside the box
    for (const u of spread(HAIR, length - HAIR, 60)) for (const v of spread(HAIR, width - HAIR, 50)) if (!(top(u, v) > thick - TINY)) fault(n, `is only ${top(u, v)} mm thick at ${u}, ${v}`);
    const along = length > width - TINY, [long, across] = along ? [length, width] : [width, length], at = (u, v) => along ? top(u, v) : top(v, u), floor = at(HAIR, across / 2);
    if (!(high - floor >= GRIP - TINY)) fault(n, `is only ${high - floor} mm deep where it is held`);
    for (const end of [0, 1]) for (const v of spread(across / 2 - FINGER / 2 + HAIR, across / 2 + FINGER / 2 - HAIR, 6)) {
      const from = u => at(end ? long - u : u, v); let far = HAIR; while (far < 40 && from(far) < floor + TINY) far += 0.05;
      if (far + clear < FINGER - 0.1) fault(n, `has ${far + clear} mm for a finger at one end`);
      for (const more of [HAIR, 0.8, 1.5]) if (!(from(far + more) > high - TINY)) fault(n, 'has nothing to press on in a finger hold');
    }
  }
  return [...faults.values()];
}

export function checkTray({ make, traysIn, trayHeld, insideOf, boxOf, withPicture }) {
  const bytes = parts => parts.map(p => Buffer.from(p.positions.buffer).toString('base64')), LEDGE = { trayRest: 'ledge' }, OPEN = { dividers: false }, cut = (at, cutoutWidth, cutoutDepth) => ({ cutouts: at.split(' '), cutoutWidth, cutoutDepth });
  const place = (all, change) => ({ ...all, 'tray-0': { ...all['tray-0'], places: change(all['tray-0'].places) } }), move = (all, by, n = 1) => place(all, places => places.map(p => p.number === n ? { ...p, at: p.at.map((v, i) => v + by[i]) } : p));

  const tests = {
    // As it is done by hand: both meshes, one lifted out of the other step by step.
    'lifted to the top, it touches nothing on the way, wherever in its gap it is': () => {
      for (const changes of [{}, OPEN, { ...LEDGE, trayColumns: 3 }, { lid: true, looseDividers: ['x0,0'], divider: 3 }, cut('left0 front1', 30, 40)]) {
        const b = boxOf(changes), all = make(b), { positions, places: [{ at: [x, y, z] }] } = all['tray-0'], [, length] = sizeOf(positions)[0], [, width] = sizeOf(positions)[1], box = looker(all.box, 2), clear = (b.gap + EASE) * 0.95;
        const points = [...spread(HAIR, length - HAIR, 40).flatMap(u => [HAIR, width / 2, width - HAIR].map(v => [u, v])), ...spread(HAIR, width - HAIR, 40).flatMap(v => [HAIR, length - HAIR].map(u => [u, v]))];
        for (let up = 0; z + up < b.height + 5; up += 1.3) for (const [u, v] of points) for (const [du, dv] of [[0, 0], [clear, clear], [-clear, clear], [clear, -clear], [-clear, -clear]]) ok((box(x + u + du, y + v + dv) ?? 0) <= z + up + TINY, `at ${u}, ${v}, ${up} mm up`);
      }
    },
    'the lid goes over it, with room to spare': () => {
      for (const changes of [{}, { trayDepth: 60 }, { gap: 1 }, { stack: [{}, { trayDepth: 12 }, {}] }, { lidPull: 'scoop', lidThickness: 6 }, { lidDecor: 'pattern', lidPatternDepth: 2 }, { lidDecor: 'picture', step: 3 }]) { // these two are on top of the lid
        const b = withPicture(boxOf({ lid: true, ...changes })), all = make(b), [{ mesh, at }] = stackIn(all), [, high] = sizeOf(mesh.positions)[2], [low] = sizeOf(all.lid.positions)[2];
        ok(Math.abs(all.lid.at[2] + low - (at[2] + high) - BELOW) < TINY, `${all.lid.at[2] + low} over ${at[2] + high}`);
      }
    },
    'one that does not fit, or would tip, is noticed': () => {
      const b = boxOf(LEDGE), all = make(b), wrong = (b, all) => wrongTray(b, all).length > 0; ok(!wrong(b, all));
      for (const by of [[0.1, 0, 0], [0, -0.1, 0], [0, 0, 0.1], [0, 0, -0.1]]) ok(wrong(b, move(all, by)), `${by}`);
      ok(wrong({ ...b, gap: 0.4 }, all)); ok(wrong({ ...b, lid: 3 }, all)); ok(wrong(b, place(all, () => []))); ok(wrong(b, { ...all, box: make({ ...b, trays: null }).box })); // nothing under it, or too much
      const two = boxOf({ columns: 2, rows: 1 }); ok(wrongTray(two, make(two)).some(fault => /tips/.test(fault)));
      ok(wrong(b, { ...all, 'tray-0': { ...make(boxOf({ ...LEDGE, trayDepth: 15 }))['tray-0'], places: all['tray-0'].places } }));
      const three = boxOf({ stack: [{}, {}, {}] }), stack = make(three); same(wrongTray(three, stack), []); for (const n of [1, 2, 3]) for (const by of [[0.1, 0, 0], [0, 0, 0.1], [0, 0, -0.1]]) ok(wrong(three, move(stack, by, n)), `tray ${n} by ${by}`);
      const open = boxOf({ trayColumns: 1, stack: [{}, {}] }), thin = make({ ...open, trays: { ...open.trays, wall: 0.8 } }); same(wrongTray(open, make(open)), []); ok(wrongTray(open, thin).some(fault => /nothing under one of its edges/.test(fault)), 'walls too thin to carry the next'); // which two that are pushed apart could slip off
    },
    // The same is measured in the meshes: what trayHeld says, and whether it tips there.
    'the dividers hold it if they reach far enough to every corner, and only then': () => {
      const held = changes => { const b = boxOf(changes), says = trayHeld(b), tips = wrongTray(b, make(b)).some(fault => /tips/.test(fault)); ok(says === !tips, `${JSON.stringify(changes)}: it says ${says}, and it ${tips ? 'tips' : 'does not'}`); return says; };
      same([held({}), held({ columns: 4, rows: 3 }), held({ columns: 3, rows: 2, depth: 120 })], [true, true, false]);
      same([held({ columns: 2, rows: 1 }), held({ columns: 1, rows: 2 }), held({ columns: 2, rows: 2 })], [false, false, false]);
      same([held({ columns: 8, rows: 1 }), held({ columns: 3, rows: 1 })], [true, false]); // the outermost must be near enough to the walls
      same([held({ mergedSections: [[0, 0, 1, 2]] }), held({ mergedSections: [[1, 0, 2, 2]] })], [false, true]);
      const five = { columns: 8, rows: 1 }; same([held({ ...five, divider: 3, looseDividers: ['x3,0'] }), held({ ...five, divider: 3, looseDividers: ['x0,0'] })], [true, false]);
      same(held({ ...five, fullDividers: false, dividerHeight: 30 }), true); same([held({ stack: [{}, {}, {}] }), held({ columns: 2, stack: [{}, {}, {}] })], [true, false]); same([held({ ...five, ...cut('x0,0', 20, 40) }), held({ ...five, ...cut('x0,0', 60, 60) })], [true, true]); // what is left at both ends of a cutout is enough
    },
    'a ledge holds them whatever the sections are, and with cutouts as wide and deep as they may be': () => {
      for (const changes of [{ dividers: false }, { columns: 2, rows: 2, looseDividers: ['x0,0', 'x0,1'], divider: 3 }, { rows: 1, ...cut('left0 right0', 66, 93) }, { rows: 1, gap: 1, ...cut('left0 right0', 66, 93) }, { rows: 2, ...cut('left0 left1 right0 right1', 29, 93) }, { rows: 1, ...cut('left0 right0', 10, 93) }, ...['ribs', 'dots'].flatMap(style => [[12, 25], [40, 50], [25, 22.8], [66, 30]].map(size => ({ rows: 1, walls: { front: style, right: style, back: style, left: style }, ...cut('left0 right0', ...size) })))]) {
        const b = boxOf({ ...LEDGE, ...changes }), all = make(b); same(wrongTray(b, all), [], JSON.stringify(changes)); same([all.box.open, all.box.forced || 0], [0, 0]);
      }
    },
    'the sections lie between the ledges, and only those': () => {
      const [on, off] = [boxOf(LEDGE), boxOf()].map(b => insideOf(b).sections), b = boxOf(LEDGE); same([on[0].x0, on.at(-1).x1, on[0].y0], [b.wall + 3, b.width - b.wall - 3, b.wall]); same([off[0].x0, off.at(-1).x1], [b.wall, b.width - b.wall]);
      const look = looker(make(b).box, 2), rest = b.height - 1 - 20 - 1.6; for (const x of [b.wall + HAIR, b.wall + 3 - HAIR, b.width - b.wall - HAIR]) for (const y of [b.wall + HAIR, b.depth / 2, b.depth - b.wall - HAIR]) ok(Math.abs(look(x, y) - rest) < TINY);
    },
    'a ledge goes down with a cutout in the wall behind it, so that nothing is left standing in its way': () => {
      for (const rows of [1, 2]) { const b = boxOf({ ...LEDGE, rows, ...cut(rows > 1 ? 'left0 left1 right0' : 'left0 right0', 24, 50) }), look = looker(make(b).box, 2), foot = b.height - 50; for (const y of rows > 1 ? [b.wall + 17.5, b.depth - b.wall - 17.5] : [b.depth / 2]) for (const v of [y - 2, y, y + 2]) for (const x of [b.wall / 2, b.wall + HAIR, b.wall + 3 - HAIR]) ok(look(x, v) < foot + 0.3, `${look(x, v)} mm at ${x}, ${v}`); }
    },
    'a removable divider and the tabs of a lifting floor end below the lowest tray': () => {
      const b = boxOf({ columns: 4, rows: 3, depth: 130, height: 110, divider: 3, wall: 5, liftingFloors: ['s1,0'], cutouts: ['x0,0'], looseDividers: ['x1,0', 'x1,1'], stack: [{}, {}] }), all = make(b), keys = Object.keys(all).filter(key => /^(divider|lift)-/.test(key)); ok(keys.length > 1); same(wrongTray(b, all), []);
      for (const key of keys) ok(wrongTray(b, { ...all, [key]: { ...all[key], places: all[key].places.map(p => ({ ...p, at: p.at.map((v, i) => i === 2 ? v + 0.1 : v) })) } }).some(fault => fault.includes('above')), key);
    },
    'a corner beside a finger hold that is too narrow to use is filled in': () => { // or it would be a slit that nothing can be got out of
      const seen = new Set();
      for (let depth = 30; depth <= 60; depth += 2.5) {
        const b = boxOf({ ...OPEN, trayColumns: 1, depth }), [{ mesh }] = stackIn(make(b)), look = looker(mesh, 2), wall = b.trays.wall; let low = 0, y = wall + HAIR;
        while (look(wall + 1, y) < b.trays.floor + TINY && low < 40) { low += 0.1; y += 0.1; } // from the front corner as far as the wall of the hold
        ok(low < 0.05 || low > 5 - 0.2, `${low} mm in a box ${depth} mm deep`); seen.add(low > 0);
      }
      same(seen.size, 2);
    },
    'a finger hold beside a cutout of the box makes one bigger opening, and still has a floor': () => {
      const b = boxOf({ ...LEDGE, rows: 1, ...cut('left0 right0', 30, 40) }), all = make(b), box = looker(all.box, 2), [{ mesh, at: [x, y, z] }] = stackIn(all), top = looker(mesh, 2), middle = b.depth / 2;
      ok(box(b.wall / 2, middle) < z); ok(Math.abs(top(HAIR, middle - y) - 1.6) < TINY); same(wrongTray(b, all), []); ok(x > 0);
    },
    'the finger holds are at the sides furthest apart, and a section that is too small past one is named': () => {
      const t = changes => traysIn(boxOf(changes))[0], ids = changes => t(changes).cramped.map(c => c.section.id); same([t({}).along, t({ width: 80, depth: 160 }).along, t({ width: 100, depth: 100 }).along], ['x', 'y', 'x']);
      same([ids({ trayColumns: 1 }), ids({ trayColumns: 5 }), ids({ trayColumns: 8 }), ids({ trayColumns: 8, trayRows: 2 })], [[], [], ['s0,0', 's7,0'], []]); // with two rows there is room in front of the holds and behind them
      const [{ missing }] = t({ trayColumns: 8 }).cramped, wide = t({ trayColumns: 8, trayColumnWidths: [null] }).inside.sections[0]; ok(missing > 0 && Math.abs(wide.x1 - wide.x0 + missing - 26.5) < 0.1);
    },
    // What was asked for: a box for 48 kinds of charms.
    'four trays of twelve sections go in one box, on the floor and on dividers, and are one part': () => {
      for (const lid of [false, true]) for (const more of [OPEN, {}, LEDGE, { fullDividers: false, dividerHeight: 5 }]) {
        const b = boxOf({ ...more, lid, trayColumns: 4, trayRows: 3, stack: [{}, {}, {}, {}] }), all = make(b), trays = Object.keys(all).filter(key => key.startsWith('tray-')); same(wrongTray(b, all), [], JSON.stringify(more)); same([trays, all['tray-0'].places.map(p => p.number)], [['tray-0'], [1, 2, 3, 4]]);
        same(traysIn(b).map(t => [t.inside.sections.length, t.cramped.length]), Array(4).fill([12, 0])); ok(Object.values(all).every(p => !p.open && !p.forced));
        const [first] = stackIn(all).slice(-1); if (more === OPEN) ok(Math.abs(first.at[2] - b.floor) < TINY); else ok(first.at[2] - b.floor > 5 - TINY);
      }
    },
    'trays stand on the floor of a box that is all one section, however it is that, and add nothing to its height': () => {
      for (const more of [OPEN, { columns: 1, rows: 1 }, { columns: 3, rows: 2, mergedSections: [[0, 0, 3, 2]] }]) { const b = boxOf({ ...more, stack: [{}, {}] }); same(b.trays.on, 'floor', JSON.stringify(more)); same(wrongTray(b, make(b)), []); } same(boxOf({ columns: 3, rows: 2, mergedSections: [[0, 0, 2, 2]] }).trays.on, 'dividers');
      const section = more => boxOf({ sizeBy: 'section', columnWidths: [132], rowDepths: [82], height: 90, columns: 1, rows: 1, stack: [{}, {}, {}, {}], ...more }), high = b => [b.width, b.depth, b.height].map(v => Math.round(v * 100) / 100); same(high(section({})), [140, 90, 94]); same(high(section(LEDGE)), [146, 90, 181.4]);
    },
    'only trays that are alike are one part, and each lies where the list has it': () => {
      const parts = stack => Object.entries(make(boxOf({ ...OPEN, height: 140, stack }))).filter(([key]) => key.startsWith('tray-')).map(([key, { places }]) => [key, ...places.map(p => p.number)]);
      same(parts([{}, { trayDepth: 30 }, {}, { trayDepth: 30 }]), [['tray-0', 1, 3], ['tray-1', 2, 4]]); same(parts([{ trayColumns: 1 }, { trayColumns: 1, trayColumnWidths: [40] }, { trayColumns: 3 }, { trayColumnWidths: [40] }]), [['tray-0', 1, 2], ['tray-2', 3], ['tray-3', 4]]);
      const b = boxOf({ ...OPEN, height: 140, stack: [{ trayDepth: 10 }, { trayDepth: 40 }] }), all = make(b); same(stackIn(all).map(t => t.at[2]), [b.floor + 41.6, b.floor]); same(wrongTray(b, all), []);
    },
    // A push of 2 N at the top, on a strip as wide as the wall is high to each side of it, bends
    // plastic of 2300 N/mm² by 4 * 2 * height³ / (2300 * 2 * height * thickness³) mm.
    'walls and dividers are thicker in deep trays, so that they bend no more than a thirtieth of their height': () => {
      for (const depth of [10, 30, 31, 40, 50, 70, 71, 90, 100]) { const { wall, divider } = boxOf({ trayDepth: depth, height: 200 }).trays; for (const thick of [wall, divider]) ok(8 * depth ** 2 / (4600 * thick ** 3) < depth / 30, `${thick} mm at ${depth} mm`); }
      const thick = stack => { const { wall, divider } = boxOf({ stack }).trays; return [divider, wall]; }; same([[{ trayDepth: 30 }], [{ trayDepth: 30 }, { trayDepth: 60 }, {}], [{ trayDepth: 100 }]].map(thick), [[1.2, 1.6], [1.6, 1.6], [2, 2]]);
      same([1e9, NaN, -5].map(v => thick([{ trayDepth: v }])[0]), [2, 1.2, 1.2]); // while it is typed
    },
    'the walls are thick enough to carry the next tray at any gap, and no thicker than they need be': () => {
      for (const [gap, wall] of [[0.1, 1.6], [0.3, 1.6], [0.35, 1.8], [0.5, 2], [1, 3]]) { const b = boxOf({ gap, stack: [{}, {}, {}] }); same(b.trays.wall, wall); same(wrongTray(b, make(b)), []); }
    },
    'the fit test has a small one with the same gap, and both its finger holds': () => {
      for (const gap of [0.1, 0.3, 1]) {
        // The last two things in it are a box with walls of 2 mm and the tray that goes in it.
        const { positions } = make(boxOf({ gap, width: 400, depth: 380 })).fitTest, rows = []; // what lies apart along y, as [y0, y1, x0, x1]
        for (let i = 0; i < positions.length; i += 9) { const [ys, xs] = [1, 0].map(k => [0, 3, 6].map(n => positions[i + n + k])); rows.push([Math.min(...ys), Math.max(...ys), Math.min(...xs), Math.max(...xs)]); }
        const things = rows.sort((p, q) => p[0] - q[0]).reduce((all, [y0, y1, x0, x1]) => { const last = all.at(-1); if (!last || y0 > last[1] + 3) all.push([y0, y1, x0, x1]); else Object.assign(last, [last[0], Math.max(last[1], y1), Math.min(last[2], x0), Math.max(last[3], x1)]); return all; }, []);
        const [box, tray] = things.slice(-2); for (const [from, to] of [[0, 1], [2, 3]]) ok(Math.abs(box[to] - box[from] - 4 - 2 * (gap + EASE) - (tray[to] - tray[from])) < TINY, `with a gap of ${gap} mm: ${box} and ${tray}`);
      }
      for (const more of [{}, { gap: 0.1 }, { gap: 1 }, { lid: true }, LEDGE, OPEN, { stack: [{}, { trayDepth: 60 }] }]) { const b = boxOf(more), { fitTest } = make(b), without = make({ ...b, trays: null }).fitTest; same([fitTest.open, fitTest.forced || 0], [0, 0]); ok(fitTest.volume > (without?.volume || 0) + 3000); }
    },
    'without one, a box is what it was, whatever is set for it': () => {
      for (const changes of [{}, { lid: true, liftingFloors: ['s0,0'], cutouts: ['front0'] }]) { const [a, b] = [{}, { trayDepth: 40, trayColumns: 5, trayRest: 'ledge', trayColumnWidths: [30], trayMergedSections: [[0, 0, 2, 1]] }].map(more => bytes(Object.values(make(boxOf({ ...changes, ...more, tray: false }))))); same(a, b); }
    },
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
