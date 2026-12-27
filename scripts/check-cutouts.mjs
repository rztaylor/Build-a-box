// The check of the finger cutouts, run by check.mjs: that each lies in the middle of its
// wall or divider, is as wide and deep as it was asked to be and has a round bottom, that
// ribs and patterns stop at it, that nothing else about the box changes, and that
// no part of one hangs over. That every kind of box is still closed is seen by check.mjs.
// It is given the maker's own functions and says what is wrong, if anything. What a cutout
// should look like is worked out here once more, so that a mistake there shows. `looker`,
// which measures a mesh, is used by check-dividers.mjs too.
import { deepStrictEqual as same, ok } from 'node:assert';

// The furthest a part comes in one direction, `up`, along a line at (a, b) in the other
// two, from the triangles sorted into squares of 4 mm. Nothing where there is no part.
export function looker({ positions: p }, up, most = Math.max) {
  const [i, j] = [0, 1, 2].filter(k => k !== up), squares = new Map(), at = v => Math.floor(v / 4);
  for (let t = 0; t < p.length; t += 9) {
    const [a, b] = [i, j].map(k => [p[t + k], p[t + 3 + k], p[t + 6 + k]]), area = (a[1] - a[0]) * (b[2] - b[0]) - (a[2] - a[0]) * (b[1] - b[0]);
    if (Math.abs(area) < 1e-9) continue;
    const tri = { a, b, area, h: [p[t + up], p[t + 3 + up], p[t + 6 + up]] };
    for (let x = at(Math.min(...a)); x <= at(Math.max(...a)); x++) for (let y = at(Math.min(...b)); y <= at(Math.max(...b)); y++) { const key = x + ',' + y; if (!squares.has(key)) squares.set(key, []); squares.get(key).push(tri); }
  }
  return (x, y) => (squares.get(at(x) + ',' + at(y)) || []).reduce((best, { a, b, area, h }) => {
    const v = ((x - a[0]) * (b[2] - b[0]) - (a[2] - a[0]) * (y - b[0])) / area, w = ((a[1] - a[0]) * (y - b[0]) - (x - a[0]) * (b[1] - b[0])) / area;
    if (v < -1e-7 || w < -1e-7 || v + w > 1 + 1e-7) return best;
    const here = h[0] + v * (h[1] - h[0]) + w * (h[2] - h[0]); return best === undefined ? here : most(best, here);
  }, undefined);
}

