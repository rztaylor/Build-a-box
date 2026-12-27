// Turns an image into a layered, filament-coloured plate, and rectangles into
// solid parts. Used by both the converter and the pen holder maker. No page or
// network code here: each page runs this whole function inside a Web Worker.
//
//   image -> a few colours -> filaments -> cleaned level map -> watertight mesh
//
// A "level" is one filament at one height. Level 0 is the plate's base layer,
// which can reach past the picture (`side`, `below`) to sit in a frame's groove.
// Seen from its printing position, every part has one height at each point, so
// solid parts go through the same mesh builder as the picture.
function makeEngine() {
  // ---------- colour ----------
  // OKLab: distances in it roughly match how different two colours look.
  const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
    const c = i / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  function toLab(r, g, b) {
    r = LINEAR[r]; g = LINEAR[g]; b = LINEAR[b];
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function toHex([L, a, b]) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
    return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s].map(c => {
      c = Math.min(1, Math.max(0, c));
      c = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
      return Math.round(c * 255).toString(16).padStart(2, '0');
    }).join('');
  }
  const hexLab = h => toLab(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  const gap2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

  // ---------- reducing the image to a few colours ----------
  // Counts the image's colours, mostly ignoring blurred pixels along edges.
  function countColours(img, W, H) {
    const bins = new Map(), stride = Math.max(1, Math.round(Math.sqrt(W * H / 160000)));
    for (let y = 2; y < H - 2; y += stride) for (let x = 2; x < W - 2; x += stride) {
      const i = (y * W + x) * 4;
      let edge = 0;
      for (let c = 0; c < 3; c++) edge = Math.max(edge, Math.abs(img[i + c - 8] - img[i + c + 8]), Math.abs(img[i + c - W * 8] - img[i + c + W * 8]));
      const w = edge > 24 ? 0.04 : 1;
      const key = (img[i] >> 3) << 10 | (img[i + 1] >> 3) << 5 | img[i + 2] >> 3;
      let bin = bins.get(key);
      if (!bin) bins.set(key, bin = [0, 0, 0, 0]);
      bin[0] += w; bin[1] += img[i] * w; bin[2] += img[i + 1] * w; bin[3] += img[i + 2] * w;
    }
    const list = [...bins.values()], total = list.reduce((s, b) => s + b[0], 0);
    return list.map(b => ({ w: b[0] / total, lab: toLab(...[1, 2, 3].map(i => Math.round(b[i] / b[0]))) }));
  }
  function cluster(bins, k) {
    const centres = [bins.reduce((a, b) => b.w > a.w ? b : a).lab];
    const near = bins.map(b => gap2(b.lab, centres[0]));
    while (centres.length < k) {
      let best = -1, at = 0;
      bins.forEach((b, i) => { const v = near[i] * b.w ** 0.4; if (v > best) { best = v; at = i; } });
      centres.push(bins[at].lab);
      bins.forEach((b, i) => { near[i] = Math.min(near[i], gap2(b.lab, bins[at].lab)); });
    }
    let error = 0;
    for (let round = 0; round < 25; round++) {
      const sum = centres.map(() => [0, 0, 0, 0]);
      error = 0;
      for (const b of bins) {
        let best = Infinity, at = 0;
        centres.forEach((c, i) => { const d = gap2(b.lab, c); if (d < best) { best = d; at = i; } });
        error += best * b.w;
        sum[at][3] += b.w;
        for (let i = 0; i < 3; i++) sum[at][i] += b.lab[i] * b.w;
      }
      sum.forEach((s, i) => { if (s[3]) centres[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
    }
    return { centres, error: Math.sqrt(error) };
  }
  // The fewest colours that leave almost nothing in the picture badly off.
  function chooseColours(bins, wanted, most, inks) {
    most = Math.min(most, bins.length);
    if (wanted) return cluster(bins, Math.min(wanted, most)).centres;
    // Art already drawn in the filament colours (`inks`) keeps every one it uses.
    const drawn = inks.map(() => 0);
    let total = 0;
    for (const b of bins) { total += b.w; const i = inks.findIndex(l => gap2(b.lab, l) < 0.0004); if (i >= 0) drawn[i] += b.w; }
    if (drawn.reduce((s, w) => s + w, 0) > 0.97 * total) return inks.filter((_, i) => drawn[i] > 0.002 * total);
    const poor = centres => bins.reduce((s, b) => s + (Math.min(...centres.map(c => gap2(b.lab, c))) > 0.012 ? b.w : 0), 0);
    let now = cluster(bins, Math.min(2, most)).centres;
    for (let k = 3; k <= Math.min(6, most) && poor(now) > 0.012; k++) now = cluster(bins, k).centres;
    return now;
  }
  // How badly a filament stands in for a colour. Keeping the hue matters more
  // than keeping the exact brightness (a pale blue sky should print blue), except
  // for whites, greys and blacks, where brightness is all there is.
  function mismatch(c, f) {
    const strong = Math.min(1, Math.hypot(c[1], c[2]) / 0.1), ink = Math.min(1, Math.hypot(f[1], f[2]) / 0.05);
    const cos = (c[1] * f[1] + c[2] * f[2]) / (Math.hypot(c[1], c[2]) * Math.hypot(f[1], f[2]) || 1);
    return (0.5 + 2 * (1 - strong) ** 2) * (c[0] - f[0]) ** 2 + 4 * ((c[1] - f[1]) ** 2 + (c[2] - f[2]) ** 2)
      + 0.2 * strong * (1 - ink) + 0.12 * strong * ink * (1 - cos) + 0.08 * (1 - strong) * ink;
  }
  // Finds the filaments with the smallest total mismatch. Two colours may share
  // one only if they were alike to begin with, or stripes and outlines vanish.
  function matchFilaments(centres, shares, filaments, fixed) {
    const n = filaments.length, labs = filaments.map(f => hexLab(f.hex));
    const free = centres.map((_, i) => i).filter(i => !(fixed[i] >= 0));
    let taken = 0;
    centres.forEach((_, i) => { if (fixed[i] >= 0) taken |= 1 << fixed[i]; });
    let states = new Map([[taken, { cost: 0, picks: [] }]]);
    for (const i of free) {
      const next = new Map();
      for (const [mask, s] of states) for (let f = 0; f < n; f++) {
        let shared = 0;
        if (mask >> f & 1) {
          const twins = centres.filter((_, j) => fixed[j] === f || s.picks[free.indexOf(j)] === f);
          shared = 0.02 + 3 * Math.max(...twins.map(c => gap2(centres[i], c)));
        }
        const cost = s.cost + (0.15 + Math.sqrt(shares[i])) * (mismatch(centres[i], labs[f]) + shared);
        const m = mask | 1 << f, old = next.get(m);
        if (!old || cost < old.cost) next.set(m, { cost, picks: [...s.picks, f] });
      }
      states = next;
    }
    const best = [...states.values()].reduce((a, b) => b.cost < a.cost ? b : a);
    return centres.map((_, i) => fixed[i] >= 0 ? fixed[i] : best.picks[free.indexOf(i)]);
  }

  // ---------- bitmaps ----------
  // Squared distance from each pixel to the nearest one where mask === value.
  function distance(mask, value, W, H) {
    const FAR = 1e9, d = new Float32Array(W * H), n = Math.max(W, H);
    for (let i = 0; i < d.length; i++) d[i] = mask[i] === value ? 0 : FAR;
    const f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    const pass = (len, start, step) => {
      let any = false;
      for (let q = 0; q < len; q++) { f[q] = d[start + q * step]; if (f[q]) any = true; }
      if (!any) return;
      let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
      for (let q = 1; q < len; q++) {
        let s, p;
        for (;;) {
          p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p);
          if (s > z[k]) break;
          k--;
        }
        v[++k] = q; z[k] = s; z[k + 1] = 1e20;
      }
      k = 0;
      for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[start + q * step] = (q - v[k]) ** 2 + f[v[k]]; }
    };
    for (let x = 0; x < W; x++) pass(H, x, W);
    for (let y = 0; y < H; y++) pass(W, y * W, 1);
    return d;
  }
  const where = (d, test) => { const m = new Uint8Array(d.length); for (let i = 0; i < m.length; i++) m[i] = test(d[i], i) ? 1 : 0; return m; };
  const grow = (m, r, W, H) => { const d = distance(m, 1, W, H); return where(d, v => v <= r * r); };
  const shrink = (m, r, W, H) => { const d = distance(m, 0, W, H); return where(d, v => v > r * r); };

  // Replaces each pixel with the commonest label around it, twice.
  function smooth(labels, count, r, W, H) {
    if (r < 1) return labels;
    for (let round = 0; round < 2; round++) {
      const best = new Float32Array(W * H).fill(-1), out = new Uint8Array(W * H);
      const row = new Float32Array(W * H);
      for (let l = 0; l < count; l++) {
        for (let y = 0; y < H; y++) {
          let s = 0; const o = y * W, at = x => labels[o + Math.min(W - 1, Math.max(0, x))] === l ? 1 : 0;
          for (let x = -r; x <= r; x++) s += at(x);
          for (let x = 0; x < W; x++) { row[o + x] = s; s += at(x + r + 1) - at(x - r); }
        }
        for (let x = 0; x < W; x++) {
          let s = 0; const at = y => row[Math.min(H - 1, Math.max(0, y)) * W + x];
          for (let y = -r; y <= r; y++) s += at(y);
          for (let y = 0; y < H; y++) { const i = y * W + x, v = s + (labels[i] === l ? 0.5 : 0); if (v > best[i]) { best[i] = v; out[i] = l; } s += at(y + r + 1) - at(y - r); }
        }
      }
      labels = out;
    }
    return labels;
  }
  // A blurred edge between two colours can look like a thin line of a third.
  // Such pixels go to whichever side they are closer to.
  function dropFringes(labels, centres, img, r, W, H) {
    const solid = new Uint8Array(W * H);
    centres.forEach((_, l) => {
      const m = where(labels, v => v === l), open = grow(shrink(m, r, W, H), r + 0.5, W, H);
      for (let i = 0; i < m.length; i++) if (m[i] && open[i]) solid[i] = 1;
    });
    const between = centres.map((c, l) => centres.map((a, i) => centres.map((b, j) => {
      if (i === l || j === l || i >= j) return false;
      const d = [0, 1, 2].map(k => b[k] - a[k]), len = d.reduce((s, v) => s + v * v, 0);
      const t = d.reduce((s, v, k) => s + v * (c[k] - a[k]), 0) / len;
      return t > 0.08 && t < 0.92 && gap2(c, a.map((v, k) => v + d[k] * t)) < 0.014;
    })));
    const out = labels.slice(), reach = Math.ceil(r * 2 + 2), step = Math.max(1, Math.floor(reach / 5));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, l = labels[i];
      if (solid[i]) continue;
      const seen = new Array(centres.length).fill(0);
      for (let dy = -reach; dy <= reach; dy += step) for (let dx = -reach; dx <= reach; dx += step) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && solid[ny * W + nx]) seen[labels[ny * W + nx]]++;
      }
      const lab = toLab(img[i * 4], img[i * 4 + 1], img[i * 4 + 2]);
      let best = Infinity;
      for (let a = 0; a < centres.length; a++) for (let b = a + 1; b < centres.length; b++) {
        if (!seen[a] || !seen[b] || !between[l][a][b]) continue;
        for (const c of [a, b]) { const d = gap2(lab, centres[c]); if (d < best) { best = d; out[i] = c; } }
      }
    }
    return out;
  }
  // Same-label areas, joined edge to edge.
  function regions(labels, W, H) {
    const id = new Int32Array(W * H).fill(-1), list = [], stack = [];
    for (let s = 0; s < id.length; s++) {
      if (id[s] >= 0) continue;
      const l = labels[s], r = { label: l, size: 0, first: s }, n = list.push(r) - 1;
      id[s] = n; stack.push(s);
      while (stack.length) {
        const i = stack.pop(), x = i % W;
        r.size++;
        if (x > 0 && id[i - 1] < 0 && labels[i - 1] === l) { id[i - 1] = n; stack.push(i - 1); }
        if (x < W - 1 && id[i + 1] < 0 && labels[i + 1] === l) { id[i + 1] = n; stack.push(i + 1); }
        if (i >= W && id[i - W] < 0 && labels[i - W] === l) { id[i - W] = n; stack.push(i - W); }
        if (i < W * (H - 1) && id[i + W] < 0 && labels[i + W] === l) { id[i + W] = n; stack.push(i + W); }
      }
    }
    return { id, list };
  }
  // Areas too small to print take the label they share most edge with.
  function dropSpecks(labels, least, W, H) {
    for (let round = 0; round < 6; round++) {
      const { id, list } = regions(labels, W, H);
      const small = list.map(r => r.size < least && list.length > 1 ? new Map() : null);
      if (!small.some(Boolean)) break;
      const touch = (i, j) => { if (id[i] !== id[j]) { small[id[i]]?.set(labels[j], (small[id[i]].get(labels[j]) || 0) + 1); small[id[j]]?.set(labels[i], (small[id[j]].get(labels[i]) || 0) + 1); } };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (x < W - 1) touch(i, i + 1); if (y < H - 1) touch(i, i + W); }
      const to = small.map(m => m && m.size ? [...m].reduce((a, b) => b[1] > a[1] ? b : a)[0] : -1);
      labels = labels.map((l, i) => to[id[i]] >= 0 ? to[id[i]] : l);
    }
    return labels;
  }
  // Widens raised parts, and gaps between them, that are thinner than `least`.
  function widen(levels, count, least, W, H) {
    const thicken = m => {
      const r = least / 2 - 0.5, sturdy = grow(shrink(m, r, W, H), r + least * 0.3, W, H);
      const thin = where(m, (v, i) => v && !sturdy[i]);
      if (!thin.includes(1)) return m;
      const wide = grow(thin, least * 0.25, W, H);
      return where(m, (v, i) => v || wide[i]);
    };
    const not = m => where(m, v => !v), out = new Uint8Array(W * H);
    let above = null;
    for (let n = count - 1; n > 0; n--) {
      const m = thicken(not(thicken(not(where(levels, l => l >= n)))));
      if (above) for (let i = 0; i < m.length; i++) if (above[i]) m[i] = 1;
      for (let i = 0; i < m.length; i++) if (m[i] && !out[i]) out[i] = n;
      above = m;
    }
    return out;
  }
  // Two high areas may not touch at a single corner: that edge would be
  // shared by four walls.
  function joinCorners(levels, W, H) {
    for (let round = 0, changed = true; changed && round < 20; round++) {
      changed = false;
      for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
        const i = y * W + x, a = levels[i], b = levels[i + 1], c = levels[i + W], d = levels[i + W + 1];
        if (Math.min(a, d) > Math.max(b, c)) { levels[i + 1] = Math.min(a, d); changed = true; }
        else if (Math.min(b, c) > Math.max(a, d)) { levels[i] = Math.min(b, c); changed = true; }
      }
    }
    return levels;
  }

  // ---------- outlines ----------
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

  // ---------- filling an outline with triangles ----------
  // Ear clipping. It never drops a point, even on a straight edge, because the
  // neighbouring piece uses the same points. Holes are bridged to the outline
  // the way Mapbox's earcut does it.
  const area = (p, q, r) => (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y); // negative turns left
  const same = (p, q) => p.x === q.x && p.y === q.y;
  const inside = (ax, ay, bx, by, cx, cy, px, py) => (cx - px) * (ay - py) >= (ax - px) * (cy - py)
    && (ax - px) * (by - py) >= (bx - px) * (ay - py) && (bx - px) * (cy - py) >= (cx - px) * (by - py);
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
  function bridgeTo(hole, outer) {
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
      if (hx > p.x && p.x >= mx && inside(hy < my ? hx : qx, hy, mx, my, hy < my ? qx : hx, hy, p.x, p.y)) {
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
  // An ear smaller than `least` waits until there is no other, as it is next to a line.
  function fill(outerIds, holes, points, emit, least = 0) {
    const outer = ring(outerIds, points);
    holes.map(ids => {
      const start = ring(ids, points);
      let p = start, low = start;
      do { if (p.x < low.x || p.x === low.x && p.y < low.y) low = p; p = p.next; } while (p !== start);
      return low;
    }).sort((a, b) => a.x - b.x || a.y - b.y).forEach(h => split(bridgeTo(h, outer), h));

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
    let left = all.length, ear = outer, misses = 0, forced = 0;
    while (left > 2) {
      if (misses > left && least) { least = 0; misses = 0; }
      if (misses > left || isEar(ear)) {
        if (misses > left) forced++;
        emit(ear.prev.id, ear.id, ear.next.id);
        ear.gone = true; ear.prev.next = ear.next; ear.next.prev = ear.prev;
        left--; misses = 0;
        ear = ear.next.next;
      } else { ear = ear.next; misses++; }
    }
    return forced;
  }

  // ---------- mesh ----------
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

  // ---------- solid parts ----------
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

  // ---------- the whole conversion ----------
  let last = null; // the colour count is reused while only later settings change
  function convert(job) {
    const { img, W, H } = job, o = { side: 0, below: 0, ...job.options }, mm = W / o.width;
    const key = [job.imageKey, o.colours, ...o.filaments.map(f => f.hex)].join();
    if (!last || last.key !== key) last = { key, centres: chooseColours(countColours(img, W, H), o.colours, o.filaments.length, o.keepDrawn ? o.filaments.map(f => hexLab(f.hex)) : []) };
    const centres = last.centres, k = centres.length;

    let labels = new Uint8Array(W * H);
    const cache = new Map();
    for (let i = 0; i < labels.length; i++) {
      const j = i * 4, c = img[j] << 16 | img[j + 1] << 8 | img[j + 2];
      let l = cache.get(c);
      if (l === undefined) {
        const lab = toLab(img[j], img[j + 1], img[j + 2]);
        l = 0;
        for (let n = 1; n < k; n++) if (gap2(lab, centres[n]) < gap2(lab, centres[l])) l = n;
        cache.set(c, l);
      }
      labels[i] = l;
    }
    if (k > 2) labels = dropFringes(labels, centres, img, Math.max(1, 0.28 * mm), W, H);
    labels = smooth(labels, k, Math.round(o.smoothing * mm), W, H);
    labels = dropSpecks(labels, o.speck * mm * mm, W, H);

    const share = new Array(k).fill(0), rim = new Array(k).fill(0);
    labels.forEach((l, i) => { share[l] += 1 / labels.length; const x = i % W; if (!x || x === W - 1 || i < W || i >= W * (H - 1)) rim[l]++; });
    // Filaments chosen by hand, each for a colour of the picture. The colours can shift
    // a little when the filaments, the size or the crop change, so each goes to the
    // nearest one, if that is still the same to the eye and none is nearer to it.
    const fixed = centres.map(() => -1), chosen = [], shifted = [], unmatched = [];
    const near = Object.entries(o.overrides).map(([hex, id]) => {
      const far = centres.map(c => gap2(c, hexLab(hex))), least = Math.min(...far);
      return { hex, least, at: far.indexOf(least), f: o.filaments.findIndex(k => k.id === id) };
    });
    for (const { hex, least, at, f } of near.sort((a, b) => a.least - b.least)) if (least < 0.002 && f >= 0 && !chosen[at]) { fixed[at] = f; chosen[at] = hex; shifted[at] = least > 0.018 ** 2; } else unmatched.push(hex);
    const match = matchFilaments(centres, share, o.filaments, fixed);

    // One level per filament: the background first, then large areas to small.
    const used = [...new Set(match)].map(f => ({ f, share: 0, rim: 0 }));
    match.forEach((f, i) => { const u = used.find(v => v.f === f); u.share += share[i]; u.rim += rim[i]; });
    const back = used.reduce((a, b) => b.rim > a.rim ? b : a);
    used.sort((a, b) => (b === back) - (a === back) || b.share - a.share);
    // An order chosen by hand. Filaments it does not name go on top. With `placeNew`, for an
    // order that is kept when the filaments change, they have their automatic place. So does
    // the background, at the bottom, if the filament that was to be there is not in use:
    // high up, it would raise most of the plate.
    const idOf = u => o.filaments[u.f].id, moved = o.placeNew && !used.some(u => idOf(u) === o.order[0]);
    const rank = u => moved && u === back ? -1 : o.order.indexOf(idOf(u)), named = used.filter(u => rank(u) >= 0).sort((a, b) => rank(a) - rank(b));
    if (o.placeNew) used.forEach((u, i) => { if (rank(u) >= 0) used[i] = named.shift(); });
    else if (named.length) used.splice(0, used.length, ...named, ...used.filter(u => rank(u) < 0));
    const levelOf = match.map(f => used.findIndex(u => u.f === f));

    let levels = labels.map(l => levelOf[l]);
    if (o.minimum > 0 && used.length > 1) levels = dropSpecks(widen(levels, used.length, o.minimum * mm, W, H), o.speck * mm * mm, W, H);
    levels = joinCorners(levels, W, H);
    const final = new Array(used.length).fill(0);
    levels.forEach(l => { final[l] += 1 / levels.length; });

    // Add the hidden edge of the base layer round the picture.
    const [side, below] = [o.side, o.below].map(v => Math.round(v * mm)), FW = W + 2 * side, FH = H + below;
    const map = new Uint8Array(FW * FH), up = new Int16Array(FW * FH);
    for (let y = 0; y < H; y++) map.set(levels.subarray(y * W, (y + 1) * W), y * FW + side);
    for (let y = 0; y < FH; y++) up.set(map.subarray((FH - 1 - y) * FW, (FH - y) * FW), y * FW);
    const stretch = (v, edge, mid, edgeMm, midMm) => v < edge ? v / edge * edgeMm : v > edge + mid ? edgeMm + midMm + (v - edge - mid) / edge * edgeMm : edgeMm + (v - edge) / mid * midMm;
    const place = ([x, y]) => [stretch(x, side, W, o.side, o.width), stretch(y, below, H, o.below, o.height)];
    const tops = used.map((_, i) => o.thickness + i * o.step), found = {
      colours: centres.map((c, i) => ({ hex: toHex(c), share: share[i], filament: o.filaments[match[i]].id, chosen: chosen[i], shifted: !!shifted[i] })), unmatched,
      levels: used.map((u, i) => ({ filament: o.filaments[u.f].id, share: final[i], from: i ? tops[i - 1] : 0, to: tops[i] })),
      map, W: FW, H: FH, side, below,
    };
    if (o.levelsOnly) return found; // for a part that has the picture stamped on it
    let mesh;
    for (const tolerance of [0.45, 0.2, 0]) { // simpler outlines first, exact ones if they clash
      mesh = buildMesh(up, FW, FH, { tops, place, pockets: o.pockets, pocketDepth: o.pocketDepth }, tolerance);
      if (!mesh.open && !mesh.forced) break;
    }
    return { ...found, ...mesh };
  }
  return { convert, solid };
}

// The round pocket for something of this width and thickness, such as a magnet or a
// stick-on foot. It is a little bigger, so that what it is for goes in, and sits no higher
// than the face round it. It is for the pages, not the worker, so that both make it alike.
const pocketFor = (width, thickness) => ({ radius: (width + 0.3) / 2, depth: thickness + 0.1 });
