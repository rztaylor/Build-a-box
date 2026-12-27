// The check of the pulls of the sliding lid, run by check.mjs: that each prints
// without supports, gives a finger something to pull on, leaves enough lid beneath
// it and stays within the area it is said to take up, and that text keeps clear of
// it. It is given the maker's own functions and says what is wrong, if anything.
import { deepStrictEqual as same, ok } from 'node:assert';

export function checkLids({ make, lidRoom, pullArea, leastLid, boxOf, RAISED, INSET }) {
  const PULLS = ['ridge', 'scoop', 'notch', 'none'], HOLLOW = ['scoop', 'notch'], THICK = [2, 2.4, 3, 5, 8];
  const near = (a, b) => Math.abs(a - b) < 1e-3;
  // The triangles of a mesh, each with its corners, its area and which way it faces.
  function facesOf({ positions: p }) {
    return Array.from({ length: p.length / 9 }, (_, i) => {
      const [a, b, c] = [0, 3, 6].map(k => [...p.subarray(i * 9 + k, i * 9 + k + 3)]), [u, v] = [b, c].map(q => q.map((n, k) => n - a[k]));
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = Math.hypot(...n);
      return { corners: [a, b, c], area: long / 2, facing: n.map(k => k / (long || 1)) };
    });
  }
  const furthest = (mesh, way) => mesh.positions.reduce((most, v, i) => i % 3 === way ? Math.max(most, v) : most, 0); // to the right, back or up
  const within = ([x0, y0, x1, y1], by = 1e-3) => ([x, y]) => x > x0 - by && x < x1 + by && y > y0 - by && y < y1 + by;
  // Every pull on every thickness of lid that will take it, for a range of boxes.
  const boxes = [{}, { width: 50, depth: 30, height: 40, wall: 3 }, { width: 50, depth: 30, height: 40, wall: 3, gap: 1 }, { walls: { ...boxOf({}).walls, front: 'plate' }, frame: 10 }];
  const lids = boxes.flatMap(changes => PULLS.flatMap(pull => THICK.filter(lid => lid >= leastLid(pull)).map(lid => boxOf({ ...changes, pull, lid }))));
  const each = (list, test) => { for (const b of list) test(b, make(b).lid, `${b.pull} on a lid of ${b.width} × ${b.depth} × ${b.lid} mm`); };
  const hollows = lids.filter(b => HOLLOW.includes(b.pull));

  const tests = {
    'only the ridge stands above the top': () => {
      each(lids, (b, mesh, what) => ok(near(furthest(mesh, 2), b.lid + (b.pull === 'ridge' ? 2.4 : 0)), `${what} is ${furthest(mesh, 2)} mm high`));
    },
    'no part of a pull faces down, so none needs supports': () => {
      each(lids, (b, mesh, what) => {
        const down = facesOf(mesh).filter(f => f.facing[2] < -1e-6 && !f.corners.every(c => near(c[2], 0))), area = pullArea(b);
        ok(!area || !down.some(f => f.corners.some(within(area))), what);
        ok(down.every(f => f.facing[2] > -0.6), `${what} leans too far`); // the springs lean with the rims of the box
      });
    },
    'a hollow is as deep as a thumb needs, and leaves 0.8 mm of lid beneath it': () => {
      each(hollows, (b, mesh, what) => {
        const floor = Math.min(...facesOf(mesh).filter(f => f.facing[2] > 0.5).flatMap(f => f.corners.map(c => c[2])));
        ok(floor > 0.799 && b.lid - floor > 1.599 && b.lid - floor < 4.001, `${what} has its floor at ${floor} mm`);
      });
      same(PULLS.map(leastLid), [0, 2.4, 2.4, 0]);
    },
    'a pull has something steep to pull on, that faces away from the front': () => {
      each(lids.filter(b => b.pull !== 'none'), (b, mesh, what) => {
        const area = pullArea(b), [x0, , x1] = area, across = f => f.corners.map(c => c[0]), [low, high] = b.pull === 'ridge' ? [b.lid, b.lid + 1.2] : [b.lid - 1.6, b.lid];
        const grips = facesOf(mesh).filter(f => f.facing[1] > 0.95 && f.corners.every(within(area)));
        // How much of its width has it, halfway up, looked at every tenth of a mm.
        const middle = (low + high) / 2, crossing = grips.filter(f => { const up = f.corners.map(c => c[2]); return Math.min(...up) < middle && Math.max(...up) > middle; });
        const found = Array.from({ length: Math.ceil((x1 - x0) * 10) }, (_, i) => x0 + i / 10 + 0.05).filter(x => crossing.some(f => Math.min(...across(f)) <= x && Math.max(...across(f)) >= x));
        ok(found.length > 70, `${what} has ${found.length / 10} mm to pull on`);
      });
    },
    'the front notch is open at the front, but too narrow for a finger to slip out': () => {
      each(hollows, (b, mesh, what) => {
        // The corners along its top front edge: the ends, and either side of an opening.
        const edge = [...new Set(facesOf(mesh).flatMap(f => f.corners).filter(c => near(c[1], 0) && near(c[2], b.lid)).map(c => c[0]))].sort((a, b) => a - b);
        same(edge.length, b.pull === 'notch' ? 4 : 2, what);
        if (b.pull === 'notch') ok(edge[2] - edge[1] > 8 && edge[2] - edge[1] < 14, `${what} is open for ${edge[2] - edge[1]} mm`);
      });
    },
    'a pull has no triangles that are only a line, which some slicers trip over': () => {
      each(lids.filter(b => pullArea(b)), (b, mesh, what) => {
        const lines = facesOf(mesh).filter(f => f.area < 1e-4 && f.corners.every(within(pullArea(b))));
        ok(!lines.length, `${what} has ${lines.length}`);
      });
    },
    'a pull stays within the area it is said to take up, and that is on the lid': () => {
      each(lids, (b, mesh, what) => {
        const area = pullArea(b), tops = facesOf(mesh).filter(f => f.facing[2] > 0.9).flatMap(f => f.corners).filter(c => !near(c[2], b.lid));
        same(!area, b.pull === 'none');
        if (!area) { same(tops, []); return; }
        ok(area.every((v, i) => i === 1 ? v >= 0 : v > 5) && furthest(mesh, 0) - area[2] > 5 && furthest(mesh, 1) - area[3] > 5, `${what} takes up ${area}`); // clear of the springs
        ok(tops.length && tops.every(within(area)), `${what} is outside ${area}`);
      });
    },
    'the room for text in the middle of the lid is clear of the pull': () => {
      each(lids, (b, mesh, what) => {
        const area = pullArea(b);
        ok(near((furthest(mesh, 1) - lidRoom(b).height) / 2, area ? area[3] + 2 : 5), `${what} has room for ${lidRoom(b).height} mm of text`);
      });
      same(PULLS.map(pull => Math.round(lidRoom(boxOf({ lid: 3, pull })).height * 10) / 10), [53.9, 41.9, 41.9, 67.9]); // with the ridge, as it always was
    },
    'text makes no difference to the pull': () => {
      for (const pull of PULLS) for (const text of [RAISED, INSET]) {
        const b = boxOf({ lid: 3, pull }), [plain, written] = [b, { ...b, ...text }].map(b => {
          const area = pullArea(b);
          return area && facesOf(make(b).lid).flatMap(f => f.corners).filter(within(area, -0.1));
        });
        const measure = list => list && [Math.min(...list.map(c => c[2])), Math.max(...list.map(c => c[2]))].map(v => Math.round(v * 1e3));
        same(measure(plain), measure(written), pull);
      }
    },
    'the small lid of the fit test has the same pull, so that it can be tried': () => {
      for (const pull of PULLS) {
        const heights = new Set(make(boxOf({ lid: 3, pull })).fitTest.positions.filter((_, i) => i % 3 === 2).map(v => Math.round(v * 1e3)));
        same([heights.has(5400), heights.has(800)], [pull === 'ridge', HOLLOW.includes(pull)], pull);
      }
    },
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
