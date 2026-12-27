// The check of the dividers that can be taken out, run by check.mjs. It puts the mesh of
// each plate into the mesh of its box and measures: that it goes in from above with the gap
// on both faces and at both ends, stands on the floor and is held by its slots, that enough
// wall is left behind them, and that it is what the fixed divider would have been there.
// `wrongDividers` does this for one box, and check.mjs also uses it for each of its samples.
// Then: which stretches make one plate, which cannot be removable, where extra slots go,
// and that nothing else about the box changes.
// It is given the maker's own functions and says what is wrong, if anything.
import { deepStrictEqual as same, ok, match } from 'node:assert';
import { looker } from './check-cutouts.mjs';

const HOLD = 0.5, BEHIND = 0.8, HAIR = 0.02, TINY = 1e-3;
const isPlate = key => key.startsWith('divider-');

// What is wrong with the removable dividers of a box, given its meshes and what looseIn
// says. Each kind of plate is put in all its places, and in every extra one it is said to fit.
export function wrongDividers(b, meshes, { places, hold }) {
  const faults = [], { box } = meshes, rim = b.height - b.lid;
  const below = []; for (let t = 0; t < box.positions.length; t += 9) { const three = [...box.positions.subarray(t, t + 9)], high = [three[2], three[5], three[8]]; if (!b.lid || Math.min(...high) < rim - TINY || Math.max(...high) < rim + TINY) below.push(...three); }
  const [all, look] = [looker(box, 2), looker({ positions: below }, 2)], under = (x, y) => look(x, y) || all(x, y); // with the rim that holds the lid, and what it leans over
  for (const [key, mesh] of Object.entries(meshes).filter(([key]) => isPlate(key))) {
    const p = mesh.positions, size = [0, 1, 2].map(k => { let low = Infinity, high = -Infinity; for (let i = k; i < p.length; i += 3) { low = Math.min(low, p[i]); high = Math.max(high, p[i]); } return [low, high]; }), [length, , thick] = size.map(([low, high]) => high - low);
    const uneven = [], from = looker(mesh, 1, Math.min), to = looker(mesh, 1); // how low and how high it is, as it stands, along its length
    if (Math.abs(thick - b.divider) > TINY || size.some(([low]) => Math.abs(low) > TINY)) uneven.push(`is ${thick} mm thick`);
    const copies = [...mesh.places, ...places.filter(s => s.along === mesh.places[0].along && Math.abs(s.stops - s.starts - length + 2 * (hold + b.gap)) < TINY && Math.abs(s.pieces[0].floor - mesh.places[0].at[2]) < TINY).map(s => ({ along: s.along, turned: false, extra: true, at: s.along === 'x' ? [s.starts - hold - b.gap, s.at, s.pieces[0].floor] : [s.at, s.starts - hold - b.gap, s.pieces[0].floor] }))];
    for (const { at: [x, y, z], along, turned, extra } of copies) {
      const fault = what => faults.push(`${key} at ${[x, y, z].map(v => Math.round(v * 100) / 100)}${extra ? ', an extra place,' : ''} ${what}`), wrong = new Set(uneven);
      const seen = (look, u, v) => (along === 'x' ? look(x + u, y + v) : look(x + v, y + u)) ?? 0, // nothing over a hole in the floor
        own = u => { const at = Math.min(length - HAIR, Math.max(HAIR, u)); return [from, to].map(f => z + f(turned ? length - at : at, thick / 2)); };
      const steps = 97, faces = [-b.gap + HAIR, HAIR, thick / 2, thick - HAIR, thick + b.gap - HAIR]; let stands = 0;
      // At a step in its lower edge the gap is there too: beside every corner it has.
      const corners = [...new Set(Array.from({ length: p.length / 3 }, (_, i) => Math.round(p[3 * i] * 1e4) / 1e4))].flatMap(u => turned ? length - u : u).flatMap(u => [u - HAIR, u + HAIR]).filter(u => u > 3 && u < length - 3); // its ends are looked at below
      for (const u of corners) for (const far of [HAIR - b.gap, b.gap - HAIR]) { const [low] = own(u); if (!(seen(all, u + far, thick / 2) <= low + TINY)) wrong.add('has less than the gap beside a step in the floor'); }
      for (let i = 0; i <= steps; i++) {
        const u = HAIR + (length - 2 * HAIR) * i / steps, [low] = own(u);
        for (const v of faces) { const h = seen(all, u, v); if (!(h <= low + TINY)) wrong.add(`is not clear of the box, which is ${h} mm high and the plate starts at ${low}, ${u} mm along`); }
        if (Math.abs(seen(all, u, thick / 2) - low) < TINY) stands++; else if (u < 1 || u > length - 1) wrong.add('does not stand on the floor at its ends');
      }
      if (stands < 0.9 * steps && !extra) wrong.add(`stands on the floor along only ${stands} of ${steps} steps`); // an extra place may be over a hole
      for (const [end, way] of [[0, -1], [length, 1]]) {
        const [low, high] = own(end), lid = b.lid && [x, y][along === 'x' ? 0 : 1] + end; // where its end is, if a rim may lean over it
        for (const v of [HAIR, thick / 2, thick - HAIR]) {
          for (const far of [0.3, 0.6, 0.9, 1].map(part => part * (b.gap - HAIR))) if (!(seen(look, end + way * far, v) <= low + TINY)) wrong.add(`has less than the gap at an end`);
          if (lid && !(seen(all, end + way * (b.gap / 2 - HAIR), v) <= low + TINY)) wrong.add('does not get past the rim that holds the lid');
          for (const far of [b.gap + HAIR, b.gap + BEHIND / 2, b.gap + BEHIND - HAIR]) if (!(seen(under, end + way * far, v) >= high - TINY)) wrong.add(`has less than ${BEHIND} mm of wall behind an end`);
        }
        let held = 0; for (let u = 0.01; u < 4; u += 0.01) { const sides = [-b.gap - HAIR, thick + b.gap + HAIR].map(v => seen(look, end - way * u, v)); if (sides.every(h => h >= high - TINY)) held = u; else break; }
        if (held - b.gap < hold - HAIR || hold < HOLD) wrong.add(`is held by only ${held - b.gap} mm if it is pushed over`);
        if (high > b.height - (b.lid ? b.lid + 0.3 : 0) + TINY) wrong.add(`is ${high} mm high`);
      }
      for (const what of wrong) fault(what);
    }
  }
  return faults;
}

