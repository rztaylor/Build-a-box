// Turns rectangles, each with a height, into a solid part.
function engineSolids({ buildMesh, joinCorners }) {
  // The same map with a row of zeros all round it, unless it has that already.
  function withEdge(art) {
    const { map, W, H, mm, at } = art;
    if (!map.some((n, i) => n && (i < W || i >= W * (H - 1) || i % W === 0 || i % W === W - 1))) return art;
    const wide = W + 2, out = new Uint8Array(wide * (H + 2));
    for (let y = 0; y < H; y++) out.set(map.subarray(y * W, (y + 1) * W), (y + 1) * wide + 1);
    return { ...art, map: out, W: wide, H: H + 2, at: at.map(v => v - mm) };
  }
  // Rectangles [x0, y0, x1, y1, height] are laid down in order, later ones
  // replacing earlier ones. A height of 0 cuts right through. `levels` and `pins`
  // are extra heights and points to have corners at, ready for `bend` to move.
  // `art` is a map of numbers, front row first, to stamp on a flat top: `heights` has the
  // height of each number, and that of 0 is the top itself, the largest there is at that
  // height. `mm` is the size of a dot, and `at` where the map's front left corner goes. The
  // numbers must go up with their heights, or down, but several in a row may share one.
  // `pockets` are cut into the underside, `pocketDepth` deep.
  const tidy = v => Math.round(v * 1e4) / 1e4;
  function solid(rects, { levels = [], pins = [], bend, reliefs, art, pockets, pocketDepth } = {}) {
    const sorted = list => [...new Set(list.map(tidy))].sort((a, b) => a - b);
    const xs = sorted([...rects.flatMap(r => [r[0], r[2]]), ...pins.map(p => p[0])]), ys = sorted([...rects.flatMap(r => [r[1], r[3]]), ...pins.map(p => p[1])]);
    const tops = sorted([...rects.map(r => r[4]), ...levels, ...art ? art.heights : []]).filter(h => h > 0);
    const W = xs.length - 1, H = ys.length - 1, up = new Int16Array(W * H).fill(-1);
    for (const [x0, y0, x1, y1, h] of rects) {
      const [a, b, c, d] = [xs.indexOf(tidy(x0)), xs.indexOf(tidy(x1)), ys.indexOf(tidy(y0)), ys.indexOf(tidy(y1))], l = tops.indexOf(tidy(h));
      for (let y = c; y < d; y++) up.fill(l, y * W + a, y * W + b);
    }
    const kept = new Set(pins.map(p => xs.indexOf(tidy(p[0])) + ',' + ys.indexOf(tidy(p[1]))));
    const options = { tops, square: true, bend, reliefs, pockets, pocketDepth, pin: pins.length ? p => kept.has(p.join()) : null, place: ([x, y]) => [xs[x], ys[y]] };
    if (!art) return buildMesh(up, W, H, options, 0);
    const edged = withEdge(art);
    options.art = { ...edged, map: joinCorners(edged.map, edged.W, edged.H), levels: art.heights.map(h => tops.indexOf(tidy(h))) };
    let mesh;
    for (const tolerance of [0.45, 0.2, 0]) { // simpler outlines first, exact ones if they clash
      mesh = buildMesh(up, W, H, options, tolerance);
      if (!mesh.open && !mesh.forced) break;
    }
    return mesh;
  }

  return { solid };
}
