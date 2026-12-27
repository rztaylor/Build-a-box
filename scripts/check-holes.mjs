// The check of the holes in the floor, run by check.mjs: that each is round, as wide as it
// was asked to be, in the middle of its section and right through the floor, that a raised
// section has none, and that nothing else about the box changes. `wrongHoles` looks at the
// holes of one box, and check.mjs also uses it for each of its samples.
// It is given the maker's own functions and says what is wrong, if anything. Where a hole
// should be is worked out here from the layout alone, so that a mistake there shows.
import { deepStrictEqual as same, ok } from 'node:assert';

// What is wrong with the holes of a box, from the corners of its mesh. The floor of a section
// has corners along its edges and nowhere else, unless there is a hole in it. Those of a
// recess under it are below it, and are left out.
export function wrongHoles(b, { positions: p }, insideOf) {
  const EDGE = 1e-3, ROUND = 0.05, faults = [], { sections } = insideOf(b), corners = new Map(); // by where they are, with the heights there
  for (let i = 0; i < p.length; i += 3) {
    if (p[i + 2] > b.floor + b.raise + EDGE) continue;
    const key = `${p[i]},${p[i + 1]}`; if (!corners.has(key)) corners.set(key, { x: p[i], y: p[i + 1], heights: new Set() });
    corners.get(key).heights.add(p[i + 2]);
  }
  const inside = new Map(sections.map(s => [s, []]));
  for (const c of corners.values()) inside.get(sections.find(s => c.x > s.x0 + EDGE && c.x < s.x1 - EDGE && c.y > s.y0 + EDGE && c.y < s.y1 - EDGE))?.push(c);
  if (b.recess) for (const [s, all] of inside) inside.set(s, all.filter(c => Math.max(...c.heights) > b.recess.depth + EDGE));
  for (const [s, all] of inside) {
    const wanted = b.holes?.at.includes(s.id) && !(b.raise && s.row === 0 && s.down === 1), radius = b.holes?.width / 2, middle = [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2], fault = what => faults.push(`the hole in ${s.id} ${what}`);
    if (!wanted) { if (all.length) fault('should not be there'); continue; }
    if (!all.length) { fault('is missing'); continue; }
    const off = all.map(({ x, y }) => Math.hypot(x - middle[0], y - middle[1]) - radius), worst = Math.max(...off.map(Math.abs));
    if (worst > 1e-3) fault(`is ${worst} mm out of place`);
    if (all.some(({ heights }) => !heights.has(0) || Math.abs(Math.max(...heights) - b.floor) > EDGE)) fault('does not go right through the floor');
    const turns = all.map(({ x, y }) => Math.atan2(y - middle[1], x - middle[0])).sort((a, b) => a - b), widest = Math.max(...turns.map((a, i) => (turns[i + 1] ?? turns[0] + 2 * Math.PI) - a));
    if (radius * (1 - Math.cos(widest / 2)) > ROUND) fault(`is not round: it has ${all.length} corners`);
  }
  return faults;
}

export function checkHoles({ make, insideOf, holesOf, boxOf, grid }) {
  const holes = (at, width = 25) => ({ holes: { at: at.split(' '), width } }), MANY = { ...grid(3, 2), width: 130, height: 20 };
  const bytes = changes => Object.values(make(boxOf(changes))).map(p => Buffer.from(p.positions.buffer).toString('base64'));
  // The triangles of a box, each from its lowest corner on, but for those of its underside,
  // its floors and its holes.
  const rest = b => {
    const { positions: p } = make(b).box, all = [];
    for (let t = 0; t < p.length; t += 9) {
      const three = [0, 3, 6].map(k => [...p.subarray(t + k, t + k + 3)].join()), high = [2, 5, 8].map(k => p[t + k]), first = three.indexOf([...three].sort()[0]);
      if (high.every(h => h === 0) || high.every(h => Math.abs(h - b.floor) < 1e-4) || b.holes && wall(b, p.subarray(t, t + 9))) continue;
      all.push([0, 1, 2].map(k => three[(first + k) % 3]).join(' '));
    }
    return all.sort();
  };
  const wall = (b, p) => holesOf(b).some(([x, y, r]) => [0, 3, 6].every(k => Math.hypot(p[k] - x, p[k + 1] - y) < r + 0.01));

  const tests = {
    'where the holes lie is told as it is': () => {
      const near = (list, wanted) => { same(list.length, wanted.length); list.forEach((hole, i) => hole.forEach((v, k) => ok(Math.abs(v - wanted[i][k]) < 1e-6, `${hole} is not ${wanted[i]}`))); };
      near(holesOf(boxOf(holes('s0,0'))), [[80, 40, 12.5]]); same(holesOf(boxOf({})), []);
      near(holesOf(boxOf({ ...grid(4, 2), ...holes('s3,1 s0,0', 20) })), [[22.25, 21.5, 10], [137.75, 58.5, 10]]);
      near(holesOf(boxOf({ ...grid(4, 2, [[0, 0, 2, 2]]), ...holes('s0,0 s1,0 s7,7') })), [[41.5, 40, 12.5]]); // merged, taken in by that one, and not there
      near(holesOf(boxOf({ ...grid(4, 2, [[0, 0, 2, 2]]), raise: 20, ...holes('s0,0 s2,0 s2,1') })), [[41.5, 40, 12.5], [99.25, 58.5, 12.5]]); // the front row is raised, but not what goes further back
    },
    'a hole for a section that is raised or not there is left out': () => {
      same(bytes({ ...MANY, ...holes('s7,0 s0,2') }), bytes(MANY)); same(bytes({ ...MANY, raise: 5, ...holes('s0,0 s2,0') }), bytes({ ...MANY, raise: 5 }));
      const lidded = { ...MANY, lid: 3 }; same(bytes({ ...lidded, ...holes('s1,1') }).slice(1), bytes(lidded).slice(1)); // the lid and the fit test
    },
    'nothing else about the box changes': () => {
      for (const b of [boxOf({ ...MANY, ...holes('s0,0 s2,1 s1,0') }), boxOf({ ...MANY, lid: 3, raise: 4, dividerHeight: 8, ...holes('s0,1 s2,1') }), boxOf({ width: 60, depth: 50, height: 20, floor: 0.6, ...holes('s0,0', 40) })]) same(rest(b), rest({ ...b, holes: null }));
    },
    'a hole that is missing, misplaced, of another size or not right through is noticed': () => {
      const b = boxOf({ ...MANY, ...holes('s0,0 s2,1') }), { box } = make(b), wrong = (changes, mesh = box) => wrongHoles({ ...b, ...changes }, mesh, insideOf); same(wrong({}), []);
      same(wrong(holes('s0,0 s2,1 s1,0')).length, 1); same(wrong(holes('s0,0')).length, 1); same(wrong(holes('s0,0 s2,1', 25.1)).length, 2); same(wrong({ floor: 5 }).length, 2); same(wrong({ raise: 5 }).length, 1);
      const moved = Float32Array.from(box.positions, (v, i) => i % 3 === 0 && box.positions[i - i % 3 + 2] <= b.floor ? v + 0.1 : v); same(wrong({}, { positions: moved }).length > 1, true);
    },
    'a hole is as round at any size': () => {
      for (const width of [5, 7.3, 25, 66]) { const b = boxOf({ height: 12, ...holes('s0,0', width) }), { box } = make(b); same([box.open, box.forced, wrongHoles(b, box, insideOf)], [0, 0, []]); }
    },
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
