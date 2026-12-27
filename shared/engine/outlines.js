// Follows the edges between the areas of a bitmap, once for both sides of each, and leaves out the
// points that are not needed.
function engineOutlines() {
  // Every border between two areas is traced once and used by both, so the
  // pieces always fit. Rows here run bottom to top.
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  function trace(levels, W, H, tolerance, square, pin) {
    const at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? -1 : levels[y * W + x];
    const left = (x, y, d) => d === 0 ? [x, y] : d === 1 ? [x - 1, y] : d === 2 ? [x - 1, y - 1] : [x, y - 1];
    const right = (x, y, d) => d === 0 ? [x, y - 1] : d === 1 ? [x, y] : d === 2 ? [x - 1, y] : [x - 1, y - 1];
    const edge = (x, y, d) => at(...left(x, y, d)) !== at(...right(x, y, d));
    const S = W + 1, seen = new Uint8Array(S * (H + 1) * 4);
    const points = [], corner = new Map(), arcs = [], starts = new Map();
    const node = (x, y) => { const k = y * S + x; if (!corner.has(k)) corner.set(k, points.push([x, y]) - 1); return corner.get(k); };

    function follow(x, y, d, closed) {
      const sx = x, sy = y, first = d, path = [[x, y]];
      let last = d;
      for (;;) {
        seen[(y * S + x) * 4 + d] = 1;
        x += DX[d]; y += DY[d];
        seen[(y * S + x) * 4 + (d + 2) % 4] = 1;
        path.push([x, y]); last = d;
        const ways = [0, 1, 2, 3].filter(e => e !== (d + 2) % 4 && edge(x, y, e));
        if (closed ? x === sx && y === sy : ways.length !== 1) break;
        d = ways[0];
      }
      const l = left(sx, sy, first), outer = square || at(...l) < 0 || at(...right(sx, sy, first)) < 0;
      // Midpoints of pixel edges round the steps off; the plate's rim stays square.
      const mids = outer ? path.slice(1, -1) : path.slice(1).map((p, i) => [(p[0] + path[i][0]) / 2, (p[1] + path[i][1]) / 2]);
      const ends = closed && !outer ? [mids[0], mids[0]] : [path[0], path[path.length - 1]];
      const turns = (p, i) => !i || i === path.length - 1 || path[i + 1][0] - p[0] !== p[0] - path[i - 1][0] || path[i + 1][1] - p[1] !== p[1] - path[i - 1][1];
      const line = pin ? path.filter((p, i) => turns(p, i) || pin(p)) : simplify([ends[0], ...(closed && !outer ? mids.slice(1) : mids), ends[1]], outer ? 0.01 : tolerance, closed);
      let ids;
      if (closed) { ids = line.slice(0, -1).map(p => points.push(p) - 1); ids.push(ids[0]); }
      else ids = line.map((p, i) => i === 0 ? node(sx, sy) : i === line.length - 1 ? node(x, y) : points.push(p) - 1);
      const n = arcs.push({ ids, left: l, right: right(sx, sy, first), closed, end: [x, y, last], start: [sx, sy, first] }) - 1;
      if (!closed) { starts.set((sy * S + sx) * 4 + first, [n, 1]); starts.set((y * S + x) * 4 + (last + 2) % 4, [n, -1]); }
    }
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
      const ways = [0, 1, 2, 3].filter(d => edge(x, y, d));
      if (ways.length > 2) for (const d of ways) if (!seen[(y * S + x) * 4 + d]) follow(x, y, d, false);
    }
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) if (!seen[(y * S + x) * 4] && edge(x, y, 0)) follow(x, y, 0, true);

    // Join the borders into closed loops, each with its own area on the left.
    const loops = [], used = new Set();
    const reach = (x, y, d) => [(d + 1) % 4, d, (d + 3) % 4].find(e => edge(x, y, e));
    arcs.forEach((arc, n) => {
      for (const way of [1, -1]) {
        if (used.has(n * way || way * 1e9)) continue;
        const cell = way > 0 ? arc.left : arc.right, ids = [];
        let [m, w] = [n, way];
        do {
          used.add(m * w || w * 1e9);
          const a = arcs[m], run = w > 0 ? a.ids : [...a.ids].reverse();
          for (let i = 0; i < run.length - 1; i++) ids.push(run[i]);
          if (a.closed) break;
          const [x, y, d] = w > 0 ? a.end : [a.start[0], a.start[1], (a.start[2] + 2) % 4];
          [m, w] = starts.get((y * S + x) * 4 + reach(x, y, d));
        } while (m !== n || w !== way);
        loops.push({ ids, cell });
      }
    });
    return { points, arcs, loops };
  }
  // Douglas-Peucker: drops points that stray less than `eps` from a straight run.
  function simplify(line, eps, closed) {
    if (eps <= 0 || line.length < 4) return line;
    const keep = new Uint8Array(line.length), stack = [];
    keep[0] = keep[line.length - 1] = 1;
    if (closed) {
      let far = 0, at = 1;
      line.forEach((p, i) => { const d = (p[0] - line[0][0]) ** 2 + (p[1] - line[0][1]) ** 2; if (d > far) { far = d; at = i; } });
      keep[at] = 1; stack.push([0, at], [at, line.length - 1]);
    } else stack.push([0, line.length - 1]);
    while (stack.length) {
      const [a, b] = stack.pop(), p = line[a], q = line[b], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
      let worst = eps, at = -1;
      for (let i = a + 1; i < b; i++) {
        const r = line[i], off = len ? Math.abs(dy * (r[0] - p[0]) - dx * (r[1] - p[1])) / len : Math.hypot(r[0] - p[0], r[1] - p[1]);
        if (off > worst) { worst = off; at = i; }
      }
      if (at > 0) { keep[at] = 1; stack.push([a, at], [at, b]); }
    }
    const out = line.filter((_, i) => keep[i]);
    return closed && out.length < 4 ? line : out;
  }

  return { trace };
}
