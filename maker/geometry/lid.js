// The sliding lid and what is on it: how much room there is for text, a pattern or a picture, the
// map of it for the engine to stamp, and the lid as a part.
function makeLids({
  lidSizes, pullArea, patterns, PULLS, LID_SPRING, SLIT, LEAN, LID_CLICK, bump, close, solid,
}) {
  const { abs, min, max, floor } = Math;
  // What is on top of the lid keeps LID_EDGE from its edges, which is clear of the slits
  // behind its springs, and PAST_PULL from its pull. A pattern leaves FIELD round the text.
  // A picture may be higher than the ridge, so it leaves FINGER behind the pull, to get at it.
  const LID_EDGE = 5, PAST_PULL = 2, FIELD = 3, FINGER = 10;
  // How much room there is for text in the middle of the lid, clear of the pull. Inset
  // text on a patterned lid needs some of it for the panel that it is sunk into.
  function lidRoom(b) {
    const { width, length } = lidSizes(b), area = pullArea(b), panel = b.lidPattern && b.text?.depth < 0 ? FIELD : 0;
    return { width: width - 2 * (LID_EDGE + panel), height: length - 2 * ((area ? area[3] + PAST_PULL : LID_EDGE) + panel) };
  }
  // How much deeper the lid must be for a square of pattern of this size, beside its pull
  // or behind it, or below zero if there is room to spare. The text is not counted. Every
  // lid is wide enough for the sizes that are asked about.
  function patternLack(b, size) {
    const { length } = lidSizes(b), area = pullArea(b), beside = !area || area[0] - PAST_PULL - LID_EDGE >= size;
    return size + LID_EDGE + (beside ? LID_EDGE : area[3] + PAST_PULL) - length;
  }
  // Where a picture goes on the lid: all there is behind the pull and the room for a finger,
  // clear of the edges, from the lid's front left corner. It does not depend on how high the
  // picture is, so that it stays where it is when a step or a filament changes.
  function pictureRoom(b) {
    const { width, length } = lidSizes(b), area = pullArea(b), y = area ? area[3] + FINGER : LID_EDGE;
    return { x: LID_EDGE, y, width: width - 2 * LID_EDGE, height: length - LID_EDGE - y };
  }
  // To the engine, numbers that are equally high need no wall between them. So tiles with
  // different ones, from 1 to 4, leave no mark, but divide a pattern or a picture into small
  // faces with few holes. Those are quick to cut into triangles. With many holes and exact
  // diagonal lines, as in herringbone, that can go wrong: tiles of 128 dots are too big.
  const tile = (i, j) => 1 + (i >> 6 & 1) + 2 * (j >> 6 & 1);
  // What stands out from the top of a patterned lid: a map for the engine to stamp on it,
  // with 0 where the lid is bare and 1 to 4 where something stands out. The pattern is
  // centred on the lid and stops short of its edges, of the text and of the pull. In front
  // of the pull there is none, so that the lid round the pull is one with that at the
  // edges, as the stamp needs. Everything in the map is equally high. So embossed letters
  // are as high as the pattern, and inset ones are left out of a smooth panel that is.
  const MOST_DOTS = 1800; // along a side, as in a faceplate. A bigger lid has bigger dots
  function lidMap(b) {
    const { width: W, length: L } = lidSizes(b), { style, size, line } = b.lidPattern, far = patterns.list[style][1], area = pullArea(b), text = b.letters, inset = b.text?.depth < 0;
    const wide = W - 2 * LID_EDGE, deep = L - 2 * LID_EDGE, mm = max(text?.mm ?? 0.1, max(wide, deep) / MOST_DOTS);
    // Dots go out from the middle as those of the letters do, and those at the edge are blank.
    const dots = (long, own = 0) => 2 * (Math.ceil(long / 2 / mm) + 1) + own % 2, w = dots(wide, text?.W), h = dots(deep, text?.H), map = new Uint8Array(w * h);
    const [halfW, halfH] = text ? [text.W * text.mm / 2, text.H * text.mm / 2] : [-Infinity, -Infinity];
    // Only the pattern is divided into tiles, not the text and its panel.
    for (let j = 0; j < h; j++) for (let i = 0, on = false, sure = -Infinity; i < w; i++) {
      const u = (i + 0.5 - w / 2) * mm, v = (j + 0.5 - h / 2) * mm, x = u + W / 2, y = v + L / 2;
      if (abs(u) > wide / 2 || abs(v) > deep / 2 || area && x > area[0] - PAST_PULL && x < area[2] + PAST_PULL && y < area[3] + PAST_PULL) continue;
      if (abs(u) > halfW + FIELD || abs(v) > halfH + FIELD) {
        if (u >= sure) { const d = far(u, v, size, line); on = d < 0; sure = u + 0.8 * abs(d); } // no edge of the pattern is nearer than that
        map[j * w + i] = on ? tile(i, j) : 0; continue;
      }
      const letter = abs(u) < halfW && abs(v) < halfH && text.map[floor((v + halfH) / text.mm) * text.W + floor((u + halfW) / text.mm)];
      map[j * w + i] = !letter === inset ? 1 : 0;
    }
    return { map, W: w, H: h, mm };
  }
  // A picture for the engine to stamp on the lid. `b.picture` is as `convert` gives it, back
  // row first: a map of its levels, from 0, which is the top of the lid itself. Each one
  // after that stands out by another `b.lidPicture.step`. Each has four numbers, one for each
  // kind of tile, and so has the lowest, as what is bare between small shapes has many holes.
  function pictureArt(b) {
    const { map: levels, W, H } = b.picture, { x, y, width, height } = pictureRoom(b), mm = min(width / W, height / H), map = new Uint8Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) map[j * W + i] = 4 * levels[(H - 1 - j) * W + i] + tile(i, j);
    return { map, W, H, mm, at: [x + (width - W * mm) / 2, y + (height - H * mm) / 2], heights: [b.lid, ...b.picture.levels.flatMap((_, n) => Array(4).fill(b.lid + n * b.lidPicture.step))] };
  }
  // Lies as it prints, front edge first. Its sides and back slope to match the
  // rims, and a slit behind each front corner leaves a thin spring with a nub.
  // `letters` is a map of the text, which is raised or sunk by `text.depth`. A pattern
  // stands out by `lidPattern.depth`, and so does what there is of the text with it. A
  // picture takes the place of both.
  function lid(b) {
    const { width: W, length: L, spring, click } = lidSizes(b), T = b.lid, pull = PULLS[b.pull](b, pullArea(b)), slit = [LID_SPRING, LID_SPRING + SLIT];
    const out = [[0, 0, W, L, T], ...pull.rects];
    for (const [x0, x1] of [slit, [W - slit[1], W - slit[0]]]) out.push([x0, 3, x1, 3 + spring, 0]);
    const pins = [...pull.pins, ...[0, W].flatMap(x => [-2.2, -0.6, 0.6, 2.2].map(d => [x, click + d]))];
    const bend = ([x, y, h]) => {
      const curved = pull.bend([x, y, h]);
      if (curved) return curved;
      const lean = LEAN * min(1, h / T), nub = (b.gap + LID_CLICK) * bump(y - click, 0.6, 2.2);
      const inward = (close(x, 0) || close(x, W) ? lean - nub : x < slit[1] + 1e-3 || x > W - slit[1] - 1e-3 ? lean : 0);
      return [x < W / 2 ? x + inward : x - inward, close(y, L) ? y - lean : y, h];
    };
    const a = b.lidPattern ? lidMap(b) : b.letters, art = b.lidPicture ? pictureArt(b) : a && { ...a, at: [(W - a.W * a.mm) / 2, (L - a.H * a.mm) / 2], heights: [T, ...Array(4).fill(T + (b.lidPattern || b.text).depth)] };
    // Now and then the engine cannot cut a big pattern into triangles properly. That counts
    // as a gap, as in the fit test, so that such a lid is not offered.
    const mesh = solid(out, { pins, bend, art });
    return { ...mesh, open: mesh.open + mesh.forced, forced: 0 };
  }
  // The lid and where it goes.
  function makeLid(b) { const { left, front, seat } = lidSizes(b); return { ...lid(b), at: [left, front, seat] }; }

  return { lidRoom, patternLack, pictureRoom, lid, makeLid };
}
