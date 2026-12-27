// The check of the floors that lift out, run by check.mjs. It puts the mesh of each one into
// the mesh of its box and measures: that it lies flat on the floor with the gap all round,
// that nothing of the box is above it, all the way up, that its tabs stop below the lid, are
// thick enough for their height and can be got hold of. `wrongLifts` does this for one box,
// and check.mjs also uses it for each of its samples.
// Then: on which sides the tabs stand, how they are gripped, which floors are equal, and that
// nothing else about the box changes.
// It is given the maker's own functions and says what is wrong, if anything. What there
// should be is worked out here from the layout alone, so that a mistake there shows.
import { deepStrictEqual as same, ok } from 'node:assert';
import { looker } from './check-cutouts.mjs';

const EASE = 0.2, FINGER = 15, GRIP = 10, BELOW = 1, FOOT = 2, BETWEEN = 12, HAIR = 0.02, TINY = 1e-3;
const isLift = key => key.startsWith('lift-'), sizeOf = p => [0, 1, 2].map(k => { let low = Infinity, high = -Infinity; for (let i = k; i < p.length; i += 3) { low = Math.min(low, p[i]); high = Math.max(high, p[i]); } return [low, high]; });
const spread = (from, to, count) => Array.from({ length: count + 1 }, (_, i) => from + (to - from) * i / count);
// Where a point of a lifting floor, along and across it as it prints, is in the box.
const placed = ({ at: [x, y], along, turned }, length, width) => (u, v) => { if (turned) [u, v] = [length - u, width - v]; return along === 'x' ? [x + u, y + v] : [x + width - v, y + u]; };
// The two tabs of a lifting floor as it prints: from and to where each is along it, and across.
function tabsOf({ positions: p }, high) {
  const at = []; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 2] - high) < TINY) at.push([p[i], p[i + 1]]);
  const ends = [...new Set(at.map(c => c[0]))].sort((a, b) => a - b), between = (ends[1] + ends.at(-2)) / 2, around = list => [0, 1].flatMap(k => [Math.min(...list.map(c => c[k])), Math.max(...list.map(c => c[k]))]);
  return [at.filter(c => c[0] < between), at.filter(c => c[0] > between)].map(around);
}

