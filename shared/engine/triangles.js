// Fills an outline, with or without holes, with triangles.
function engineTriangles() {
  // Ear clipping. It never drops a point, even on a straight edge, because the
  // neighbouring piece uses the same points. Holes are bridged to the outline
  // the way Mapbox's earcut does it.
  const area = (p, q, r) => (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y); // negative turns left
  const same = (p, q) => p.x === q.x && p.y === q.y;
  const ROUNDING = 1e-9; // in mm²: an area that should be 0 comes out as less than this
  const inside = (ax, ay, bx, by, cx, cy, px, py, slack = 0) => (cx - px) * (ay - py) - (ax - px) * (cy - py) >= -slack
    && (ax - px) * (by - py) - (bx - px) * (ay - py) >= -slack && (bx - px) * (cy - py) - (cx - px) * (by - py) >= -slack;
  const opens = (a, b) => area(a.prev, a, a.next) < 0
    ? area(a, b, a.next) >= 0 && area(a, a.prev, b) >= 0
    : area(a, b, a.prev) < 0 || area(a, a.next, b) < 0;
  function ring(ids, points) {
    let last = null;
    for (const id of ids) {
      const p = { id, x: points[id][0], y: points[id][1], prev: null, next: null, gone: false };
      if (last) { p.prev = last; p.next = last.next; last.next.prev = p; last.next = p; } else { p.prev = p; p.next = p; }
      last = p;
    }
    return last.next;
  }
  // With some `slack`, a corner that lies on a bridge there is, but for rounding, counts as in the
  // way. Without it, the new bridge can go behind that corner and cross what is there.
  function bridgeTo(hole, outer, slack) {
    const hx = hole.x, hy = hole.y;
    let p = outer, qx = -Infinity, m = null;
    do {
      if (hy <= p.y && hy >= p.next.y && p.next.y !== p.y) {
        const x = p.x + (hy - p.y) * (p.next.x - p.x) / (p.next.y - p.y);
        if (x <= hx && x > qx) { qx = x; m = p.x < p.next.x ? p : p.next; if (x === hx) return m; }
      }
      p = p.next;
    } while (p !== outer);
    if (!m) return outer;
    const stop = m, mx = m.x, my = m.y;
    let least = Infinity;
    p = m;
    do {
      if (hx > p.x && p.x >= mx && inside(hy < my ? hx : qx, hy, mx, my, hy < my ? qx : hx, hy, p.x, p.y, slack)) {
        const slope = Math.abs(hy - p.y) / (hx - p.x);
        if (opens(p, hole) && (slope < least || slope === least && (p.x > m.x || p.x === m.x && area(m.prev, m, p.prev) < 0 && area(p.next, m, m.next) < 0))) { m = p; least = slope; }
      }
      p = p.next;
    } while (p !== stop);
    return m;
  }
  function split(a, b) { // joins a to b with a two-way bridge
    const a2 = { ...a }, b2 = { ...b }, an = a.next, bp = b.prev;
    a.next = b; b.prev = a; a2.next = an; an.prev = a2; b2.next = a2; a2.prev = b2; bp.next = b2; b2.prev = bp;
  }
  // An ear smaller than `least` waits until there is no other, as it is next to a line. If any had
  // to be forced, it is all done again with some slack for the bridges. That is not done at once,
  // so that whatever comes out right without it stays the same.
  function fill(outerIds, holes, points, emit, least = 0) {
    let cut, forced;
    for (const slack of [0, ROUNDING]) {
      cut = []; forced = clip(outerIds, holes, points, (...ids) => cut.push(ids), least, slack);
      if (!forced) break;
    }
    for (const ids of cut) emit(...ids);
    return forced;
  }
  function clip(outerIds, holes, points, emit, least, slack) {
    const outer = ring(outerIds, points);
    holes.map(ids => {
      const start = ring(ids, points);
      let p = start, low = start;
      do { if (p.x < low.x || p.x === low.x && p.y < low.y) low = p; p = p.next; } while (p !== start);
      return low;
    }).sort((a, b) => a.x - b.x || a.y - b.y).forEach(h => split(bridgeTo(h, outer, slack), h));

    const all = [];
    let p = outer, [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    do { all.push(p); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); p = p.next; } while (p !== outer);
    const size = Math.max((x1 - x0) / 200, (y1 - y0) / 200, Math.sqrt((x1 - x0) * (y1 - y0) / all.length) * 1.2, 1e-6);
    const cols = Math.floor((x1 - x0) / size) + 1, rows = Math.floor((y1 - y0) / size) + 1, grid = Array.from({ length: cols * rows }, () => []);
    for (const q of all) grid[Math.floor((q.y - y0) / size) * cols + Math.floor((q.x - x0) / size)].push(q);

    const isEar = b => {
      const a = b.prev, c = b.next;
      if (area(a, b, c) >= -least) return false;
      const gx0 = Math.floor((Math.min(a.x, b.x, c.x) - x0) / size), gx1 = Math.floor((Math.max(a.x, b.x, c.x) - x0) / size);
      const gy0 = Math.floor((Math.min(a.y, b.y, c.y) - y0) / size), gy1 = Math.floor((Math.max(a.y, b.y, c.y) - y0) / size);
      for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) for (const q of grid[gy * cols + gx]) {
        if (q.gone || q === a || q === b || q === c || !inside(a.x, a.y, b.x, b.y, c.x, c.y, q.x, q.y)) continue;
        if (same(q, a) || same(q, c)) continue;
        if (same(q, b)) { // a twin of the tip only matters if its path cuts through
          const cuts = r => area(b, c, r) < 0 && area(a, b, r) < 0;
          if (!cuts(q.prev) && !cuts(q.next)) continue;
          return false;
        }
        if (area(q.prev, q, q.next) >= 0) return false;
      }
      return true;
    };
    // A corner whose two sides lie on one line, so that the outline goes there and straight back.
    // There is nothing in it, so it can always be cut off, as a triangle without any width. That
    // waits until there is no ear left, as cutting it sooner would change the order of the rest.
    const isNeedle = b => { const a = b.prev, c = b.next; return Math.abs(area(a, b, c)) < ROUNDING && (a.x - b.x) * (c.x - b.x) + (a.y - b.y) * (c.y - b.y) > 0; };
    let left = all.length, ear = outer, misses = 0, forced = 0, needles = false;
    while (left > 2) {
      if (misses > left && least) { least = 0; misses = 0; }
      if (misses > left && !needles) { needles = true; misses = 0; }
      if (misses > left || isEar(ear) || needles && isNeedle(ear)) {
        if (misses > left) forced++;
        emit(ear.prev.id, ear.id, ear.next.id);
        ear.gone = true; ear.prev.next = ear.next; ear.next.prev = ear.prev;
        left--; misses = 0;
        ear = ear.next.next;
      } else { ear = ear.next; misses++; }
    }
    return forced;
  }

  return { fill };
}
