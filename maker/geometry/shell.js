// The box itself, with its walls, frames, dividers and floor, and the caps that close the frames
// over the faceplates.
function makeShell({
  sizes, lidSizes, ledgeOf, RIM, restOf, dividerTop, insideOf, floorOf, roundHoles, holesOf,
  cutoutsOf, cutoutShape, looseIn, SIDES, patterns, onSide, cutoutHeight, BORDER, fromCutout, close,
  STRIP, NUB_FROM_TOP, CLICK, ledgeAt, LEAN, LID_CLICK, bump, solid, recessesOf, SPRING, SLIT,
}) {
  const { abs, min, max, sqrt, floor } = Math;
  // Stands upright. The front wall's face is y = 0 and any frame is outside it.
  function box(b) {
    const z = sizes(b), H = b.height, W = b.width, D = b.depth, lid = b.lid ? lidSizes(b) : null, seat = H - b.lid, ledge = ledgeOf(b);
    const out = [[0, 0, W, D, H]], levels = [], pins = [], dents = [], reliefs = [];
    const plated = s => b.walls[s] === 'plate', thick = z.slot + b.lip;
    if (lid) out.push([RIM, 0, W - RIM, D - RIM, seat]);
    if (b.layout) { // a slab as high as the dividers, with the sections cut out of it
      if (ledge) out.push([b.wall, b.wall, W - b.wall, D - b.wall, restOf(b)]);
      out.push([b.wall + ledge, b.wall, W - b.wall - ledge, D - b.wall, dividerTop(b)]);
      for (const s of insideOf(b).sections) out.push([s.x0, s.y0, s.x1, s.y1, floorOf(b, s)]);
    }
    const holes = roundHoles(holesOf(b)); out.push(...holes.rects); pins.push(...holes.pins);
    const cutouts = cutoutsOf(b), leaning = new Map();
    const cutOut = (...shape) => {
      const { rects, sides, heights } = cutoutShape(...shape);
      out.push(...rects); levels.push(...heights); pins.push(...sides.map(s => s.corner));
      for (const s of sides) leaning.set(s.corner.join(), s);
    };
    const loose = b.loose && looseIn(b), taken = new Set(loose?.plates.flatMap(p => p.run.map(e => e.id)));
    for (const c of cutouts) if (!c.side && !taken.has(c.id)) cutOut({ ...c, at: c.middle }, c.along === 'x' ? (u, v) => [u, v] : (u, v) => [v, u], ...c.along === 'x' ? [c.y0, c.y1] : [c.x0, c.x1], []);
    const patterned = SIDES.filter(s => patterns.list[b.walls[s]]);
    const cell = max(0.5, sqrt(patterned.reduce((a, s) => a + onSide(b, s).run * H, 0) / 250000));
    SIDES.forEach((s, n) => {
      const { run, out: turn, into } = onSide(b, s), top = lid && s === 'front' ? seat : H;
      const add = (u0, v0, u1, v1, h) => { const [p, q] = [turn(u0, v0), turn(u1, v1)]; out.push([min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1]), h]); };
      const next = SIDES[(n + 1) % 4], before = SIDES[(n + 3) % 4], own = cutouts.filter(c => c.side === s).map(c => ({ ...c, at: into((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2)[0] })), ends = [];
      if (b.walls[s] === 'ribs') {
        const plain = 4, from = plated(before) ? plain : 0, room = run - from - (plated(next) ? plain : 0); // smooth strip beside a frame
        const count = floor((room - b.ribWidth) / b.ribPitch) + 1, used = (count - 1) * b.ribPitch + b.ribWidth;
        // A rib that a cutout meets is cut off level, all across, where it comes nearest to the
        // middle. One that only just does is made to stop short of it, or it would be a sliver.
        const clear = u => own.reduce((u, { at, width }) => abs(abs(u - at) - width / 2) < 0.05 ? at + (u < at ? -1 : 1) * (width / 2 + 0.05) : u, u);
        for (let i = 0; i < count; i++) {
          const u = from + (room - used) / 2 + i * b.ribPitch, [u0, u1] = [clear(u), clear(u + b.ribWidth)];
          ends.push(u0, u1);
          add(u0, -b.ribDepth, u1, 0, min(top, ...own.map(c => cutoutHeight(c, max(0, u0 - c.at, c.at - u1)))));
        }
      } else if (patterns.list[b.walls[s]]) {
        const line = to => { const n = Math.ceil((to - 2 * BORDER) / cell); return Array.from({ length: n + 1 }, (_, i) => BORDER + (to - 2 * BORDER) * i / n); };
        const us = line(run), zs = line(top), far = (u, h) => min(...own.map(c => fromCutout(c, u, h)));
        reliefs.push({
          us, zs, depth: patterns.height(b.walls[s], b.pattern, run, top, BORDER, far),
          tall: us.slice(1).map((u, i) => own.length ? zs.filter((h, j) => j && min(far(us[i], h), far(u, h)) > 1).length : zs.length - 1), // up to 1 mm from a cutout, where nothing stands out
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
      for (const c of own) {
        cutOut(c, turn, 0, b.wall, ends);
        if (ledgeAt(b, s) && c.bottom < restOf(b) - 1e-3) cutOut(c, turn, b.wall, b.wall + ledge, ends, restOf(b)); // as much of the ledge as it reaches down into
      }
    });
    if (loose) out.push(...loose.cuts);
    if (lid) for (const x of [RIM, W - RIM]) for (const d of [-2.5, -0.8, 0.8, 2.5]) pins.push([x, lid.front + lid.click + d]);
    const bend = ([x, y, h]) => {
      const dent = dents.find(d => close(d[0], x) && close(d[1], y) && close(d[2], h));
      if (dent) return [dent[3], dent[4], h];
      const round = holes.bend([x, y, h]);
      if (round) return round;
      const side = leaning.get(x + ',' + y);
      if (side && h >= side.low) return [...side.place(h), h];
      if (!lid || h < seat - 1e-3 || y > D - RIM + 1e-3) return [x, y, h];
      const lean = LEAN * (h - seat) / b.lid, left = close(x, RIM), right = close(x, W - RIM);
      const inward = lean - (LID_CLICK + 0.15) * bump(y - lid.front - lid.click, 0.8, 2.5);
      return [left ? x + inward : right ? x - inward : x, close(y, D - RIM) && x > RIM - 1e-3 && x < W - RIM + 1e-3 ? y - lean : y, h];
    };
    return solid(out, { levels, pins, bend, reliefs, pockets: recessesOf(b), pocketDepth: b.recess?.depth });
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

  return { box, cap };
}