// What is wrong with the lifting floors of a box, given its meshes.
export function wrongLifts(b, meshes, insideOf) {
  const faults = [], { sections, edges } = insideOf(b), wanted = new Map(sections.filter(s => b.lifts?.at.includes(s.id)).map(s => [s.id, s])), box = looker(meshes.box, 2), clear = b.gap + EASE, over = b.trays ? Math.min(...Object.entries(meshes).filter(([key]) => key.startsWith('tray-')).flatMap(([, mesh]) => mesh.places.map(p => p.at[2]))) : b.height - b.lid, loose = edges.filter(e => b.loose?.at.includes(e.id));
  for (const [key, mesh] of Object.entries(meshes).filter(([key]) => isLift(key))) {
    const size = sizeOf(mesh.positions), [length, width, high] = size.map(([low, high]) => high - low), top = looker(mesh, 2), own = new Set(), tabs = tabsOf(mesh, high), plate = top((tabs[0][1] + tabs[1][0]) / 2, HAIR);
    // Whatever faces down is on the bed.
    const p = mesh.positions; for (let t = 0; t < p.length; t += 9) { const area = (p[t + 3] - p[t]) * (p[t + 7] - p[t + 1]) - (p[t + 6] - p[t]) * (p[t + 4] - p[t + 1]); if (area < -1e-6 && Math.max(p[t + 2], p[t + 5], p[t + 8]) > TINY) own.add('has something that faces down above the bed'); }
    if (size.some(([low]) => Math.abs(low) > TINY)) own.add('does not begin at zero');
    if (!(plate >= Math.max(2, Math.max(length, width) / 100) - TINY)) own.add(`is ${plate} mm thick`);
    const between = tabs[1][0] - tabs[0][1]; if (between < BETWEEN - TINY) own.add(`has ${between} mm between its tabs`);
    for (const [x0, x1, y0, y1] of tabs) {
      const thick = x1 - x0, least = Math.max(2, 1 + (high - plate) / 40); if (!(thick >= least - TINY && thick < least + 0.21)) own.add(`has a tab ${thick} mm thick and ${high - plate} mm high`);
      if (y1 - y0 < FINGER - TINY || y1 - y0 > 25 + TINY) own.add(`has a tab ${y1 - y0} mm wide`);
      for (const [x, y] of [[x0 - 1, (y0 + y1) / 2], [x1 + 1, (y0 + y1) / 2], [(x0 + x1) / 2, y0 - 1], [(x0 + x1) / 2, y1 + 1]]) if (x > 0 && x < length && y > 0 && y < width && !(top(x, y) > plate + 0.4)) own.add('has a tab without a foot');
    }
    for (const place of mesh.places) {
      const { at: [x, y, z], along } = place, to = placed(place, length, width), [w, d] = along === 'x' ? [length, width] : [width, length];
      const wrong = new Map([...own].map(what => [what, what])), s = [...wanted.values()].find(s => Math.abs(s.x0 + clear - x) < TINY && Math.abs(s.y0 + clear - y) < TINY), floor = b.floor + (s?.row === 0 && s.down === 1 ? b.raise : 0), fault = what => { const kind = what.replace(/[\d.-]+/g, ''); if (!wrong.has(kind)) wrong.set(kind, what); }; // each kind once
      if (!s) { faults.push(`${key} at ${[x, y]} is not in a section that should have one`); continue; }
      wanted.delete(s.id);
      if (Math.abs(z - floor) > TINY) fault(`is ${z} mm up, and the floor ${floor}`);
      if (Math.abs(z + high - (over - BELOW)) > TINY) fault(`has tabs up to ${z + high} mm`);
      // Over the plate and the gap all round it there is nothing of the box, so it can be
      // lifted right out. Just past that are the walls, but where a divider can be taken out.
      const edge = clear - HAIR, xs = spread(x - edge, x + w + edge, 24), ys = spread(y - edge, y + d + edge, 24), past = clear + HAIR;
      for (const px of xs) for (const py of ys) { const h = box(px, py) ?? 0; if (h > floor + TINY) fault(`has the box in its way at ${px}, ${py}, up to ${h} mm`); }
      const away = (px, py) => !loose.some(e => px > e.x0 - 2 && px < e.x1 + 2 && py > e.y0 - 2 && py < e.y1 + 2);
      for (const [px, py] of [...xs.slice(1, -1).flatMap(px => [[px, y - past], [px, y + d + past]]), ...ys.slice(1, -1).flatMap(py => [[x - past, py], [x + w + past, py]])]) if (away(px, py) && !(box(px, py) > z + plate)) fault(`has no wall beside it at ${px}, ${py}`);
      for (const [px, py] of [[x + HAIR, y + HAIR], [x + w - HAIR, y + HAIR], [x + HAIR, y + d - HAIR], [x + w - HAIR, y + d - HAIR]]) if (Math.abs(box(px, py) - z) > TINY) fault('does not lie on the floor at its corners');
      // A finger goes between a tab and its wall, or gets at the tab from the other side.
      for (const [end, [x0, x1, y0, y1]] of tabs.entries()) {
        const out = end ? length - x1 : x0, middle = (y0 + y1) / 2, beyond = end ? length + clear + 0.3 : -clear - 0.3; // just inside the wall
        if (out > TINY) { if (out + clear < FINGER) fault(`has a tab ${out} mm clear of its wall`); for (const u of spread(HAIR, out - FOOT - HAIR, 5)) if (top(end ? length - u : u, middle) > plate + TINY) fault('has something between a tab and its wall'); continue; }
        const STEP = 0.25; let deepest = 0, widest = 0, now = 0, at = y0;
        for (let v = y0; v <= y1; v += STEP) { const open = z + high - (box(...to(beyond, v)) ?? 0); now = open > TINY ? now + STEP : 0; widest = Math.max(widest, now); if (open > deepest) { deepest = open; at = v; } }
        if (widest < FINGER - 2 * STEP || deepest < GRIP - TINY) fault(`has a tab against a wall that is open for ${widest} mm, ${deepest} mm deep`);
        // And the finger has room behind it, on the far side of the wall.
        for (let far = STEP; far < FINGER; far += STEP) if ((box(...to(end ? length + far : -far, at)) ?? 0) > z + high - GRIP + TINY) { fault(`has a tab with ${far} mm behind it, on the far side of its wall`); break; }
      }
      for (const what of wrong.values()) faults.push(`${key} in ${s.id} ${what}`);
    }
  }
  for (const id of wanted.keys()) faults.push(`the lifting floor in ${id} is missing`);
  return faults;
}

