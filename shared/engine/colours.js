// Colours: how different two of them look, which few a picture is reduced to, and which filament
// each of those is printed in.
function engineColours() {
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

  return { toLab, toHex, hexLab, gap2, countColours, chooseColours, matchFilaments };
}
