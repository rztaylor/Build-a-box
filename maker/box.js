// The box's own parts: the box, its sliding lid, the caps that close its frames,
// and a small fit test. `solid` comes from the shared engine and turns rectangles
// into a mesh; `patterns` is the gallery for the walls. The page also runs this
// whole function inside its Web Worker.
function makeBoxParts(solid, patterns) {
  const { abs, min, max, sqrt, floor } = Math, close = (a, b) => abs(a - b) < 1e-3;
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
  // Sizes shared by every part. The outer strip of the frame closes the groove
  // at the sides and bottom; the rest of the frame is the lip in front of it.
  const STRIP = 3, SPRING = 0.8, SLIT = 0.7, CLICK = 0.3, NUB_FROM_TOP = 1.4;
  // The lid slides in from the front, over a lower cap on the front frame, and its
  // edge makes up the rest of the frame's top. It sits between two rims, thin at
  // the bottom and leaning in by LEAN at the top.
  const RIM = 1.8, LEAN = 1.2, LID_SPRING = 1.2, LID_CLICK = 0.4, RIDGE_END = 10;
  const BORDER = 3; // the smooth strip round a patterned wall
  function sizes(b, side = 'front') {
    const reach = b.frame - STRIP, { run } = onSide(b, side); // reach: how far the base layer goes behind the lip
    const lidded = b.lid > 0 && side === 'front', top = b.height - b.frame - b.gap;
    return {
      reach, slot: b.plate + b.gap, run, lidded,
      pictureWidth: run - 2 * b.frame - 2 * b.gap, pictureHeight: top - b.frame - b.gap,
      tongueWidth: run - 2 * STRIP - 2 * b.gap, tongueHeight: top - STRIP,
      left: STRIP + b.gap, bottom: STRIP, capAt: top, capHeight: b.frame - (lidded ? b.lid : 0),
      patternHeight: b.height - (lidded ? b.lid : 0) - 2 * BORDER,
      sectionWidth: (b.width - 2 * b.wall - (b.columns - 1) * b.divider) / b.columns,
      sectionDepth: (b.depth - 2 * b.wall - (b.rows - 1) * b.divider) / b.rows,
      sectionHeight: b.height - b.lid - b.floor, raisedHeight: b.height - b.lid - b.floor - b.raise, // above the floor, and above a raised front row
    };
  }
  // Where the lid is, and where its springs click, measured from the front.
  function lidSizes(b) {
    const z = sizes(b), front = b.walls.front === 'plate' ? -z.slot - b.lip : 0, length = b.depth - RIM - b.gap - front;
    const spring = min(24, length - 10);
    return { front, length, width: b.width - 2 * RIM - 2 * b.gap, left: RIM + b.gap, seat: b.height - b.lid, spring, click: 3 + spring / 2 };
  }
  // How much room there is for text in the middle of the lid, clear of the ridge.
  const lidRoom = b => { const { width, length } = lidSizes(b); return { width: width - 10, height: length - 2 * (RIDGE_END + 2) }; };
  // A bump that rises and falls along an edge: 1 in the middle, 0 at its ends.
  const bump = (d, flat, end) => max(0, min(1, (end - abs(d)) / (end - flat)));
  // Stands upright. The front wall's face is y = 0 and any frame is outside it.
  function box(b) {
    const z = sizes(b), H = b.height, W = b.width, D = b.depth, lid = b.lid ? lidSizes(b) : null, seat = H - b.lid;
    const out = [[0, 0, W, D, H]], levels = [], pins = [], dents = [], reliefs = [];
    const plated = s => b.walls[s] === 'plate', thick = z.slot + b.lip;
    if (lid) out.push([RIM, 0, W - RIM, D - RIM, seat]);
    if (b.columns && b.rows) out.push([b.wall, b.wall, W - b.wall, D - b.wall, min(lid ? seat - 0.4 : H, b.floor + (b.dividerHeight ?? Infinity))]);
    for (let c = 0; c < b.columns; c++) for (let r = 0; r < b.rows; r++) {
      const x = b.wall + c * (z.sectionWidth + b.divider), y = b.wall + r * (z.sectionDepth + b.divider);
      out.push([x, y, x + z.sectionWidth, y + z.sectionDepth, b.floor + (r ? 0 : b.raise)]);
    }
    const patterned = SIDES.filter(s => patterns.list[b.walls[s]]);
    const cell = max(0.5, sqrt(patterned.reduce((a, s) => a + onSide(b, s).run * H, 0) / 250000));
    SIDES.forEach((s, n) => {
      const { run, out: turn, into } = onSide(b, s), top = lid && s === 'front' ? seat : H;
      const add = (u0, v0, u1, v1, h) => { const [p, q] = [turn(u0, v0), turn(u1, v1)]; out.push([min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1]), h]); };
      const next = SIDES[(n + 1) % 4], before = SIDES[(n + 3) % 4];
      if (b.walls[s] === 'ribs') {
        const plain = 4, from = plated(before) ? plain : 0, room = run - from - (plated(next) ? plain : 0); // smooth strip beside a frame
        const count = floor((room - b.ribWidth) / b.ribPitch) + 1, used = (count - 1) * b.ribPitch + b.ribWidth;
        for (let i = 0; i < count; i++) { const u = from + (room - used) / 2 + i * b.ribPitch; add(u, -b.ribDepth, u + b.ribWidth, 0, top); }
      } else if (patterns.list[b.walls[s]]) {
        const line = to => { const n = Math.ceil((to - 2 * BORDER) / cell); return Array.from({ length: n + 1 }, (_, i) => BORDER + (to - 2 * BORDER) * i / n); };
        reliefs.push({
          us: line(run), zs: line(top), depth: patterns.height(b.walls[s], b.pattern, run, top, BORDER),
          local: ([x, y, h]) => [into(x, y)[0], h], world: (u, h, d) => [...turn(u, -d), h],
          covers: (p, q) => { const [a, c] = [into(...p), into(...q)]; return close(a[1], 0) && close(c[1], 0) && c[0] > a[0]; },
        });
      } else if (plated(s)) {
        const f = sizes(b, s);
        add(0, -thick, run, 0, STRIP); add(0, -thick, run, -z.slot, b.frame);
        for (const [strip0, strip1, lip0, lip1] of [[0, STRIP, 0, b.frame], [run - STRIP, run, run - b.frame, run]]) { add(strip0, -thick, strip1, 0, top); add(lip0, -thick, lip1, -z.slot, top); }
        if (f.lidded) { add(0, -thick, RIM, 0, H); add(run - RIM, -thick, run, 0, H); }
        else { // V-shaped dents where the cap clicks into the groove
          const middle = f.capAt + b.frame - NUB_FROM_TOP, deep = CLICK + 0.2;
          levels.push(middle - deep - 0.1, middle, middle + deep + 0.1);
          for (const [u, du] of [[STRIP, -deep], [run - STRIP, deep]]) for (const v of [-z.slot, 0]) dents.push([...turn(u, v), middle, ...turn(u + du, v)]);
        }
        if (plated(next)) add(run, -thick, run + thick, 0, H); // square off the corner between two frames
      }
    });
    if (lid) for (const x of [RIM, W - RIM]) for (const d of [-2.5, -0.8, 0.8, 2.5]) pins.push([x, lid.front + lid.click + d]);
    const bend = ([x, y, h]) => {
      const dent = dents.find(d => close(d[0], x) && close(d[1], y) && close(d[2], h));
      if (dent) return [dent[3], dent[4], h];
      if (!lid || h < seat - 1e-3 || y > D - RIM + 1e-3) return [x, y, h];
      const lean = LEAN * (h - seat) / b.lid, left = close(x, RIM), right = close(x, W - RIM);
      const inward = lean - (LID_CLICK + 0.15) * bump(y - lid.front - lid.click, 0.8, 2.5);
      return [left ? x + inward : right ? x - inward : x, close(y, D - RIM) && x > RIM - 1e-3 && x < W - RIM + 1e-3 ? y - lean : y, h];
    };
    return solid(out, { levels, pins, bend, reliefs });
  }
  // Lies as it prints, front edge first. Its sides and back slope to match the
  // rims, and a slit behind each front corner leaves a thin spring with a nub.
  // `letters` is a map of the text, which is raised or sunk by `text.depth`.
  function lid(b) {
    const { width: W, length: L, spring, click } = lidSizes(b), T = b.lid, grip = min(60, W * 0.5), slit = [LID_SPRING, LID_SPRING + SLIT];
    const out = [[0, 0, W, L, T], [(W - grip) / 2, RIDGE_END - 3, (W + grip) / 2, RIDGE_END, T + 2.4]];
    for (const [x0, x1] of [slit, [W - slit[1], W - slit[0]]]) out.push([x0, 3, x1, 3 + spring, 0]);
    const pins = [0, W].flatMap(x => [-2.2, -0.6, 0.6, 2.2].map(d => [x, click + d]));
    const bend = ([x, y, h]) => {
      const lean = LEAN * min(1, h / T), nub = (b.gap + LID_CLICK) * bump(y - click, 0.6, 2.2);
      const inward = (close(x, 0) || close(x, W) ? lean - nub : x < slit[1] + 1e-3 || x > W - slit[1] - 1e-3 ? lean : 0);
      return [x < W / 2 ? x + inward : x - inward, close(y, L) ? y - lean : y, h];
    };
    const a = b.letters, art = a && { ...a, at: [(W - a.W * a.mm) / 2, (L - a.H * a.mm) / 2], from: T, to: T + b.text.depth };
    return solid(out, { pins, bend, art });
  }
  // Lies on its back. Each end of the hidden strip is a thin spring with a nub,
  // but a cap under the lid is too low to bend and is held in by the lid instead.
  function cap(b, side) {
    const z = sizes(b, side), T = b.plate, W = z.tongueWidth, H = z.capHeight, y = H - NUB_FROM_TOP, nub = b.gap + CLICK, steps = 6;
    const out = [[0, 0, W, H, T], [z.reach, 0, W - z.reach, H, T + b.lip]];
    const grip = Math.min(30, (W - 2 * z.reach) / 2); // ridge for a fingernail
    out.push([(W - grip) / 2, H - 2, (W + grip) / 2, H, T + b.lip + 1.6]);
    if (z.lidded) return solid(out);
    out.push([SPRING, 1, SPRING + SLIT, H, 0], [W - SPRING - SLIT, 1, W - SPRING, H, 0]);
    for (let i = 1; i <= steps; i++) {
      const far = nub * i / steps, tall = nub * (1 - (i - 0.5) / steps);
      out.push([-far, y - tall, -nub * (i - 1) / steps, y + tall, T], [W + nub * (i - 1) / steps, y - tall, W + far, y + tall, T]);
    }
    return solid(out);
  }
  // A short piece of each kind of join used, with its own small plate, cap and lid.
  function fitTest(b, capped) {
    const plain = { front: 'plain', right: 'plain', back: 'plain', left: 'plain' }, parts = [];
    const plate = m => { const z = sizes(m); return solid([[0, 0, z.tongueWidth, z.tongueHeight, b.plate], [z.reach, z.reach + b.gap, z.tongueWidth - z.reach, z.tongueHeight, b.plate + b.step]]); };
    if (capped) {
      const m = { ...b, width: 44, height: 2 * b.frame + 16, depth: 5, lid: 0, columns: 0, rows: 0, walls: { ...plain, front: 'plate' } };
      parts.push(box(m), plate(m), cap(m));
    }
    if (b.lid) {
      const front = b.walls.front === 'plate' ? 'plate' : 'plain';
      const m = { ...b, width: 44, height: front === 'plate' ? 2 * b.frame + 16 : 8 + b.lid, depth: 36, wall: 3, floor: 1, columns: 1, rows: 1, raise: 0, dividerHeight: null, letters: null, walls: { ...plain, front } };
      parts.push(box(m), lid(m));
      if (front === 'plate') parts.push(cap(m), ...capped ? [] : [plate(m)]);
    }
    const positions = new Float32Array(parts.reduce((n, p) => n + p.positions.length, 0));
    let n = 0, edge = 0;
    for (const p of parts) {
      let low = Infinity, high = -Infinity;
      for (let i = 1; i < p.positions.length; i += 3) { low = min(low, p.positions[i]); high = max(high, p.positions[i]); }
      p.positions.forEach((v, i) => { positions[n++] = i % 3 === 1 ? v - low + edge : v; });
      edge += high - low + 6;
    }
    return { positions, open: parts.reduce((n, p) => n + p.open + p.forced, 0), volume: parts.reduce((n, p) => n + p.volume, 0) };
  }
  // Everything but the faceplates. Opposite walls share a size of cap, except
  // that the front one is lower under a lid.
  function makeParts(b) {
    const capped = SIDES.filter(s => b.walls[s] === 'plate' && !sizes(b, s).lidded), parts = { box: box(b) };
    if (b.lid) { const { left, front, seat } = lidSizes(b); parts.lid = { ...lid(b), at: [left, front, seat] }; }
    for (const [name, pair] of [['cap', ['front', 'back']], ['sideCap', ['right', 'left']]]) if (capped.some(s => pair.includes(s))) parts[name] = cap(b, pair[0] === 'front' ? 'back' : 'right');
    if (b.lid && b.walls.front === 'plate') parts.frontCap = cap(b, 'front');
    if (capped.length || b.lid) parts.fitTest = fitTest(b, capped.length > 0);
    return parts;
  }

  return { sizes, lidRoom, onSide, sides: SIDES, make: makeParts };
}