export function checkLifts({ make, insideOf, liftsIn, looseIn, boxOf, grid }) {
  const every = style => ({ front: style, right: style, back: style, left: style });
  const lift = at => ({ lifts: { at: at.split(' ') } }), cut = (at, width = 25, depth = 20) => ({ cutouts: { at: at.split(' '), width, depth } });
  const lifts = b => Object.entries(make(b)).filter(([key]) => isLift(key)), bytes = parts => parts.map(p => Buffer.from(p.positions.buffer).toString('base64'));
  // How the tabs of the first one stand: which way from each other, and how each is held.
  const stand = changes => { const [{ along, tabs }] = liftsIn(boxOf(changes)); return [along, ...tabs.map(t => t.open)].join(' '); };
  const BOXES = {
    'the whole box': lift('s0,0'), 'the whole box, held through cutouts': { ...cut('front0 back0'), ...lift('s0,0') }, 'some sections': { ...grid(2, 1), ...lift('s0,0 s1,0') }, 'one behind a raised front row, and one on it': { ...grid(2, 2), depth: 130, raise: 30, ...lift('s0,0 s1,1') },
    'over low dividers': { ...grid(4, 2), dividerHeight: 30, ...lift('s1,0 s2,1') }, 'over a hole': { ...lift('s0,0'), holes: { at: ['s0,0'], width: 40 } }, 'beside a removable divider': { ...grid(2, 1), ...lift('s0,0'), ...cut('x0,0'), loose: { at: ['x0,0'], every: 12 } },
  };

  const tests = {
    'every one lies on the floor and comes straight up, with the gap all round': () => {
      for (const [name, changes] of Object.entries(BOXES)) for (const more of [{}, { gap: 0.1 }, { gap: 1, wall: 6, divider: 6 }, { lid: 3, wall: 5 }]) {
        const b = boxOf({ ...changes, ...more, ...more.lid && changes.cutouts?.at.includes('back0') ? cut('front0') : {} }), all = make(b); ok(lifts(b).length > 0, name);
        for (const [key, { open, forced }] of Object.entries(all)) same([open, forced || 0], [0, 0], `${name}: ${key}`);
        same(wrongLifts(b, all, insideOf), [], name);
      }
    },
    // The same once more in the way it is done by hand: both meshes, one lifted out of the other step by step.
    'lifted to the top, it touches nothing on the way': () => {
      const b = boxOf({ ...grid(3, 2), depth: 100, lid: 3, wall: 5, divider: 3, raise: 20, ...cut('x0,0 front0'), ...lift('s0,0'), loose: { at: ['x0,0'], every: 10 } }), all = make(b), [[, mesh]] = lifts(b), box = looker(all.box, 2), [top, under] = [looker(mesh, 2), looker(mesh, 2, Math.min)];
      const [length, width] = sizeOf(mesh.positions).map(([, high]) => high), to = placed(mesh.places[0], length, width), at = mesh.places[0].at[2], points = spread(HAIR, length - HAIR, 40).flatMap(u => spread(HAIR, width - HAIR, 40).map(v => [u, v]));
      ok(points.some(([u, v]) => top(u, v) > 50)); // the tabs are among them
      for (let up = 0; at + up < b.height + 5; up += 1.7) for (const [u, v] of points) for (const [du, dv] of [[0, 0], [b.gap + EASE, 0], [-b.gap - EASE, 0], [0, b.gap + EASE], [0, -b.gap - EASE]]) ok((box(...to(u + du * 0.95, v + dv * 0.95)) ?? 0) <= at + up + under(u, v) + TINY, `at ${u}, ${v}, ${up} mm up`);
    },
    'one that does not fit is noticed': () => {
      const b = boxOf({ ...grid(2, 1), ...lift('s0,0') }), all = make(b), move = by => ({ ...all, 'lift-s0,0': { ...all['lift-s0,0'], places: [{ ...all['lift-s0,0'].places[0], at: all['lift-s0,0'].places[0].at.map((v, i) => v + by[i]) }] } }), wrong = (b, all) => wrongLifts(b, all, insideOf).length > 0;
      ok(!wrong(b, all)); for (const by of [[0.1, 0, 0], [0, -0.1, 0], [0, 0, 0.1], [0, 0, -0.1]]) ok(wrong(b, move(by)), `${by}`);
      ok(wrong({ ...b, gap: 0.4 }, all)); ok(wrong({ ...b, lid: 3 }, all)); ok(wrong({ ...b, ...lift('s0,0 s1,0') }, all)); ok(wrong({ ...b, lifts: null }, all)); ok(wrong(b, { ...all, box: make(boxOf({ ...grid(3, 1), ...lift('s0,0') })).box }));
      const held = boxOf({ ...grid(2, 1), ...cut('left0 x0,0'), ...lift('s0,0') }), parts = make(held); ok(!wrong(held, parts)); ok(wrong(held, { ...parts, box: make({ ...held, cutouts: null }).box })); // its cutouts are not there
    },
    'nothing else about the box changes, nor for one in a section that is not there': () => {
      const { loose, ...rest } = BOXES['beside a removable divider'];
      for (const changes of [...Object.values(BOXES).filter(changes => !changes.loose), rest]) { const b = boxOf({ ...changes, lid: 3, walls: every('ribs') }), was = { ...b, lifts: null }; same(bytes([make(b).box, make(b).lid]), bytes([make(was).box, make(was).lid])); }
      same(bytes(Object.values(make(boxOf({ ...grid(3, 2), ...lift('s7,0 s0,4') })))), bytes(Object.values(make(boxOf(grid(3, 2))))));
    },
    'extra slots stay out of a section with one, but not the slots of the dividers there are': () => {
      const b = boxOf({ ...grid(3, 2), divider: 3, loose: { at: ['x0,0'], every: 10 } }), slots = more => looseIn({ ...b, ...more }), full = slots({});
      const some = slots(lift('s1,0 s2,1')), inIn = ({ at, starts }, id) => { const s = insideOf(b).sections.find(s => s.id === id); return at > s.x0 && at < s.x1 && Math.abs(starts - s.y0) < TINY; };
      same(full.places.filter(p => !inIn(p, 's1,0') && !inIn(p, 's2,1')), some.places); ok(some.places.length > 0 && some.places.length < full.places.length); same(some.plates.length, full.plates.length);
      same(slots(lift('s0,0 s1,0 s2,0 s0,1 s1,1 s2,1')).slots.length, 2);
    },
    'the tabs are at the sides furthest apart, or where fingers get at them from both sides': () => {
      same(stand(lift('s0,0')), 'x  '); same(stand({ width: 80, depth: 160, ...lift('s0,0') }), 'y  '); same(stand({ width: 100, depth: 100, ...lift('s0,0') }), 'x  ');
      same(stand({ ...cut('front0 back0'), ...lift('s0,0') }), 'y cutout cutout'); same(stand({ ...cut('front0 back0 left0'), ...lift('s0,0') }), 'x cutout '); same(stand({ ...cut('front0'), ...lift('s0,0') }), 'x  ');
      same(stand({ ...grid(4, 2), ...cut('front0'), ...lift('s0,0') }), 'y cutout '); // there is no room for them on the left and right
      same(stand({ ...grid(4, 2), dividerHeight: 30, ...lift('s1,0') }), 'x top top'); same(stand({ ...grid(4, 2), dividerHeight: 30, ...lift('s0,0') }), 'x  top');
    },
    'only an opening that shows enough of a tab counts, and none that another tab may stand behind': () => {
      const one = (width, depth, more) => stand({ ...cut('left0', width, depth), ...lift('s0,0'), ...more }); same([one(15, 11), one(14.9, 11), one(15, 10.9)], ['x cutout ', 'x  ', 'x  ']); // 1 mm of a cutout is above the tab
      const low = (dividerHeight, at = 's1,0') => stand({ ...grid(4, 2), dividerHeight, ...lift(at) }); same([low(85), low(85.1)], ['x top top', 'x  ']);
      same(low(30, 's0,0'), 'x  top'); same(low(30, 's0,0 s1,0'), 'y  top'); same(stand({ ...grid(2, 1), ...cut('x0,0'), ...lift('s0,0') }), 'x  cutout'); same(stand({ ...grid(2, 1), ...cut('x0,0'), ...lift('s0,0 s1,0') }), 'x  ');
    },
    'a tab stands in front of its cutout, also where that is not in the middle of the section': () => {
      const layout = { columns: [null], rows: [30, null], merged: [] }, b = boxOf({ width: 200, depth: 120, layout: { ...layout, columns: [130, null], merged: [[0, 0, 1, 2]] }, ...cut('x0,0', 20), ...lift('s0,0') }), [{ tabs, clear }] = liftsIn(b), edge = insideOf(b).edges.find(e => e.id === 'x0,0');
      same(tabs.map(t => t.open), [null, 'cutout']); ok(Math.abs((tabs[1].start + tabs[1].end) / 2 + b.wall + clear - (edge.y0 + edge.y1) / 2) < TINY); same(wrongLifts(b, make(b), insideOf), []);
    },
    'the same with its tabs in front and behind, where it lies turned': () => {
      const b = boxOf({ width: 120, depth: 200, layout: { columns: [30, null], rows: [130, null], merged: [[0, 0, 2, 1]] }, ...cut('y0,0', 20), ...lift('s0,0') }), [{ along, tabs, clear }] = liftsIn(b), edge = insideOf(b).edges.find(e => e.id === 'y0,0');
      same([along, ...tabs.map(t => t.open)], ['y', null, 'cutout']); ok(Math.abs((tabs[1].start + tabs[1].end) / 2 + b.wall + clear - (edge.x0 + edge.x1) / 2) < TINY); ok(edge.x1 < 60); same(wrongLifts(b, make(b), insideOf), []);
    },
    'an opening to a section with too little room for a finger does not count': () => {
      const next = (width, more) => { const b = boxOf({ layout: { columns: [null, width], rows: [null], merged: [] }, ...lift('s0,0'), ...more }); same(wrongLifts(b, make(b), insideOf), []); return liftsIn(b)[0].tabs[1].open; };
      const cutout = cut('x0,0'), low = { dividerHeight: 30 }; same([next(12, cutout), next(12.4, cutout), next(12.5, cutout), next(12, low), next(12.5, low)], [null, null, 'cutout', null, 'top']); // with the divider, 2 mm, and the gap all round, 0.5 mm
      const of = (width, next) => boxOf({ width, layout: { columns: [null, next], rows: [null], merged: [] }, ...cutout, ...lift('s0,0') }), near = of(159.5, 12); same(wrongLifts(near, { ...make(near), 'lift-s0,0': make(of(160, 12.5))['lift-s0,0'] }, insideOf).map(f => f.replace(/[\d.]+ mm/, '')), ['lift-s0,0 in s0,0 has a tab with  behind it, on the far side of its wall']); // where the tab stands there all the same
    },
    'columns that are thirds of something have equal ones': () => {
      const b = boxOf({ layout: { columns: [null, null, null], rows: [null], merged: [] }, width: 200, ...lift('s0,0 s1,0 s2,0') }), sized = { ...b, layout: { ...b.layout, columns: [62.667, 62.6667, null] } }; for (const box of [b, sized]) { same(lifts(box).length, 1); same(wrongLifts(box, make(box), insideOf), []); }
    },
    'the higher the tabs the thicker, and the longer the plate the thicker': () => {
      const sizes = changes => { const [{ plate, thick, high }] = liftsIn(boxOf({ ...changes, ...lift('s0,0') })); return [plate, thick, high]; };
      same(sizes({ height: 47 }), [2, 2, 40]); same(sizes({ height: 87 }), [2, 3, 80]); same(sizes({ height: 100 }), [2, 3.4, 93]); same(sizes({ width: 400, height: 400 }), [4, 10.8, 391]); same(sizes({ width: 258, height: 47 }).slice(0, 1), [2.6]);
    },
    'equal ones are one part, also turned round': () => {
      const kinds = changes => lifts(boxOf(changes)).map(([key, mesh]) => [key, mesh.places.map(p => p.along + (p.turned ? ' turned' : ''))]);
      same(kinds({ ...grid(2, 1), ...lift('s0,0 s1,0') }), [['lift-s0,0', ['x', 'x']]]); same(kinds({ ...grid(2, 1), ...cut('left0 right0'), ...lift('s0,0 s1,0') }), [['lift-s0,0', ['x', 'x turned']]]);
      same(kinds({ ...grid(4, 2), ...cut('front0 back1'), ...lift('s0,0 s1,1') }), [['lift-s0,0', ['y', 'y turned']]]); same(kinds({ ...grid(2, 1), ...cut('left0'), ...lift('s0,0 s1,0') }).length, 2);
      const across = { width: 172, depth: 172, layout: { columns: [100, null], rows: [62, null], merged: [[1, 0, 1, 2]] } }; // 100 × 62 at the front left, and 62 × 164 on the right
      same(kinds({ ...across, ...lift('s0,0 s1,0') }).length, 2); same(kinds({ width: 172, depth: 110, layout: { columns: [100, null], rows: [62, null], merged: [[1, 0, 1, 2]] }, ...lift('s0,0 s1,0') }).map(k => k[1]), [['x'], ['y']]);
      same(kinds({ width: 174, depth: 108, layout: { columns: [100, null], rows: [64, null], merged: [[1, 0, 1, 2]] }, ...lift('s0,0 s1,0') }), [['lift-s0,0', ['x', 'y']]]); // 100 × 64 and 64 × 100
      same(kinds({ ...grid(2, 2), depth: 130, raise: 30, ...lift('s0,0 s0,1') }).length, 2); // the tabs on the raised floor are lower
    },
    'the fit test has a small one with the same gap': () => {
      const size = b => make(b).fitTest?.volume || 0; for (const more of [{}, { gap: 0.1 }, { gap: 1 }, { lid: 3 }, { walls: { ...every('plain'), front: 'plate' } }, { ...grid(2, 1), loose: { at: ['x0,0'], every: null } }]) { const b = boxOf({ ...lift('s0,0'), ...more }), { fitTest } = make(b); ok(fitTest.open === 0 && size(b) > size({ ...b, lifts: null }) + 2000); }
      const { positions } = make(boxOf({ gap: 0.4, ...lift('s0,0') })).fitTest, [[, w], [, d]] = sizeOf(positions); ok(Math.abs(w - 33.2) < TINY && Math.abs(d - (23.2 + 6 + 18)) < TINY, `it is ${w} × ${d} mm`); // the box is 0.4 + 0.2 mm larger all round than what goes in
    },
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
