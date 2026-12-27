// What the parts are drawn with: turning what is worked out for the front wall to the other
// three, points along curves, slopes between outlines, round holes, and telling which loose
// parts are equal. It knows nothing of the box or its settings.
function makeShapes() {
  const { abs, min, max, sqrt, sin, cos, PI } = Math;
  const close = (a, b) => abs(a - b) < 1e-3;
  const tidy = v => Math.round(v * 1e4) / 1e4; // as solid does it, so that a point is found again
  // Every wall is worked out as if it were the front one and then turned into
  // place: u runs left to right along it, and v is below zero outside the box.
  const SIDES = ['front', 'right', 'back', 'left']; // each one's right-hand end meets the next
  function onSide({ width: W, depth: D }, side) {
    return {
      front: { run: W, out: (u, v) => [u, v], into: (x, y) => [x, y] },
      right: { run: D, out: (u, v) => [W - v, u], into: (x, y) => [y, W - x] },
      back: { run: W, out: (u, v) => [W - u, D - v], into: (x, y) => [W - x, D - y] },
      left: { run: D, out: (u, v) => [v, D - u], into: (x, y) => [D - y, x] },
    }[side];
  }
  // A rectangle that goes from u0 to u1 along x or y, and from v0 to v1 across.
  const lying = (along, u0, v0, u1, v1) => along === 'x' ? [u0, v0, u1, v1] : [v0, u0, v1, u1];
  // Loose parts, equal ones once, also if one is the other turned half round. Each comes
  // with its `id`, its `shape`, all its sizes as it is, `own`, and turned round, `back`, and
  // where it goes: its lowest corner, `at`, and which way it runs, `along`. What comes out
  // has the `id` and `shape` of the first and the `places` of all of them, each with whether
  // it is `turned` round there.
  function alike(all) {
    const kinds = [], same = (a, b) => Array.isArray(a) ? a.length === b.length && a.every((v, i) => same(v, b[i])) : abs(a - b) < 2e-3; // as columns that are a third of something differ by that much
    for (const { id, shape, own, back, at, along } of all) {
      let turned = false, kind = kinds.find(k => same(k.own, own));
      if (!kind) { kind = kinds.find(k => same(k.own, back)); turned = !!kind; }
      if (!kind) kinds.push(kind = { id, shape, own, places: [] });
      kind.places.push({ at, along, turned });
    }
    return kinds;
  }
  // A bump that rises and falls along an edge: 1 in the middle, 0 at its ends.
  const bump = (d, flat, end) => max(0, min(1, (end - abs(d)) / (end - flat)));
  // ---------- curves and slopes ----------
  // Curves are made of outlines at several heights, each a list of points that goes
  // round to the left. A slope joins the outline `start` at height `from` to `end` at
  // height `to`, up or down, point by point. It is laid down as straight `edges`, which
  // are then moved, and those must not touch the edges of another slope.
  const arc = (x, y, rx, ry, start, end, steps) => Array.from({ length: steps + 1 }, (_, i) => { const a = (start + (end - start) * i / steps) * PI / 180; return [x + rx * cos(a), y + ry * sin(a)]; });
  // `count` points along straight edges, every corner among them.
  function along(corners, count) {
    const last = corners.length - 1, at = corners.map((_, i) => Math.round(i * (count - 1) / last));
    return corners.slice(1).flatMap(([x, y], i) => Array.from({ length: at[i + 1] - at[i] }, (_, k) => {
      const part = k / (at[i + 1] - at[i]), [x0, y0] = corners[i];
      return [x0 + (x - x0) * part, y0 + (y - y0) * part];
    })).concat([corners[last]]).map(p => p.map(tidy));
  }
  function sloped(slopes) {
    const moved = new Map(slopes.flatMap(({ edges, ...slope }) => edges.map((p, i) => [p.join(), { ...slope, i }])));
    return {
      pins: slopes.flatMap(s => s.edges),
      bend: ([x, y, h]) => {
        const p = moved.get(x + ',' + y);
        if (!p) return null;
        const part = max(0, min(1, (h - p.from) / (p.to - p.from))), [a, b] = [p.start[p.i], p.end[p.i]];
        return [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, h];
      },
    };
  }
  // Round holes right through a part, each [x, y, radius] and less than 0.02 mm from round:
  // a square is cut out, and its edge moved onto the circle.
  function roundHoles(all) {
    const square = ([x, y, r]) => [x - r, y - r, x + r, y + r];
    return {
      rects: all.map(hole => [...square(hole), 0]),
      ...sloped(all.map(hole => {
        const [x, y, r] = hole, [x0, y0, x1, y1] = square(hole), count = 4 * Math.ceil(PI / 4 * sqrt(r / 0.04)), circle = arc(x, y, r, r, -135, 225, count).slice(0, -1);
        return { edges: along([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], count + 1).slice(0, -1), start: circle, end: circle, from: 0, to: 1 };
      })),
    };
  }
  // Slopes one inside the other, down into a hollow or up over a ridge. `outline(n, by)`
  // is outline n of `count`, drawn in by a hair so that a level strip that cannot be
  // seen lies between two slopes, and `height(n)` is how high it is.
  function nested([x0, y0, x1, y1], count, outline, height) {
    const HAIR = 0.02, step = min(x1 - x0, y1 - y0) / 2 / count, rects = [], slopes = [];
    for (let n = 0; n < count; n++) {
      const e = n * step, [a, b, c, d] = [x0 + e, y0 + e, x1 - e, y1 - e], start = outline(n, n ? HAIR : 0);
      rects.push([a, b, c, d, height(n + 1)]);
      slopes.push({ edges: along([[a, b], [c, b], [c, d], [a, d], [a, b]], start.length + 1).slice(0, -1), start, end: outline(n + 1, 0), from: height(n), to: height(n + 1) });
    }
    return { rects, ...sloped(slopes) };
  }

  return { close, tidy, SIDES, onSide, lying, alike, bump, arc, along, sloped, roundHoles, nested };
}
