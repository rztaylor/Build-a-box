// Turns an image into a layered, filament-coloured plate, and rectangles into
// solid parts. Used by both the converter and the box maker. No page or network
// code here: each page runs all of it inside a Web Worker.
//
//   image -> a few colours -> filaments -> cleaned level map -> watertight mesh
//
// A "level" is one filament at one height. Level 0 is the plate's base layer,
// which can reach past the picture (`side`, `below`) to sit in a frame's groove.
// Seen from its printing position, every part has one height at each point, so
// solid parts go through the same mesh builder as the picture.
//
// Each step is in a file of its own in engine/. ENGINE_PIECES has their functions, in an order in
// which each comes after those it uses. Each takes what it needs by name and gives back what
// others may use. The worker gets them as the text that `engineText` gives, so they may use
// nothing but what they are given. A new piece goes in the list here, and in both pages.
const ENGINE_PIECES = [engineColours, engineBitmaps, engineOutlines, engineTriangles, engineMesh, engineSolids];
const engineText = () => `${[...ENGINE_PIECES, makeEngine].join('\n')}\nconst ENGINE_PIECES = [${ENGINE_PIECES.map(piece => piece.name).join(', ')}];`;

function makeEngine() {
  const made = {};
  for (const piece of ENGINE_PIECES) Object.assign(made, piece(made));
  const { toLab, toHex, hexLab, gap2, countColours, chooseColours, matchFilaments, smooth, dropFringes, dropSpecks, widen, joinCorners, buildMesh, solid } = made;

  // The whole conversion of a picture.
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
    // An order chosen by hand, which is kept when the filaments change. Those it does not name
    // have their automatic place. So does the background, at the bottom, if the filament that
    // was to be there is not in use: high up, it would raise most of the plate.
    const idOf = u => o.filaments[u.f].id, moved = !used.some(u => idOf(u) === o.order[0]);
    const rank = u => moved && u === back ? -1 : o.order.indexOf(idOf(u)), named = used.filter(u => rank(u) >= 0).sort((a, b) => rank(a) - rank(b));
    used.forEach((u, i) => { if (rank(u) >= 0) used[i] = named.shift(); });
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
// Whether a mesh is a closed solid with no face filled by force, so that it may be downloaded.
// It is for the pages too, so that neither offers a part that the other would refuse.
const isSound = ({ open, forced }) => open === 0 && forced === 0;