export function checkCutouts({ make, insideOf, cutoutOn, cutoutBar, boxOf, grid }) {
  const every = style => ({ front: style, right: style, back: style, left: style });
  const cut = (at, width = 25, depth = 20) => ({ cutouts: { at: at.split(' '), width, depth } }), WALLS = 'front0 right0 back0 left0';
  // How high the edge of a cutout is above its bottom, this far from its middle: straight
  // up at the sides, with a round corner at the foot of each that is as big as will fit.
  const rise = (from, width, depth) => { const r = Math.min(width / 2, depth), x = from - (width / 2 - r); return from >= width / 2 ? depth : x <= 0 ? 0 : r - Math.sqrt(r * r - x * x); };

  // ---------- looking at a box ----------
  const heights = mesh => looker(mesh, 2), solid = ({ open, forced }) => open === 0 && forced === 0;
  // The area of the wall or divider that an edge is on, all through its thickness, as
  // [x0, y0, x1, y1], and how high it is there. The front wall is lower under a lid.
  function barOf(b, e) {
    const reach = { front: [0, -b.wall, 0, 0], back: [0, 0, 0, b.wall], left: [-b.wall, 0, 0, 0], right: [0, 0, b.wall, 0] }[/^[a-z]+/.exec(e.id)[0]], seat = b.height - b.lid;
    return { area: [e.x0, e.y0, e.x1, e.y1].map((v, i) => v + (reach?.[i] || 0)), top: reach ? seat : Math.min(b.lid ? seat - 0.4 : b.height, b.floor + (b.dividerHeight ?? Infinity)) };
  }
  // Looks along the middle of a wall or divider, and just inside both its faces.
  function shapeOf(b, id, look) {
    const e = insideOf(b).edges.find(e => e.id === id), { area: [x0, y0, x1, y1], top } = barOf(b, e), { width, depth } = b.cutouts, across = e.along === 'x', what = `the cutout ${id}, ${width} × ${depth} mm`;
    const middle = across ? (x0 + x1) / 2 : (y0 + y1) / 2, half = (across ? x1 - x0 : y1 - y0) / 2 - 0.05, [near, far] = across ? [y0, y1] : [x0, x1], wanted = from => top - depth + rise(Math.max(0, from), width, depth);
    for (const v of [near + 0.05, (near + far) / 2, far - 0.05]) for (let u = -half; u <= half; u += half / 97.3) {
      const h = across ? look(middle + u, v) : look(v, middle + u), from = Math.abs(u);
      ok(h > wanted(from - 0.05) - 0.06 && h < wanted(from + 0.05) + 0.06, `${what} is ${h} mm high, ${from} mm from its middle, and not ${wanted(from)}`);
    }
  }
  const MANY = grid(3, 2), LAYOUT = 'front0 front1 right1 back2 left0 x0,0 x1,1 y0,0 y2,0';
  // Boxes with cutouts of every shape: a full half circle, straight sides above one, and a
  // flat bottom between two round corners.
  const SHAPES = [[25, 20], [25, 12.5], [18, 40], [30, 6], [10, 3], [33.3, 17.7]];

  const tests = {
    'a cutout has the shape it was asked to have, in walls and dividers alike': () => {
      for (const [width, depth] of SHAPES) for (const b of [
        boxOf(cut(WALLS, width, depth)), boxOf({ ...MANY, ...cut(LAYOUT, width, depth) }), boxOf({ ...MANY, dividerHeight: 60, ...cut(LAYOUT, width, depth) }), boxOf({ ...MANY, wall: 0.8, divider: 0.8, raise: 20, ...cut(LAYOUT, width, depth) }),
        boxOf({ ...MANY, lid: 3, ...cut('front0 front2 x0,0 y1,0', width, depth) }), boxOf({ ...grid(3, 2, [[0, 0, 2, 1], [2, 0, 1, 2]]), ...cut('front0 y0,0 x1,0 x1,1 right0 back1', width, depth) }),
      ]) { const { box } = make(b); ok(solid(box)); const look = heights(box); for (const id of b.cutouts.at) shapeOf(b, id, look); }
    },
    'nothing else changes, whatever the walls are like': () => {
      for (const [changes, at] of [[{}, WALLS], [MANY, LAYOUT], [{ ...MANY, lid: 3 }, 'front1 y1,0'], [{ ...MANY, dividerHeight: 50, raise: 20, walls: every('ribs') }, 'left0 x0,1']]) {
        const b = boxOf({ ...changes, ...cut(at) }), [now, was] = [b, { ...b, cutouts: null }].map(b => heights(make(b).box)), openings = insideOf(b).edges.map(e => cutoutOn(b, e)).filter(Boolean), out = Math.max(1.2, b.ribDepth) + 0.1;
        same(openings.length, at.split(' ').length);
        for (let x = -out; x < b.width + out; x += 0.83) for (let y = -out; y < b.depth + out; y += 0.71) {
          if (openings.some(o => x > o.x0 - out && x < o.x1 + out && y > o.y0 - out && y < o.y1 + out)) continue;
          const [a, c] = [now(x, y), was(x, y)]; ok(a === c || Math.abs(a - c) < 1e-3, `at ${x}, ${y} the box is ${a} mm high and not ${c}`);
        }
      }
    },
    'where a cutout lies is told as it is': () => {
      const b = boxOf({ ...MANY, lid: 3, dividerHeight: 50, ...cut('front1 x0,1 right0') }), one = id => cutoutOn(b, insideOf(b).edges.find(e => e.id === id)), near = (list, wanted) => list.forEach((v, i) => ok(Math.abs(v - wanted[i]) < 1e-6, `${list}`));
      const at = ({ x0, y0, x1, y1, top, bottom }) => [x0, y0, x1, y1, top, bottom];
      near(at(one('front1')), [67.5, 0, 92.5, 4, 97, 77]); near(at(one('x0,1')), [53 + 1 / 3, 46, 55 + 1 / 3, 71, 54, 34]);
      same([one('front0'), one('right0')], [null, null]); // not asked for, and holding the lid
      const bars = b => Object.fromEntries(insideOf(b).edges.map(e => [e.id, cutoutBar(b, e)]).filter(([, bar]) => bar));
      same(bars(b), { left0: 'lid', left1: 'lid', right0: 'lid', right1: 'lid', back0: 'lid', back1: 'lid', back2: 'lid' }); same(bars(boxOf({ walls: { ...every('plain'), front: 'plate', left: 'plate' }, lid: 3 })), { front0: 'plate', left0: 'plate', right0: 'lid', back0: 'lid' }); same(bars(boxOf(MANY)), {});
    },
    'one for a wall that cannot have it, or that is not there, is left out': () => {
      const whole = changes => Object.values(make(boxOf(changes))).map(p => Buffer.from(p.positions.buffer).toString('base64'));
      const plated = { ...MANY, walls: { ...every('plain'), front: 'plate' } }; same(whole({ ...plated, ...cut('front0 front1 x7,0 back9 y0,1') }), whole(plated));
      const lidded = { lid: 3 }; same(whole({ ...lidded, ...cut('front0') }).slice(1), whole(lidded).slice(1)); // the lid and the fit test
    },
    'ribs stop at a cutout, whole and level': () => {
      for (const [width, depth] of SHAPES) for (const more of [{}, { ribWidth: 0.4, ribPitch: 0.8 }, { ribWidth: 9, ribPitch: 10.3 }, { ribPitch: 6.05 }, { ribWidth: 7, ribPitch: 12.5 }]) {
        const b = boxOf({ walls: every('ribs'), width: 90, depth: 70, height: 60, ...more, ...cut(WALLS, width, depth) }), { box } = make(b), look = heights(box), plain = heights(make({ ...b, cutouts: null }).box); ok(solid(box));
        for (const [run, place] of [[b.width, u => [u, -b.ribDepth / 2]], [b.depth, u => [b.width + b.ribDepth / 2, u]]]) {
          let from = null, met = 0; const ribs = []; // each as [start, end, height]
          for (let u = 0.0137; u < run; u += 0.0519) { const h = look(...place(u)), was = plain(...place(u)); if (h === undefined) from = null; else if (from && Math.abs(from[2] - h) < 1e-3) from[1] = u; else ribs.push(from = [u, u, h]); ok(h === undefined === (was === undefined) || Math.abs(Math.abs(u - run / 2) - width / 2) < 0.2, `a rib of ${b.ribWidth} mm at ${u} mm is not where it was`); }
          for (const [start, end, h] of ribs) {
            const nearest = start < run / 2 && end > run / 2 ? 0 : Math.min(...[start, end].map(u => Math.abs(u - run / 2))), wanted = b.height - depth + rise(nearest, width, depth);
            ok(end - start > b.ribWidth - 0.21, `a rib is only ${end - start} mm wide`); if (h < b.height) met++;
            ok(h > b.height - depth + rise(Math.max(0, nearest - 0.15), width, depth) - 0.06 && h < b.height - depth + rise(nearest + 0.15, width, depth) + 0.06, `a rib ${nearest} mm from the middle is ${h} mm high, and not ${wanted}`);
          }
          ok(met >= Math.floor(width / b.ribPitch) - 1 && ribs.some(r => r[2] === b.height), `${met} ribs are cut off`);
        }
      }
    },
    'a pattern ends in its smooth border all round a cutout': () => {
      for (const style of ['bricks', 'dots', 'waves']) for (const swap of [false, true]) { const plain = boxOf({ walls: { ...every('plain'), front: style }, width: 90, height: 60, pattern: { size: 8, line: 1.6, depth: 1.2, swap } }), front = b => looker(make(b).box, 1, Math.min), was = front(plain); for (const [width, depth] of SHAPES) {
        const now = front({ ...plain, ...cut('front0', width, depth) });
        let smooth = 0, raised = 0; const flat = width / 2 - Math.min(width / 2, depth), round = Math.min(width / 2, depth);
        for (let u = 1; u < 89; u += 0.61) for (let h = 1; h < 60; h += 0.57) {
          const [x, y] = [Math.abs(u - 45) - flat, 60 - depth + round - h], far = Math.hypot(Math.max(x, 0), Math.max(y, 0)) + Math.min(Math.max(x, y), 0) - round, out = now(u, h);
          if (far > 0.1 && far < 2.9) { ok(Math.abs(out) < 0.12, `${style} stand out ${-out} mm, ${far} mm from the cutout`); smooth++; }
          if (far > 5) { ok(Math.abs(out - was(u, h)) < 1e-3, `${style} are not what they were, ${far} mm from the cutout`); raised += out < -1.19; }
        }
        ok(smooth > 100 && raised > 100);
      } }
    },
    'no part of a cutout faces down or is only a line': () => {
      for (const [width, depth] of SHAPES) for (const b of [boxOf({ ...MANY, walls: every('ribs'), ...cut(LAYOUT, width, depth) }), boxOf({ walls: every('ribs'), ribWidth: 0.4, ribPitch: 0.85, ...cut(WALLS, width, depth) }), boxOf({ ...MANY, raise: 30, dividerHeight: 60, ...cut(LAYOUT, width, depth) })]) {
        const { positions: p } = make(b).box;
        for (let t = 0; t < p.length; t += 9) {
          const [u, v] = [3, 6].map(k => [0, 1, 2].map(i => p[t + k + i] - p[t + i])), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = Math.hypot(...n);
          ok(long > 1e-5, 'a triangle is only a line'); ok(n[2] / long > -1e-4 || [2, 5, 8].every(k => p[t + k] === 0), `something faces down at ${p.subarray(t, t + 9)}, ${width} × ${depth} mm, ${long}`);
        }
      }
    },
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
