// The check of the sliding lid, run by check.mjs: that each pull prints without
// supports, gives a finger something to pull on, leaves enough lid beneath it and stays
// within the area it is said to take up, and that text and patterns keep clear of it, of
// each other and of all that slides and clicks. The same goes for a picture on the lid, whose
// levels must also be at their heights. It is given the maker's own functions and says what
// is wrong, if anything.
import { deepStrictEqual as same, ok } from 'node:assert';

export function checkLids({ make, makeLid, drawnLid, lidRoom, pictureRoom, pullArea, leastLid, boxOf, withPicture, RAISED, INSET, styles }) {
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
  // ---------- a pattern on the lid ----------
  const patterned = (changes, more) => boxOf({ lid: 3, width: 90, depth: 60, ...changes, lidPattern: { style: 'bricks', size: 12, line: 1.6, depth: 0.6, ...more } }), TALL = 0.6;
  const PATTERNED = [
    ...styles.map(style => patterned({}, { style })),
    ...boxes.flatMap(changes => PULLS.map(pull => patterned({ ...changes, pull }, changes.width ? { size: 4, line: 0.8 } : {}))),
    ...PULLS.flatMap(pull => [RAISED, INSET].map(text => patterned({ pull, ...text }))),
  ];
  // The corners of a mesh, one of each, by a number that says where it is to a thousandth of a mm.
  function cornersOf({ positions: p }) {
    const found = new Map(), whole = v => Math.round(v * 1e3) + 1e4;
    for (let i = 0; i < p.length; i += 3) { const key = (whole(p[i]) * 2 ** 19 + whole(p[i + 1])) * 2 ** 14 + whole(p[i + 2]) - 1e4; if (!found.has(key)) found.set(key, [p[i], p[i + 1], p[i + 2]]); }
    return found;
  }
  const made = new Map(PATTERNED.map(b => { const { box, lid } = make(b); return [b, { box, lid, corners: cornersOf(lid) }]; }));
  const about = b => `${b.lidPattern.style} on a lid of ${b.width} × ${b.depth} mm with ${b.pull}${b.text ? `, text ${b.text.depth} mm` : ''}`;
  // The extent of the text in the middle of the lid, with `by` mm round it.
  const textArea = (b, [W, L], by = 0) => { const { map, W: w, H: h, mm } = b.letters, on = Array.from(map.keys()).filter(i => map[i]), xs = on.map(i => i % w), ys = on.map(i => Math.floor(i / w)), ends = (list, most, step) => list.reduce(([a, z], v) => [Math.min(a, v), Math.max(z, v + step)], [most, 0]);
    const [x0, x1] = ends(xs, w, 1), [y0, y1] = ends(ys, h, 1), left = (W - w * mm) / 2, front = (L - h * mm) / 2; return [left + x0 * mm - by, front + y0 * mm - by, left + x1 * mm + by, front + y1 * mm + by]; };
  Object.assign(tests, {
    'a pattern adds nothing to the edges, the underside, the springs or the pull of the lid': () => {
      for (const [b, { lid: mesh, corners }] of made) {
        const bare = cornersOf(make({ ...b, lidPattern: null, letters: null }).lid), added = [...corners].filter(([key]) => !bare.delete(key)).map(([, c]) => c);
        same([bare.size, added.every(([, , z]) => z > b.lid - 1e-3 && z < b.lid + TALL + 1e-3)], [0, true], about(b));
        const width = b.width - 2 * 1.8 - 2 * b.gap, deep = furthest(mesh, 1), area = pullArea(b); // 1.8 is the rim of the box
        ok(added.length > 20 && added.every(within([4.9, 4.9, width - 4.9, deep - 4.9])), `${about(b)} comes too near its edges`); // the slits of the springs end 3.1 mm from them
        // A ridge has corners at the height of the pattern too, which are on its own slopes.
        ok(!area || !added.some(c => within([area[0] - 1.9, 0, area[2] + 1.9, area[3] + 1.9])(c) && !within(area)(c)), `${about(b)} comes too near the pull`);
      }
    },
    'shut, half open and all the way, a pattern is clear of the box': () => {
      for (const [b, { box, lid, corners }] of made) {
        const [x, y, z] = lid.at, top = furthest(box, 2), raised = [...corners.values()].filter(c => c[2] > b.lid + 0.1);
        ok(raised.every(c => c[2] + z > top + 0.1), about(b)); // it is above all of the box
        // Even so it is well inside of the rims, that lean over the lid by up to 1.2 mm.
        const rims = [...cornersOf(box).values()].filter(c => c[2] > z + 0.1), inner = Math.max(...rims.filter(c => c[0] < b.width / 2).map(c => c[0])), back = Math.min(...rims.filter(c => c[1] > b.depth / 2 && c[0] > inner + 0.1 && c[0] < b.width - inner - 0.1).map(c => c[1]));
        const least = 1.2 + b.gap, clear = out => raised.every(([u, v]) => u + x - inner > least && b.width - inner - u - x > least && back - v - y + out > least);
        for (const out of [0, 0.5, 1]) ok(clear(out * b.depth), `${about(b)} is too near the rims, which end at ${inner} and ${back}`);
      }
    },
    'text on a patterned lid has 3 mm of clear lid or smooth panel round it, and is as it is on a plain one': () => {
      const tops = (mesh, height) => facesOf(mesh).filter(f => f.facing[2] > 0.9 && f.corners.every(c => near(c[2], height))), sum = list => list.reduce((n, f) => n + f.area, 0);
      for (const [b, { lid: mesh, corners }] of made) {
        if (!b.text) continue;
        const plain = make({ ...b, lidPattern: null }).lid, size = [b.width - 2 * 1.8 - 2 * b.gap, furthest(mesh, 1)], near3 = within(textArea(b, size, 2.95)), text = within(textArea(b, size, 0.05)), inset = b.text.depth < 0;
        const around = [...corners.values()].filter(near3); ok(around.length > 50 && around.every(text), `${about(b)} has something beside its text`);
        // Its letters cover as much as on the plain lid. In a panel they are holes in it, down to the lid.
        const letters = sum(tops(mesh, inset ? b.lid : b.lid + TALL).filter(f => f.corners.every(text))), wanted = sum(tops(plain, b.lid + b.text.depth).filter(f => f.corners.every(text)));
        ok(Math.abs(letters / wanted - 1) < 0.01, `${about(b)} has ${letters} mm² of letters, and not ${wanted}`);
      }
    },
    'a panel for inset text has room round the text for all of its edge': () => {
      for (const b of PATTERNED) {
        const text = depth => lidRoom({ ...b, text: { depth } }), plain = lidRoom({ ...b, lidPattern: null, text: { depth: -1 } });
        same([text(1), plain].map(r => Math.round(r.width * 10)), Array(2).fill(Math.round(text(-1).width * 10) + 60)); same(Math.round((plain.height - text(-1).height) * 10), 60); same(text(1), plain);
      }
    },
    'the fit test has the same lid, whether the real one has a pattern or not': () => {
      for (const pull of PULLS) same(make(patterned({ pull })).fitTest.positions, make(boxOf({ lid: 3, pull })).fitTest.positions, pull);
    },
  });
  // ---------- a picture on the lid ----------
  const PICTURED = boxes.flatMap(changes => PULLS.map((pull, i) => withPicture(boxOf({ lid: 3, width: 60, depth: 55, ...changes, ...changes.depth && { depth: 57 }, pull, colours: 2 + i, lidPicture: { step: 0.6 } })))).map(b => [b, makeLid(b)]);
  const pictured = b => `a picture of ${b.colours} colours on a lid of ${b.width} × ${b.depth} mm with ${b.pull}`;
  Object.assign(tests, {
    'a picture adds nothing to the edges, the underside, the springs or the pull of the lid': () => {
      for (const [b, mesh] of PICTURED) {
        const before = cornersOf(makeLid({ ...b, lidPicture: null })), added = [...cornersOf(mesh)].filter(([key]) => !before.delete(key)).map(([, c]) => c), { x, y, width, height } = pictureRoom(b), room = [x, y, x + width, y + height], area = pullArea(b), size = [b.width - 2 * 1.8 - 2 * b.gap, furthest(mesh, 1)];
        same([mesh.open, mesh.forced, before.size], [0, 0, 0], pictured(b)); ok(added.length > 20 && added.every(c => within(room)(c) && c[2] > b.lid - 1e-3 || area && within(area)(c)), `${pictured(b)} goes outside its room`); // a ridge has corners at the heights of the picture too
        ok(x > 4.9 && y > 4.9 && size[0] - room[2] > 4.9 && size[1] - room[3] > 4.9 && (area ? near(y - area[3], 10) : near(y, 5)), `${pictured(b)} has room up to ${room}, too near something`); // room for a finger behind any pull
      }
    },
    'each filament of a picture on the lid is a step above the last, from the top of the lid, and the right way round': () => {
      for (const [b, mesh] of PICTURED) {
        const { map, W, H, levels } = b.picture, { x, y, width, height } = pictureRoom(b), all = facesOf(mesh).filter(f => f.facing[2] > 0.99), up = n => b.lid + n * 0.6;
        same(levels.length, b.colours); levels.forEach((l, n) => ok(near(l.to, up(n)) && near(l.from, n ? up(n - 1) : 0) && near(l.from / 0.2, Math.round(l.from / 0.2)), `${pictured(b)} changes at ${l.from}`));
        // A coarse grid over the picture, whose first row is at the back.
        let off = 0, seen = 0;
        for (let j = 3; j < H; j += 31) for (let i = 5; i < W; i += 43) {
          const [u, v] = [x + (i + 0.5) / W * width, y + height - (j + 0.5) / H * height], top = all.find(({ corners: [p, q, r] }) => [[p, q], [q, r], [r, p]].every(([s, t]) => (t[0] - s[0]) * (v - s[1]) - (t[1] - s[1]) * (u - s[0]) >= 0));
          seen++; if (!top || !near(top.corners[0][2], up(map[j * W + i]))) off++;
        }
        ok(off < seen * 0.02, `${pictured(b)} has ${off} of ${seen} points at the wrong height`); // those on an outline
      }
    },
    // One face with thousands of holes takes the engine a minute to cut into triangles, or
    // goes wrong. So whatever is the ground here, the lid itself or a filament on it, must be
    // cut up. This looks at the map that the engine is given, at how far one number goes on.
    'a picture with many small dots is divided into tiles, on the bare lid as on every level': () => {
      const [W, H] = [700, 500];
      const longest = (lines, dots, at) => { let most = 0; for (let k = 0; k < lines; k++) for (let i = 0, run = 0; i < dots; i++) { run = i && at(k, i) === at(k, i - 1) ? run + 1 : 1; most = Math.max(most, run); } return most; };
      for (const ground of [0, 1, 2]) {
        const map = Uint8Array.from({ length: W * H }, (_, i) => i % W % 10 > 6 && Math.floor(i / W) % 10 > 6 ? (ground + 1) % 3 : ground), b = boxOf({ lid: 3, width: 90, depth: 70, pull: 'none', lidPicture: { step: 0.6 }, picture: { map, W, H, levels: [0, 1, 2] } });
        const { art } = drawnLid(b), runs = [longest(H, W, (y, x) => art.map[y * W + x]), longest(W, H, (x, y) => art.map[y * W + x])], numbers = [...new Set(art.map)];
        ok(runs.every(run => run <= 64), `one number goes on for ${runs} dots where the ground is level ${ground}`);
        same([...new Set(numbers.map(n => art.heights[n].toFixed(1)))].sort(), [ground, (ground + 1) % 3].map(n => (3 + n * 0.6).toFixed(1)).sort());
      }
    },
    'a lid made by itself is the one made with the other parts, and the fit test has no picture': () => {
      for (const [b, mesh] of PICTURED.slice(0, 2)) { const parts = make(b); same(mesh, parts.lid); same(parts.fitTest.positions, make({ ...b, lidPicture: null }).fitTest.positions); }
    },
  });
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
