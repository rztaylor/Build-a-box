// The check of stamping a map of several levels onto a part, run by check.mjs: that it
// gives a closed solid with each dot at its own height, also where three or four levels
// meet, where one touches the edge of the map and where one is missing in between. It is
// given the engine's `solid`, and `fill`, which cuts the faces into triangles, and says what is
// wrong, if anything.
import { deepStrictEqual as same, ok } from 'node:assert';

export function checkStamps(solid, fill) {
  const TOP = 3, HEIGHTS = [3, 4, 5, 6, 7], [WIDE, DEEP] = [30, 24];
  // A plate with rows of numbers, the front one last, stamped on its middle. Each number
  // covers `big` × `big` dots of 0.5 mm.
  function stamped(rows, { heights = HEIGHTS, big = 4, rects = [] } = {}) {
    const W = rows[0].length * big, H = rows.length * big, mm = 0.5, map = Uint8Array.from({ length: W * H }, (_, i) => rows[rows.length - 1 - Math.floor(i / W / big)][Math.floor(i % W / big)]);
    const at = [(WIDE - W * mm) / 2, (DEEP - H * mm) / 2], mesh = solid([[0, 0, WIDE, DEEP, TOP], ...rects], { art: { map: map.slice(), W, H, mm, at, heights } });
    return { mesh, at, big, mm, map, W, H, heights };
  }
  // Closed, and every edge of it is shared by two triangles, not four, which some slicers
  // take for a fault. A single dot by itself can be left without any width, so that is not
  // asked of those. A picture has none, as its specks are dropped.
  function sound({ mesh: { positions: p, open, forced }, big }, what) {
    same([open, forced], [0, 0], what);
    if (big < 2) return;
    const edges = new Map(), corner = i => [p[i], p[i + 1], p[i + 2]].join();
    for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const key = corner(i + k * 3) + ' ' + corner(i + (k + 1) % 3 * 3); edges.set(key, (edges.get(key) || 0) + 1); }
    ok([...edges].every(([key, n]) => n === 1 && edges.get(key.split(' ').reverse().join(' ')) === 1), `${what} has an edge shared by more than two triangles`);
  }
  // How high the part is at a point: the flat triangle that faces up there.
  function heightAt({ positions: p }, x, y) {
    for (let i = 0; i < p.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.subarray(i, i + 9), turns = [(bx - ax) * (y - ay) - (by - ay) * (x - ax), (cx - bx) * (y - by) - (cy - by) * (x - bx), (ax - cx) * (y - cy) - (ay - cy) * (x - cx)];
      if (az === bz && bz === cz && az > 0 && turns.every(t => t > 0)) return az;
    }
    return null;
  }
  function right(rows, options, what) { // closed, and each number at its height
    const s = stamped(rows, options); sound(s, what);
    rows.forEach((row, r) => row.forEach((n, c) => {
      const x = s.at[0] + (c + 0.52) * s.big * s.mm, y = s.at[1] + (rows.length - 1 - r + 0.47) * s.big * s.mm, high = heightAt(s.mesh, x, y);
      ok(Math.abs(high - s.heights[n]) < 1e-5, `${what} is ${high} mm high at ${c}, ${r}, and not ${s.heights[n]}`);
    }));
    same(heightAt(s.mesh, 0.31, 0.27), TOP, what);
    return s;
  }
  // An outline and its holes are cut into triangles that fill just that, none forced or inside out.
  function cleanly(rings, what) {
    const points = rings.flat(), cut = []; let n = 0;
    const [outer, ...holes] = rings.map(ring => ring.map(() => n++)), sum = list => list.reduce((s, v) => s + v, 0);
    const twice = ids => sum(ids.map((id, i) => { const [[x0, y0], [x1, y1]] = [points[id], points[ids[(i + 1) % ids.length]]]; return x0 * y1 - x1 * y0; }));
    same(fill(outer, holes, points, (...ids) => cut.push(ids)), 0, `fills forced, ${what}`);
    ok(cut.length === n + 2 * holes.length - 2 && cut.every(ids => twice(ids) > -1e-9), `${cut.length} triangles, or one inside out, ${what}`);
    ok(Math.abs(sum(cut.map(twice)) - sum([outer, ...holes].map(twice))) < 1e-6, `not the area of the outline, ${what}`);
  }
  const tests = {
    'three and four levels meet at a point': () => {
      for (const [a, b, c, d] of [[1, 2, 3, 3], [3, 1, 2, 2], [2, 2, 1, 3], [1, 2, 3, 4], [4, 1, 2, 3], [1, 0, 2, 3], [0, 3, 1, 1], [2, 1, 3, 4]]) right([[0, 0, 0, 0], [0, a, b, 0], [0, c, d, 0], [0, 0, 0, 0]], {}, `${a} ${b} over ${c} ${d}`);
    },
    'two high levels that only touch at a corner are joined there': () => {
      for (const [a, b, c, d] of [[2, 1, 1, 2], [1, 3, 2, 0], [4, 2, 1, 3], [1, 0, 0, 1], [0, 2, 1, 0]]) sound(stamped([[0, 0, 0, 0], [0, a, b, 0], [0, c, d, 0], [0, 0, 0, 0]]), `${a} ${b} over ${c} ${d}`);
    },
    'levels touch the edge of the map, on every side and in the corners': () => {
      right([[1, 2, 3], [4, 0, 1], [2, 3, 4]], {}, 'a map without a blank edge'); right([[1]], {}, 'a map of one level'); right([[0, 0, 2], [0, 0, 1]], {}, 'one that touches it at one side');
      right([[0, 0], [0, 0]], {}, 'an empty map');
    },
    'a level that is missing in between, or altogether, leaves the others where they are': () => {
      right([[1, 1, 3], [3, 4, 1]], {}, 'without the second'); right([[4, 4], [0, 4]], {}, 'only the highest');
      right([[1, 2]], { heights: [3, 3, 3.2] }, 'one no higher than the face');
    },
    'several numbers can have one height': () => {
      const heights = [3, 4, 4, 5, 5], several = right([[1, 2, 3], [2, 1, 4], [0, 3, 4]], { heights }, 'numbers in pairs'), one = right([[1, 1, 2], [1, 1, 2], [0, 2, 2]], {}, 'the same with one each');
      ok(Math.abs(several.mesh.volume - one.mesh.volume) < 0.3, `${several.mesh.volume} mm³ and ${one.mesh.volume} mm³`);
    },
    'levels can go down into the face': () => { right([[1, 2, 0], [3, 1, 2]], { heights: [3, 2.4, 1.8, 1] }, 'sunk levels'); },
    'heights of other things on the part make no difference': () => { right([[1, 2, 3], [0, 2, 1]], { rects: [[1, 1, 29, 3, 4.5], [1, 21, 29, 23, 1.2]] }, 'beside a ridge and a groove'); },
    'any map at all gives a closed solid': () => {
      let seed = 7; const next = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
      for (let n = 0; n < 60; n++) {
        const big = 1 + n % 3, levels = 2 + n % 4, [across, down] = [4 + next(36 / big), 4 + next(30 / big)];
        sound(stamped(Array.from({ length: down }, () => Array.from({ length: across }, () => next(levels))), { big }), `map ${n}, ${across} by ${down} with ${levels} levels,`);
      }
    },
    // What was left of a pattern of petals when the cutter had no ear left. It has needles,
    // corners whose two sides lie on one line. Moved, some are out by the rounding of their numbers.
    'an outline with needles is cut without force': () => {
      const ring = [[89.5, 16], [88.5, 19], [84.5, 13], [78, 6.5], [87.5, 16], [88, 16.5], [88.5, 16], [98, 6.5], [96, 8.5], [90.5, 14]];
      for (const [dx, dy] of [[0, 0], [0.383, 0.3763]]) cleanly([ring.map(([x, y]) => [x + dx, y + dy])], `moved by ${dx}`);
    },
    // Three holes. The bridge between two of them runs through another corner of one, but for
    // rounding, and the bridge of the third must not go behind that.
    'holes whose corners lie on one slanted line are cut without force': () => {
      const [x, y, u] = [-34.08495, -7.47365, 0.08715], at = ([a, b]) => [x + a * u, y + b * u], hole = (a, b) => [[a, b - 1], [a - 1, b], [a, b + 1], [a + 1, b]];
      cleanly([[[-9, -9], [20, -9], [20, 20], [-9, 20]], hole(0, 0), hole(6, 6), hole(8, 2)].map(ring => ring.map(at)), 'three holes');
    },
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