export function checkDividers({ make, insideOf, looseIn, boxOf, grid }) {
  const every = style => ({ front: style, right: style, back: style, left: style });
  const L = (at, spacing = null) => ({ loose: { at: at.split(' '), every: spacing } }), cut = (at, width = 20, depth = 20) => ({ cutouts: { at: at.split(' '), width, depth } });
  const plates = b => Object.entries(make(b)).filter(([key]) => isPlate(key)), ids = list => list.map(e => e.id).sort().join(' ');
  const TEE = grid(3, 2, [[1, 0, 1, 2]]); // the middle column is one section, with a divider ending at it on both sides
  const BOXES = {
    'between outside walls': { ...grid(4, 1), ...L('x0,0 x2,0') }, 'between a wall and a divider': { ...grid(4, 2), ...L('x0,0 x2,1') },
    'on both sides of a divider': { ...grid(4, 2), divider: 3, ...L('x0,0 x0,1 x2,0') }, 'from left to right': { ...grid(2, 3), ...L('y0,0 y0,1') },
    'thick walls and dividers': { ...grid(4, 2), wall: 6, divider: 5, ...L('x0,0 x0,1') }, 'past the end of a fixed one': { ...TEE, ...L('x0,0 x0,1') },
    'past two, from a raised floor to a lower one': { ...TEE, raise: 30, ...L('x0,0 x0,1') }, 'on a raised floor': { ...grid(3, 2), raise: 30, dividerHeight: 60, ...L('y0,0 y2,0') },
    'with cutouts': { ...grid(4, 2), divider: 3, ...cut('x0,0 x1,1 y0,0 front0'), ...L('x0,0 x0,1 x1,1') }, 'with two cutouts, one of them turned round': { ...TEE, ...cut('x0,0 x1,1', 20, 9), ...L('x0,0 x0,1 x1,0 x1,1') },
    'extra slots': { ...grid(4, 2), divider: 3, ...L('x0,0 x2,1', 11) }, 'extra slots both ways, with cutouts': { ...grid(3, 2), ...cut('front0 y0,0 left1'), ...L('x0,0 y2,0', 9) }, 'extra slots on a raised floor': { ...grid(2, 3), raise: 20, ...L('y0,0', 7) },
  };

  const tests = {
    'every plate goes in from above, stands on the floor and is held': () => {
      for (const [name, changes] of Object.entries(BOXES)) for (const more of [{}, { gap: 0.1 }, { gap: 0.45, divider: 4 }, { lid: 3, wall: 5, divider: 3 }]) {
        const b = boxOf({ ...changes, ...more }), found = looseIn(b), all = make(b); ok(plates(b).length > 0 && (!changes.loose.every || found.places.length > 1), name);
        for (const [key, { open, forced }] of Object.entries(all)) same([open, forced || 0], [0, 0], `${name}: ${key}`);
        same(wrongDividers(b, all, found), [], name);
      }
    },
    'a plate that does not fit is noticed': () => {
      const b = boxOf({ ...grid(3, 1), ...L('x0,0') }), all = make(b), found = looseIn(b), move = by => ({ ...all, 'divider-x0,0': { ...all['divider-x0,0'], places: [{ ...all['divider-x0,0'].places[0], at: all['divider-x0,0'].places[0].at.map((v, i) => v + by[i]) }] } });
      same(wrongDividers(b, all, found), []); for (const by of [[0.1, 0, 0], [0, 0.1, 0], [0, 0, 0.1], [0, 0, -0.1]]) ok(wrongDividers(b, move(by), found).length > 0, `${by}`);
      // One whose lower edge has no gap at the step in the floor.
      const s = boxOf({ ...TEE, raise: 30, ...L('x0,0 x0,1') }), stepped = make(s), [key, plate] = Object.entries(stepped).find(([key]) => isPlate(key)), at = looseIn(s), edge = Math.max(...plate.positions.filter((v, i) => i % 3 === 0 && Math.abs(plate.positions[i + 1] - 30) < TINY && v < 60));
      same(wrongDividers(s, stepped, at), []); match(wrongDividers(s, { ...stepped, [key]: { ...plate, positions: plate.positions.map((v, i) => i % 3 === 0 && Math.abs(v - edge) < TINY ? v - s.gap : v) } }, at).join(), /beside a step/);
      ok(wrongDividers({ ...b, gap: 0.4 }, all, found).length > 0); ok(wrongDividers(b, { ...all, box: make({ ...b, loose: null }).box }, found).length > 0);
    },
    'a plate is what the fixed divider would have been there, cutouts and all': () => {
      for (const changes of Object.values(BOXES)) {
        const b = boxOf(changes), fixed = looker(make({ ...b, loose: null }).box, 2);
        for (const [key, mesh] of plates(b)) for (const { at: [x, y, z], along, turned } of mesh.places) {
          const top = looker(mesh, 1), length = mesh.positions.reduce((most, v, i) => i % 3 ? most : Math.max(most, v), 0);
          for (let u = 2.013; u < length - 2; u += 0.717) { const h = z + top(turned ? length - u : u, b.divider / 2), was = along === 'x' ? fixed(x + u, y + b.divider / 2) : fixed(x + b.divider / 2, y + u); ok(Math.abs(h - was) < 0.12, `${key} is ${h} mm high, ${u} mm along, and not ${was}`); }
        }
      }
    },
    'nothing else about the box changes': () => {
      for (const changes of Object.values(BOXES)) for (const more of [{}, { lid: 3, walls: every('ribs') }]) {
        const b = boxOf({ ...changes, ...more }), [now, was] = [b, { ...b, loose: null }].map(b => looker(make(b).box, 2)), { cuts } = looseIn(b);
        for (let x = 0.31; x < b.width; x += 1.13) for (let y = 0.27; y < b.depth; y += 0.97) if (!cuts.some(c => x > c[0] && x < c[2] && y > c[1] && y < c[3])) ok(Math.abs(now(x, y) - was(x, y)) < TINY, `at ${x}, ${y}`);
      }
      const whole = changes => Object.values(make(boxOf(changes))).map(p => Buffer.from(p.positions.buffer).toString('base64'));
      same(whole({ ...grid(3, 2), ...L('x7,0 y0,4 front0', 10) }), whole(grid(3, 2))); // none of these is a divider that is there
    },
    'stretches in one line are one plate, unless a fixed one runs across': () => {
      const runs = changes => looseIn(boxOf(changes)).plates.map(p => ids(p.run)); same(runs({ ...grid(3, 2), ...L('x0,0 x0,1') }), ['x0,0', 'x0,1']); same(runs({ ...TEE, ...L('x0,0 x0,1 x1,1 x1,0') }), ['x0,0 x0,1', 'x1,0 x1,1']);
      same(runs({ ...grid(3, 3, [[1, 0, 1, 3]]), ...L('x0,0 x0,1 x0,2') }), ['x0,0 x0,1 x0,2']); same(runs({ ...grid(3, 1), ...L('x1,0 x0,0') }), ['x0,0', 'x1,0']);
    },
    'equal plates are one part, also those that are the same turned round': () => {
      const kinds = changes => plates(boxOf(changes)).map(([key, mesh]) => [key, mesh.places.map(p => p.turned)]);
      same(kinds({ ...grid(4, 2), divider: 3, ...L('x0,0 x1,1 x2,0') }), [['divider-x0,0', [false, false, false]]]);
      same(kinds({ ...TEE, ...cut('x0,0 x1,1', 20, 9), ...L('x0,0 x0,1 x1,0 x1,1') }), [['divider-x0,0', [false, true]]]);
      same(kinds({ ...grid(3, 1), ...cut('x0,0'), ...L('x0,0 x1,0') }).length, 2); same(kinds({ layout: { columns: [null, null], rows: [20, null], merged: [] }, divider: 3, ...L('x0,0 x0,1') }).length, 2);
      same(kinds({ ...TEE, raise: 30, ...L('x0,0 x0,1 x1,0 x1,1') }), [['divider-x0,0', [false, false]]]); // with a step in its lower edge
    },
    'those that cannot be as asked are named': () => {
      const wrong = changes => { const l = looseIn(boxOf(changes)); return [l.meeting, l.half, l.alone].map(ids); };
      same(wrong({ ...grid(3, 2), ...L('x0,0 y1,0') }), ['x0,0 y1,0', '', '']); same(wrong({ ...grid(3, 2), ...L('x0,0 y2,0') }), ['', '', '']); // which do not touch
      same(wrong({ ...grid(3, 2), ...L('x0,0 x0,1 y0,0') }), ['x0,0 x0,1 y0,0', '', '']); same(wrong({ ...TEE, ...L('x0,0') }), ['', 'x0,0', '']); same(wrong({ ...TEE, ...L('x0,0 y0,0') }), ['x0,0 y0,0', '', '']);
      const FIN = grid(3, 2, [[0, 0, 1, 2], [2, 0, 1, 2]]); same(wrong({ ...FIN, ...L('x0,0 x0,1') }), ['', '', '']); same(wrong({ ...FIN, ...L('x0,0 x0,1 x1,0 x1,1') }), ['', '', 'y1,0']);
      same(wrong({ ...FIN, ...L('y1,0') }), ['', '', '']); same(looseIn(boxOf({ ...grid(3, 2), ...L('x5,5') })), null);
    },
    'extra slots are where a plate would fit, clear of corners, cutouts and each other': () => {
      const at = changes => looseIn(boxOf(changes)).places.map(p => `${p.along}${Math.round((p.at + 1 - 4) * 10) / 10}@${Math.round(p.starts)}`); // the middle of each, from the inside of the wall
      same(at({ ...grid(2, 1), ...L('x0,0', 25) }), ['y25@4', 'y50@4', 'y100@4', 'y125@4']); // 75 meets the one there is, in the middle at 76, and 150 is too near the corner
      same(at({ ...grid(2, 1), ...cut('front0', 22), ...L('x0,0', 25) }), ['y100@4', 'y125@4']); // the cutout is 22 mm wide, around 37.5
      same(at({ ...grid(2, 2), ...L('x0,0', 60) }), ['y60@4', 'y120@4']); same(at({ ...grid(2, 2), raise: 20, ...L('y0,0', 12) }), ['x12@4', 'x24@4']); // not behind, where the floor is lower
      same(at({ ...grid(2, 2), ...L('x0,0 y1,1', 60) }), ['y60@4', 'y120@4']); same(at({ ...grid(3, 1, [[0, 0, 2, 1]]), ...L('x1,0', 40) }), ['y40@4', 'y80@4', 'y120@4']);
      same([1, 3.3, 3.4, 0, NaN, null].map(v => looseIn(boxOf({ ...grid(2, 1), ...L('x0,0', v) })).places.length > 0), [false, false, true, false, false, false]); // they are 2.6 mm wide and need 0.8 mm between them
      for (const spacing of [3.4, 5, 7.3, 20]) { const { slots } = looseIn(boxOf({ ...grid(4, 2), divider: 2, ...cut('front1 y2,0'), ...L('x0,0 x2,1', spacing) })); for (const s of slots) for (const o of slots) if (s !== o && s.host === o.host && s.way === o.way) ok(Math.abs(s.middle - o.middle) > 2.6 + BEHIND - 1e-6, `two slots are ${Math.abs(s.middle - o.middle)} mm apart`); }
    },
    'whether any spacing would give another place is known': () => {
      const room = changes => { const l = looseIn(boxOf(changes)); return [l.places.length > 0, l.room]; };
      same(room({ ...grid(2, 1), ...L('x0,0', 20) }), [true, true]); same(room({ ...grid(2, 1), ...L('x0,0', 400) }), [false, true]); same(room({ ...grid(2, 1), ...L('x0,0') }), [false, false]); for (const odd of [{ gap: -5 }, { divider: -5 }]) same(looseIn(boxOf({ ...grid(2, 1), ...odd, ...L('x0,0', 0.0001) })).places, []); // too close, whatever else is typed
      same(room({ ...grid(2, 2, [[1, 0, 1, 2]]), raise: 20, ...L('x0,0 x0,1', 5) }), [false, false]); // it stands on two floors, and fits nowhere else
    },
    'half typed sizes, which can give several rows the same place, do no harm': () => {
      for (const depth of [44, 80]) for (const size of [72, 36, depth - 10, NaN, -5, 1e6]) for (const list of [[size, null], [size, null, null], [null, size, null], [size, size, null, null]]) for (const divider of [0.8, 2, 0, NaN]) for (const turned of [false, true]) {
        const n = list.length, line = i => [...Array(n)].map((_, r) => turned ? `y${r},${i}` : `x${i},${r}`), three = Array(3).fill(null), layout = turned ? { columns: list, rows: three, merged: [[0, 1, n, 1]] } : { columns: three, rows: list, merged: [[1, 0, 1, n]] };
        const { plates } = looseIn(boxOf({ width: turned ? depth : 160, depth: turned ? 160 : depth, layout, divider, loose: { at: [...line(0), ...line(1)], every: 5 } })); for (const p of plates) ok(p.run.length <= n && new Set(p.run).size === p.run.length);
      }
    },
    'plates whose lengths differ by less than can be made are equal': () => {
      const b = boxOf({ layout: { columns: [null, null], rows: [35.0004, 34.9996], merged: [] }, depth: 80, divider: 3, wall: 3.5, ...L('x0,0 x0,1') }); same(plates(b).map(([, mesh]) => mesh.places.length), [2]);
    },
    'slots are deeper where every wall and divider with one has room for it': () => {
      const holds = [[{}, 1], [{ wall: 2.4 }, 1], [{ wall: 2.3 }, 0.5], [{ lid: 3 }, 0.5], [{ lid: 3, wall: 4.45 }, 1]]; for (const [more, hold] of holds) same(looseIn(boxOf({ ...grid(2, 1), ...L('x0,0'), ...more })).hold, hold, JSON.stringify(more));
      for (const [divider, at, hold] of [[2, 'x0,0', 0.5], [2.4, 'x0,0', 1], [3.9, 'x0,0 x0,1', 0.5], [4, 'x0,0 x0,1', 1], [2.4, 'x0,0 x1,1', 1]]) same(looseIn(boxOf({ ...grid(3, 2), divider, ...L(at) })).hold, hold, `${divider} ${at}`);
    },
    'the fit test has a plate and slots like those of the box': () => {
      const size = b => make(b).fitTest.volume; for (const more of [{}, { gap: 1, divider: 6 }, { wall: 2 }, { walls: { ...every('plain'), front: 'plate' } }, { lid: 3 }]) { const b = boxOf({ ...grid(2, 1), ...L('x0,0'), ...more }), { fitTest } = make(b); ok(fitTest.open === 0 && size(b) > (make({ ...b, loose: null }).fitTest?.volume || 0) + 2000); }
    },
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
