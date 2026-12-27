// Builds a closed mesh from a map of levels, by its outlines and their triangles, with pockets in its
// underside, a relief on its walls and a finer map stamped on its top. It counts the edges that stay
// open and the fills that had to be forced.
function engineMesh({ trace, regions, fill }) {
  // `up` holds a level for every cell, bottom row first, or -1 where there is
  // nothing. `place` turns cell corners into millimetres. A pocket is a round hole
  // [x, y, radius] in the underside, for a magnet or a foot. `pin` picks corners to keep
  // on straight edges, `bend` moves finished corners to make slopes and dents, and
  // a relief replaces one flat outside wall with a patterned one. `art` is a finer map
  // of numbers, laid with its corner `at` a point on the largest face of a level. Its
  // `levels` has the level that each number is raised or sunk to, and first that of the
  // face itself, for 0. All along its edge the map is 0.
  // `bend` must give the same place for the same corner every time, as answers are kept.
  function buildMesh(up, W, H, { tops, place, square, pin, bend, reliefs = [], pockets = [], pocketDepth = 0, art }, tolerance) {
    const { points, arcs, loops } = trace(up, W, H, tolerance, square, pin);
    points.forEach((p, i) => { points[i] = place(p); });
    const stamp = art && trace(art.map, art.W, art.H, tolerance), first = points.length;
    if (stamp) for (const [x, y] of stamp.points) points.push([art.at[0] + x * art.mm, art.at[1] + y * art.mm]);
    const { id: region } = regions(up, W, H);
    const holes = pockets.map(([cx, cy, r]) => Array.from({ length: 64 }, (_, i) => {
      const a = i / 32 * Math.PI;
      return points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]) - 1;
    }));
    const heights = [0, ...tops, pocketDepth]; // heights[n + 1] is the top of level n
    const POCKET = heights.length - 1, Z = heights.length, tris = [];
    const tri = (a, az, b, bz, c, cz) => tris.push(a * Z + az, b * Z + bz, c * Z + cz);
    const level = ([x, y]) => x < 0 || y < 0 || x >= W || y >= H ? -1 : up[y * W + x];

    // Flat faces are cut into triangles where their corners end up.
    const bent = [], lie = z => bend ? bent[z] ||= points.map(p => bend([...p, heights[z]])) : points;
    const faces = new Map(), signed = ids => ids.reduce((s, id, i) => { const p = points[id], q = points[ids[(i + 1) % ids.length]]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    const rims = [];
    let forced = 0;
    const collect = (r, l, ids) => {
      if (!faces.has(r)) faces.set(r, { level: l, outer: null, holes: [], size: -Infinity });
      const f = faces.get(r), s = signed(ids);
      if (s > f.size) { if (f.outer) f.holes.push(f.outer); f.outer = ids; f.size = s; } else f.holes.push(ids);
    };
    for (const { ids, cell } of loops) {
      const l = level(cell);
      if (l < 0) rims.push([...ids].reverse()); else collect(region[cell[1] * W + cell[0]], l, ids);
    }
    const walls = arcs.map(arc => [arc.ids, level(arc.left) + 1, level(arc.right) + 1]);
    if (stamp) {
      const ground = [...faces.values()].filter(f => f.level === art.levels[0]).reduce((a, b) => b.size > a.size ? b : a);
      const { id } = regions(art.map, art.W, art.H), own = ids => ids.map(i => i + first);
      const within = ([x, y]) => x >= 0 && y >= 0 && x < art.W && y < art.H, on = ([x, y]) => art.levels[art.map[y * art.W + x]];
      for (const { ids, cell } of stamp.loops) if (within(cell)) collect('art' + id[cell[1] * art.W + cell[0]], on(cell), own(ids));
      for (const a of stamp.arcs) if (within(a.left) && within(a.right)) walls.push([own(a.ids), on(a.left) + 1, on(a.right) + 1]);
      ground.holes.push(...faces.get('art' + id[0]).holes); // the blank round the art is the face itself
      faces.delete('art' + id[0]);
    }
    for (const f of faces.values()) if (f.outer.length > 2) forced += fill(f.outer, f.holes, lie(f.level + 1), (a, b, c) => tri(a, f.level + 1, b, f.level + 1, c, f.level + 1));
    const rim = rims.reduce((a, b) => signed(b) > signed(a) ? b : a);
    forced += fill(rim, [...rims.filter(r => r !== rim), ...holes.map(p => [...p].reverse())], lie(0), (a, b, c) => tri(c, 0, b, 0, a, 0));
    for (const c of holes) c.forEach((p, i) => {
      const q = c[(i + 1) % 64];
      tri(q, 0, p, 0, p, POCKET); tri(q, 0, p, POCKET, q, POCKET);
      if (i > 0 && i < 63) tri(c[0], POCKET, q, POCKET, p, POCKET);
    });
    const skipped = reliefs.map(() => new Set()); // edges round each wall left out
    for (let [ids, a, b] of walls) {
      if (a < b) { [a, b] = [b, a]; ids = [...ids].reverse(); }
      for (let i = 0; i < ids.length - 1; i++) {
        const [p, q] = [ids[i], ids[i + 1]], edges = skipped[reliefs.findIndex(r => r.covers(points[p], points[q]))];
        for (let z = b; z < a; z++) {
          if (!edges) { tri(p, z, q, z, q, z + 1); tri(p, z, q, z + 1, p, z + 1); continue; }
          const round = [p * Z + z, q * Z + z, q * Z + z + 1, p * Z + z + 1];
          round.forEach((u, k) => { const v = round[(k + 1) % 4]; if (!edges.delete(v + ',' + u)) edges.add(u + ',' + v); });
        }
      }
    }
    const base = points.length * Z, extra = [];
    const corner = v => {
      if (v >= base) return extra[v - base];
      const p = [...points[Math.floor(v / Z)], heights[v % Z]];
      return bend ? bend(p) : p;
    };
    reliefs.forEach((r, n) => { forced += addRelief(r, skipped[n], corner, p => base + extra.push(p) - 1, tris); });
    // Watertight means every edge is used equally often in each direction.
    const N = base + extra.length, open = new Map();
    for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) {
      const u = tris[i + k], v = tris[i + (k + 1) % 3], key = u < v ? u * N + v : v * N + u;
      const n = (open.get(key) || 0) + (u < v ? 1 : -1);
      if (n) open.set(key, n); else open.delete(key);
    }
    const positions = new Float32Array(tris.length * 3);
    let volume = 0;
    tris.forEach((v, i) => {
      const p = corner(v);
      positions[i * 3] = p[0]; positions[i * 3 + 1] = p[1]; positions[i * 3 + 2] = p[2];
    });
    for (let i = 0; i < positions.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.subarray(i, i + 9);
      volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    }
    return { positions, open: open.size, forced, volume };
  }

  // Fills in a wall left out by buildMesh: a fine grid that follows the pattern,
  // and a flat border joining the grid to the edges of the wall. `tall` says how many
  // squares high the grid is in each column of it, as a wall may have a notch in its top.
  function addRelief({ local, world, us, zs, depth, tall }, edges, corner, add, tris) {
    const next = new Map([...edges].map(e => e.split(',').map(Number))), start = next.keys().next().value;
    const ids = [], flat = [], outline = [], holes = [], cols = us.length, rows = zs.length;
    const put = (id, u, z) => { ids.push(id); return flat.push([u, z]) - 1; };
    let at = start;
    do { outline.push(put(at, ...local(corner(at)))); at = next.get(at); } while (at !== start);
    const has = (i, j) => i >= 0 && j >= 0 && j < tall[i], rim = (i, j) => !(has(i - 1, j - 1) && has(i, j - 1) && has(i - 1, j) && has(i, j));
    const d = new Float32Array(cols * rows), grid = new Int32Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const n = j * cols + i;
      d[n] = rim(i, j) ? 0 : depth(us[i], zs[j]);
      grid[n] = add(world(us[i], zs[j], d[n]));
    }
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      if (!has(i, j)) continue;
      const n = j * cols + i, [a, b, c, e] = [n, n + 1, n + cols + 1, n + cols];
      // Cut each square along whichever diagonal bends less.
      if (Math.abs(d[a] - d[c]) <= Math.abs(d[b] - d[e])) tris.push(grid[a], grid[b], grid[c], grid[a], grid[c], grid[e]);
      else tris.push(grid[a], grid[b], grid[e], grid[b], grid[c], grid[e]);
    }
    // Round each piece of the grid: up its left side, along the top, down and back.
    for (let i = 0; i < cols - 1; i++) {
      if (!tall[i]) continue;
      const hole = [], edge = (i, j) => hole.push(put(grid[j * cols + i], us[i], zs[j])), first = i;
      let j = 0;
      for (; tall[i]; i++) {
        for (; j < tall[i]; j++) edge(i, j);
        for (; j > tall[i]; j--) edge(i, j);
        edge(i, j);
      }
      for (; j > 0; j--) edge(i, j);
      for (let k = i; k > first; k--) edge(k, 0);
      holes.push(hole);
    }
    return fill(outline, holes, flat, (a, b, c) => tris.push(ids[a], ids[b], ids[c]), tall.some(n => n < rows - 1) ? 1e-4 : 0);
  }

  return { buildMesh };
}
