// The gallery of raised patterns for the box's walls and its lid. The page draws its
// little pictures from the same functions the box is built from, and also runs this
// whole function inside its Web Worker.
function makePatterns() {
  // Each gives the distance in mm from a point to the nearest raised part, or
  // less than zero inside one. (0, 0) is the middle of the wall or lid, `s` is the size
  // of one repeat and `w` the width of a line.
  const { abs, min, max, hypot, round, floor, sqrt, PI } = Math, ROOT3 = sqrt(3);
  const wrap = (x, p) => x - p * round(x / p); // distance to the nearest multiple
  const chance = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - floor(v); };
  function hexagon(u, v, s) { // from the middle of the nearest hexagon
    const a = [wrap(u, s), wrap(v, s * ROOT3)], b = [wrap(u - s / 2, s), wrap(v - s * ROOT3 / 2, s * ROOT3)];
    return hypot(...a) < hypot(...b) ? a : b;
  }
  const hexEdge = ([x, y], s) => s / 2 - max(abs(x), abs(x) / 2 + abs(y) * ROOT3 / 2);
  // Overlapping discs in rows, nearer rows in front. `rings` are the radii drawn.
  function discs(u, v, r, rise, rings) {
    let best = Infinity;
    for (let row = floor((v - r) / rise); ; row++) {
      const d = hypot(wrap(u - (row & 1) * r, 2 * r), v - row * rise);
      best = min(best, abs(d - r));
      if (d <= r) return min(best, ...rings.map(k => abs(d - r * k)));
    }
  }
  const PATTERNS = {
    hexagons: ['Hexagons', (u, v, s, w) => hexEdge(hexagon(u, v, s), s) - w / 2],
    cubes: ['Cubes', (u, v, s, w) => {
      const g = hexagon(u, v, s), spokes = [[0, 1], [ROOT3 / 2, -0.5], [-ROOT3 / 2, -0.5]].map(([x, y]) => { const t = max(0, g[0] * x + g[1] * y); return hypot(g[0] - t * x, g[1] - t * y); });
      return min(hexEdge(g, s), ...spokes) - w / 2;
    }],
    triangles: ['Triangles', (u, v, s, w) => min(...[[0, 1], [ROOT3 / 2, 0.5], [ROOT3 / 2, -0.5]].map(([x, y]) => abs(wrap(u * x + v * y, s * ROOT3 / 2)))) - w / 2],
    criss: ['Criss-cross', (u, v, s, w) => min(abs(wrap((u + v) / Math.SQRT2, s)), abs(wrap((u - v) / Math.SQRT2, s))) - w / 2],
    waves: ['Waves', (u, v, s, w) => { const k = 2 * PI / (s * 2.5), a = s * 0.35; return abs(wrap(v - a * Math.sin(k * u), s)) / hypot(1, a * k * Math.cos(k * u)) - w / 2; }],
    chevrons: ['Chevrons', (u, v, s, w) => abs(wrap(v - abs(wrap(u, 2 * s)), s)) / Math.SQRT2 - w / 2],
    scales: ['Fish scales', (u, v, s, w) => discs(u, -v, s / 2, s / 2, []) - w / 2],
    fans: ['Fans', (u, v, s, w) => discs(u, v, s, s / 2, [0.66, 0.33]) - w / 2],
    petals: ['Petals', (u, v, s, w) => min(abs(hypot(wrap(u, s), wrap(v, s)) - s / 2), abs(hypot(wrap(u - s / 2, s), wrap(v - s / 2, s)) - s / 2)) - w / 2],
    stars: ['Stars', (u, v, s, w) => { const x = abs(wrap(u, s)), y = abs(wrap(v, s)); return abs(min(max(x, y), (x + y) / Math.SQRT2) - s / Math.SQRT2 / 2) - w / 2; }],
    herringbone: ['Herringbone', (u, v, s, w) => {
      const a = s / 2, x = (u + v) / Math.SQRT2 / a, y = (v - u) / Math.SQRT2 / a, i = floor(x), j = floor(y), kind = (((i - j) % 4) + 4) % 4;
      const sides = [x - i, i + 1 - x, y - j, j + 1 - y]; // left, right, bottom, top
      sides[[1, 0, 2, 3][kind]] = Infinity; // where the two halves of a brick meet
      return min(...sides) * a - w / 2;
    }],
    basket: ['Basket weave', (u, v, s, w) => {
      const i = floor(u / s), j = floor(v / s), x = u - i * s, y = v - j * s;
      return min(x, s - x, y, s - y, abs(wrap((i + j) & 1 ? x : y, s / 3))) - w / 2;
    }],
    bricks: ['Bricks', (u, v, s, w) => { const h = s / 2; return min(abs(wrap(v, h)), abs(wrap(u - (floor(v / h) & 1) * h, s))) - w / 2; }],
    meander: ['Meander', (u, v, s, w) => {
      const i = floor(u / s), j = floor(v / s), x = chance(i, j) < 0.5 ? u - i * s : (i + 1) * s - u, y = v - j * s;
      return abs(min(hypot(x, y), hypot(s - x, s - y)) - s / 2) - w / 2;
    }],
    pebbles: ['Pebbles', (u, v, s, w) => {
      const i = floor(u / s), j = floor(v / s), near = [];
      for (let y = j - 2; y <= j + 2; y++) for (let x = i - 2; x <= i + 2; x++) near.push([(x + 0.15 + 0.7 * chance(x, y)) * s - u, (y + 0.15 + 0.7 * chance(y + 57, x)) * s - v]);
      const c = near.reduce((a, b) => hypot(...b) < hypot(...a) ? b : a);
      return min(...near.filter(p => p !== c).map(p => ((p[0] + c[0]) * (p[0] - c[0]) + (p[1] + c[1]) * (p[1] - c[1])) / 2 / hypot(p[0] - c[0], p[1] - c[1]))) - w / 2;
    }],
    ripples: ['Ripples', (u, v, s, w) => abs(wrap(hypot(u, v), s)) - w / 2],
    dots: ['Dots', (u, v, s) => hypot(...hexagon(u, v, s)) - s * 0.3],
    bands: ['Bands', (u, v, s, w) => abs(wrap(v, s)) - w / 2],
  };
  // How far a pattern stands out at each point of a wall. Raised parts slope back
  // to the wall at 45 degrees, so they print on an upright wall without supports. The
  // outer `edge` of the wall stays smooth, and so does what is that close to a hole in it:
  // `far` says how far away the nearest is.
  function reliefHeight(style, { size, line, depth, swap }, width, height, edge, far = () => Infinity) {
    const shape = PATTERNS[style][1], inset = edge + depth;
    return (u, v) => {
      const f = shape(u - width / 2, v - height / 2, size, line);
      return min(depth, max(0, depth - max(swap ? -f : f, inset - u, u - width + inset, inset - v, v - height + inset, inset - far(u, v))));
    };
  }

  return { list: PATTERNS, height: reliefHeight };
}
