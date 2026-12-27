// Bitmaps with a small number for each dot: tidies them so that they can be printed, without specks,
// fringes, lines that are too thin or corners that only touch.
function engineBitmaps({ gap2, toLab }) {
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

  return { smooth, dropFringes, regions, dropSpecks, widen, joinCorners };
}
