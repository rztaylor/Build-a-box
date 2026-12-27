// The box's own parts: the box, its sliding lid, the caps that close its frames,
// and a small fit test. `solid` comes from the shared engine and turns rectangles
// into a mesh; `patterns` is the gallery for the walls. The page also runs this
// whole function inside its Web Worker.
function makeBoxParts(solid, patterns) {
  const { abs, min, max, hypot, sqrt, floor, sin, cos, PI } = Math, close = (a, b) => abs(a - b) < 1e-3;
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
  // Sizes shared by every part. The outer strip of the frame closes the groove
  // at the sides and bottom; the rest of the frame is the lip in front of it.
  const STRIP = 3, SPRING = 0.8, SLIT = 0.7, CLICK = 0.3, NUB_FROM_TOP = 1.4;
  // The lid slides in from the front, over a lower cap on the front frame, and its
  // edge makes up the rest of the frame's top. It sits between two rims, thin at
  // the bottom and leaning in by LEAN at the top.
  const RIM = 1.8, LEAN = 1.2, LID_SPRING = 1.2, LID_CLICK = 0.4;
  const BORDER = 3; // the smooth strip round a patterned wall
  function sizes(b, side = 'front') {
    const reach = b.frame - STRIP, { run } = onSide(b, side); // reach: how far the base layer goes behind the lip
    const lidded = b.lid > 0 && side === 'front', top = b.height - b.frame - b.gap, raised = raisedBy(b);
    return {
      reach, slot: b.plate + b.gap, run, lidded,
      pictureWidth: run - 2 * b.frame - 2 * b.gap, pictureHeight: top - b.frame - b.gap,
      tongueWidth: run - 2 * STRIP - 2 * b.gap, tongueHeight: top - STRIP,
      left: STRIP + b.gap, bottom: STRIP, capAt: top, capHeight: b.frame - (lidded ? b.lid : 0),
      patternHeight: b.height - (lidded ? b.lid : 0) - 2 * BORDER,
      raised, sectionHeight: b.height - b.lid - b.floor, raisedHeight: b.height - b.lid - b.floor - raised, // above the floor, and above a raised front row
    };
  }
  // ---------- how an inside is divided ----------
  // Columns or rows laid side by side from `start`, with a divider between two. `sizes`
  // has the size of each, or null for those that share what the others leave. If none
  // does, `spare` is how much is left over, below zero if there is too little room, and
  // a difference that cannot be measured goes to the last one.
  function lineUp(start, room, sizes, divider) {
    const autos = sizes.filter(v => v === null).length, left = room - (sizes.length - 1) * divider - sizes.reduce((sum, v) => sum + (v ?? 0), 0);
    const each = autos ? left / autos : 0, exact = !autos && abs(left) <= 0.02, last = sizes.length - 1;
    let set = 0, before = 0; // the sizes that are set so far, with their dividers, and how many automatic ones
    const lines = sizes.map((v, i) => {
      const from = start + set + before * (each + divider), size = (v ?? each) + (exact && i === last ? left : 0);
      if (v === null) before++; else set += v + divider;
      return { from, to: from + size, size, auto: v === null };
    });
    return { lines, spare: autos || exact ? 0 : left };
  }
  // Divides a space into sections: that inside the box, or inside anything else. The
  // space is { left, front, width, depth, divider } in mm, and the layout has the sizes
  // of its columns and rows for lineUp, and `merged`, rectangles of cells as
  // [column, row, across, down], counted from the front left. What of these is beyond
  // the last column or row is not used. Gives, besides the space:
  //   columns, rows   { from, to, size, auto } for each, and `spare` for both
  //   sections        { id, column, row, across, down } and their place, x0 to x1 and
  //                   y0 to y1, those in front first
  //   edges           what is between them: each stretch of a divider, or of the inner
  //                   face of an outside wall, with the same section all along on each
  //                   side. `along` is 'x' if it runs from left to right, or 'y', and
  //                   `between` the ids of the sections before and after it, null for
  //                   outside. The posts where dividers meet belong to none
  // Ids come from the front left cell, so that adding columns or rows changes none:
  // s1,0 is the section that starts in column 1 of row 0, x1,0 the divider to the right
  // of that cell, y1,0 the one behind it, and front1, back1, left0 and right0 the walls.
  function layOut(space, layout) {
    const { left, front, width, depth, divider } = space, across = lineUp(left, width, layout.columns, divider), along = lineUp(front, depth, layout.rows, divider);
    const columns = across.lines, rows = along.lines, C = columns.length, R = rows.length, sections = [], cells = new Array(C * R);
    const at = (c, r) => c < 0 || r < 0 || c >= C || r >= R ? null : cells[r * C + c];
    const place = (column, row, wide, deep) => {
      const s = { id: `s${column},${row}`, column, row, across: wide, down: deep, x0: columns[column].from, y0: rows[row].from, x1: columns[column + wide - 1].to, y1: rows[row + deep - 1].to };
      for (let r = row; r < row + deep; r++) cells.fill(s, r * C + column, r * C + column + wide);
    };
    for (const [c, r, wide, deep] of layout.merged) if (c < C && r < R) place(c, r, min(wide, C - c), min(deep, R - r));
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      if (!at(c, r)) place(c, r, 1, 1);
      const s = at(c, r); if (s.column === c && s.row === r) sections.push(s);
    }
    // The dividers after each of `lines`, and the wall on either side of them. `pair`
    // gives the sections on each side of line i at step j along it.
    const edges = (lines, steps, space0, space1, pair, id, shape) => Array.from({ length: lines.length + 1 }, (_, i) => {
      const found = [], from = i ? lines[i - 1].to : space0, to = i < lines.length ? lines[i].from : space1;
      for (let j = 0, was = []; j < steps.length; j++) {
        const now = pair(i, j);
        if (now[0] !== now[1]) {
          if (now[0] === was[0] && now[1] === was[1]) found.at(-1).end = steps[j].to;
          else found.push({ id: id(i, j), between: now.map(s => s && s.id), start: steps[j].from, end: steps[j].to });
        }
        was = now;
      }
      return found.map(({ start, end, ...e }) => ({ ...e, ...shape(from, start, to, end) }));
    }).flat();
    return {
      space, columns, rows, spare: { columns: across.spare, rows: along.spare }, sections,
      edges: [
        ...edges(columns, rows, left, left + width, (i, j) => [at(i - 1, j), at(i, j)], (i, j) => i === 0 ? `left${j}` : i === C ? `right${j}` : `x${i - 1},${j}`, (x0, y0, x1, y1) => ({ along: 'y', x0, y0, x1, y1 })),
        ...edges(rows, columns, front, front + depth, (i, j) => [at(j, i - 1), at(j, i)], (i, j) => i === 0 ? `front${j}` : i === R ? `back${j}` : `y${j},${i - 1}`, (y0, x0, y1, x1) => ({ along: 'x', x0, y0, x1, y1 })),
      ],
    };
  }
  const spaceIn = b => ({ left: b.wall, front: b.wall, width: b.width - 2 * b.wall, depth: b.depth - 2 * b.wall, divider: b.divider });
  const insideOf = b => layOut(spaceIn(b), b.layout);
  // A section wholly in the front row can be raised. One that goes further back has one
  // level floor, down where the rest is.
  const floorOf = (b, { row, down }) => b.floor + (row === 0 && down === 1 ? b.raise : 0);
  const isRaised = (b, section) => floorOf(b, section) > b.floor;
  const raisedBy = b => b.raise && b.layout && insideOf(b).sections.some(s => isRaised(b, s)) ? b.raise : 0; // how far, or 0 if no section is
  // ---------- holes in the floor ----------
  // A round hole goes right through the floor in the middle of its section, to push what is
  // in there up from below. `b.holes` has the ids of the sections with one, `at`, and the
  // `width` they share, or is null. A raised section has none, as its floor is solid and the
  // hole would be a deep shaft. Each is [x, y, radius]. Whatever else goes through the floor,
  // cuts into it or lies on it must go by them.
  const holeIn = (b, s) => b.holes?.at.includes(s.id) && !isRaised(b, s) ? [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, b.holes.width / 2] : null;
  const holesOf = b => b.holes ? insideOf(b).sections.map(s => holeIn(b, s)).filter(Boolean) : [];
  // ---------- finger cutouts ----------
  // A cutout is a U cut down from the top of an outside wall or a divider, all through it
  // and in the middle of its edge. Its sides are straight, with a round corner at the foot
  // of each that is as big as will fit. `b.cutouts` has the ids of the edges with one, `at`,
  // and the `width` and `depth` they share, or is null.
  const sideOf = edge => SIDES.find(s => edge.id.startsWith(s)); // none for a divider
  const dividerTop = b => min(b.lid ? b.height - b.lid - 0.4 : b.height, b.floor + (b.dividerHeight ?? Infinity));
  // Why an edge can have none, if so: its wall has a frame, or a rim that holds the lid.
  // The front wall lies wholly under the lid, so it can have one.
  function cutoutBar(b, edge) {
    const side = sideOf(edge);
    return !side ? null : b.walls[side] === 'plate' ? 'plate' : b.lid && side !== 'front' ? 'lid' : null;
  }
  // Where the cutout of an edge lies: x0 to x1 and y0 to y1 at its top, and how high its
  // `top` and `bottom` are. `middle` is halfway along its edge, `round` the radius at its
  // foot, and `side` its outside wall. Null if the edge has none. Whatever else is cut from
  // a wall, or holds on to it, goes by this.
  function cutoutOn(b, edge) {
    if (!b.cutouts?.at.includes(edge.id) || cutoutBar(b, edge)) return null;
    const { width, depth } = b.cutouts, side = sideOf(edge), top = side ? b.height - b.lid : dividerTop(b), { along } = edge;
    const place = { x0: side === 'left' ? 0 : edge.x0, y0: side === 'front' ? 0 : edge.y0, x1: side === 'right' ? b.width : edge.x1, y1: side === 'back' ? b.depth : edge.y1 };
    const middle = (edge[along + 0] + edge[along + 1]) / 2;
    return { id: edge.id, side, along, ...place, [along + 0]: middle - width / 2, [along + 1]: middle + width / 2, middle, width, round: min(width / 2, depth), top, bottom: top - depth };
  }
  const cutoutsOf = b => b.cutouts ? insideOf(b).edges.map(e => cutoutOn(b, e)).filter(Boolean) : [];
  // The curve of a cutout both ways: how high it is this far from its middle, and how far
  // from its middle it is at this height.
  function cutoutHeight({ width, round, top, bottom }, from) {
    const x = from - (width / 2 - round), rise = x > 0 ? round - sqrt(max(0, round * round - x * x)) : 0;
    return from > width / 2 - 1e-6 ? top : tidy(bottom + (rise < 0.01 ? 0 : rise));
  }
  const cutoutReach = ({ width, round, bottom }, h) => width / 2 - round + sqrt(round * round - min(round, max(0, bottom + round - h)) ** 2);
  // How far a point of a wall is from a cutout that is `at` this place along it.
  function fromCutout({ at, width, round, bottom }, u, h) {
    const x = abs(u - at) - width / 2 + round, y = bottom + round - h;
    return hypot(max(x, 0), max(y, 0)) + min(max(x, y), 0) - round;
  }
  // What makes a cutout that is `at` this place along its wall: rectangles to lay on it,
  // `heights` to have corners at, and its `sides`. Those start upright, at a `corner`, and
  // are moved to where the curve is at each height from `low` up. `turn` and `v0` to `v1`
  // place it all. `ends` are the points along the wall's face where ribs end, which must
  // stay where they are. So there is a side between each two of them, which keeps a hair
  // away from both, as it does from the other side in the middle.
  function cutoutShape(cut, turn, v0, v1, ends) {
    const HAIR = 0.02, { at, width, round, bottom } = cut, half = width / 2, rects = [], sides = [], steps = Math.ceil(PI / 4 / sqrt(0.1 / round)); // less than 0.05 mm from round
    for (const way of [-1, 1]) {
      const kept = [0, ...ends.map(u => way * (u - at)).filter(s => s > 0 && s < half).sort((a, b) => a - b), half], low = kept.map(s => cutoutHeight(cut, s));
      for (let i = kept.length - 2; i >= 0; i--) { // the inner ones over the outer ones
        const middle = at + way * (kept[i] + kept[i + 1]) / 2, [p, q] = [turn(at, v0), turn(middle, v1)];
        rects.push([min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1]), low[i]]);
        const from = kept[i] + HAIR, to = kept[i + 1] - (kept[i + 1] < half ? HAIR : 0);
        if (low[i] < low[i + 1]) for (const v of [v0, v1]) sides.push({ corner: turn(middle, v).map(tidy), low: low[i], place: h => turn(at + way * max(from, min(to, cutoutReach(cut, h))), v).map(tidy) });
      }
    }
    return { rects, sides, heights: Array.from({ length: steps }, (_, i) => bottom + round * (1 - cos((i + 1) / steps * PI / 2))) };
  }
  // Where the lid is, and where its springs click, measured from the front.
  function lidSizes(b) {
    const z = sizes(b), front = b.walls.front === 'plate' ? -z.slot - b.lip : 0, length = b.depth - RIM - b.gap - front;
    const spring = min(24, length - 10);
    return { front, length, width: b.width - 2 * RIM - 2 * b.gap, left: RIM + b.gap, seat: b.height - b.lid, spring, click: 3 + spring / 2 };
  }
  // The area of the lid that its pull takes up, as [x0, y0, x1, y1] from the lid's
  // front left corner, or null without one. Whatever else goes on the lid keeps clear
  // of it. Each fits the smallest lid there is.
  function pullArea(b) {
    const { width } = lidSizes(b), [wide, front, back] = { ridge: [min(60, width * 0.5), 7, 10], scoop: [26, 4, 16], notch: [26, 0, 16] }[b.pull] || [];
    return wide ? [(width - wide) / 2, front, (width + wide) / 2, back] : null;
  }
  // The scoop and the notch are hollows in the top. One leaves UNDER of the lid beneath
  // it, is no deeper than DEEPEST, and must be CATCH deep to be of use.
  const UNDER = 0.8, CATCH = 1.6, DEEPEST = 4;
  const leastLid = pull => ['scoop', 'notch'].includes(pull) ? tidy(UNDER + CATCH) : 0; // the thinnest lid that can have it
  // How much room there is for text in the middle of the lid, clear of the pull.
  function lidRoom(b) {
    const { width, length } = lidSizes(b), area = pullArea(b);
    return { width: width - 10, height: length - 2 * (area ? area[3] + 2 : 5) };
  }
  // A bump that rises and falls along an edge: 1 in the middle, 0 at its ends.
  const bump = (d, flat, end) => max(0, min(1, (end - abs(d)) / (end - flat)));
  // Stands upright. The front wall's face is y = 0 and any frame is outside it.
  function box(b) {
    const z = sizes(b), H = b.height, W = b.width, D = b.depth, lid = b.lid ? lidSizes(b) : null, seat = H - b.lid;
    const out = [[0, 0, W, D, H]], levels = [], pins = [], dents = [], reliefs = [];
    const plated = s => b.walls[s] === 'plate', thick = z.slot + b.lip;
    if (lid) out.push([RIM, 0, W - RIM, D - RIM, seat]);
    if (b.layout) { // a slab as high as the dividers, with the sections cut out of it
      out.push([b.wall, b.wall, W - b.wall, D - b.wall, dividerTop(b)]);
      for (const s of insideOf(b).sections) out.push([s.x0, s.y0, s.x1, s.y1, floorOf(b, s)]);
    }
    const holes = roundHoles(holesOf(b)); out.push(...holes.rects); pins.push(...holes.pins);
    const cutouts = cutoutsOf(b), leaning = new Map();
    const cutOut = (...shape) => {
      const { rects, sides, heights } = cutoutShape(...shape);
      out.push(...rects); levels.push(...heights); pins.push(...sides.map(s => s.corner));
      for (const s of sides) leaning.set(s.corner.join(), s);
    };
    for (const c of cutouts) if (!c.side) cutOut({ ...c, at: c.middle }, c.along === 'x' ? (u, v) => [u, v] : (u, v) => [v, u], ...c.along === 'x' ? [c.y0, c.y1] : [c.x0, c.x1], []);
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
      for (const c of own) cutOut(c, turn, 0, b.wall, ends);
    });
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
    return solid(out, { levels, pins, bend, reliefs });
  }
  // ---------- the pull of the lid ----------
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
  // The outline of a hollow: straight in front, with rounded corners, and half an
  // ellipse behind, `back` deep.
  const hollow = (x, half, front, corner, back) => [
    ...arc(x + half - corner, front + corner, corner, corner, -90, 0, 4),
    ...arc(x, front + corner, half, back, 0, 180, 16).slice(1),
    ...arc(x - half + corner, front + corner, corner, corner, 180, 270, 4).slice(1),
  ];
  // What makes the pull: rectangles to lay on the lid, points to keep, and how to
  // move them. The lid slides out towards the front, so a finger pulls on whatever
  // faces the back.
  const PULLS = {
    // Rounded over the top and at both ends. Its sides start upright, to hold on to.
    ridge(b, area) {
      const [x0, y0, x1, y1] = area, y = (y0 + y1) / 2, half = (y1 - y0) / 2, END = 4, STEPS = 6, angle = n => n / STEPS * 80;
      const outline = (n, by) => {
        const across = cos(angle(n) * PI / 180), end = END * across - by, side = half * across - by;
        return [...arc(x1 - END, y, end, side, -90, 90, 8), ...arc(x0 + END, y, end, side, 90, 270, 8)];
      };
      return nested(area, STEPS, outline, n => b.lid + 2.4 * sin(angle(n) * PI / 180) / sin(angle(STEPS) * PI / 180));
    },
    // Slopes gently down from the back and the sides to a steep front with a rounded
    // foot, which the thumb pulls against.
    scoop(b, area) {
      const [x0, y0, x1, y1] = area, x = (x0 + x1) / 2, deep = min(b.lid - UNDER, DEEPEST), CORNER = 4, STEPS = 8, LAST = 0.15;
      const out = n => 1 - n / STEPS * (1 - LAST), down = n => (1 - out(n) ** 2) / (1 - LAST ** 2); // how far out from the deepest part, and how far down
      const outline = (n, by) => hollow(x, (x1 - x0) / 2 * (0.6 + 0.4 * out(n)) - by, y0 + 0.15 * deep * down(n) + 0.35 * (n / STEPS) ** 2 + by, CORNER, (y1 - y0 - CORNER) * out(n) - 2 * by);
      return nested(area, STEPS, outline, n => b.lid - deep * down(n));
    },
    // A hollow of the same size with a flat floor, open at the front edge. A finger
    // lies in the opening and pulls against the lid on both sides of it. The floor
    // stays, so it does not matter whether a wall or a cap is beneath it, and the box
    // stays closed.
    notch(b, area) {
      const [x0, y0, x1, y1] = area, x = (x0 + x1) / 2, half = (x1 - x0) / 2, deep = min(b.lid - UNDER, DEEPEST), MOUTH = 4.5, BAR = 4, ROUND = 1.5, CORNER = 4;
      const outline = drawn => { // in from the slope at the sides and the back
        const right = [...arc(MOUTH + ROUND, ROUND, ROUND, ROUND, 270, 180, 4), ...arc(MOUTH + ROUND, BAR - ROUND, ROUND, ROUND, 180, 90, 4)];
        return [...right.map(([u, v]) => [x + u, y0 + v]), ...hollow(x, half - 0.4 * drawn, y0 + BAR, CORNER, y1 - y0 - BAR - CORNER - 1.2 * drawn), ...right.reverse().map(([u, v]) => [x - u, y0 + v])];
      };
      const start = outline(0), edges = along([[x + MOUTH, y0], [x + MOUTH, y0 + BAR], [x1, y0 + BAR], [x1, y1], [x0, y1], [x0, y0 + BAR], [x - MOUTH, y0 + BAR], [x - MOUTH, y0]], start.length);
      return { rects: [[x - MOUTH, y0, x + MOUTH, y0 + BAR, b.lid - deep], [x0, y0 + BAR, x1, y1, b.lid - deep]], ...sloped([{ edges, start, end: outline(deep), from: b.lid, to: b.lid - deep }]) };
    },
    none: () => ({ rects: [], pins: [], bend: () => null }),
  };
  // Lies as it prints, front edge first. Its sides and back slope to match the
  // rims, and a slit behind each front corner leaves a thin spring with a nub.
  // `letters` is a map of the text, which is raised or sunk by `text.depth`.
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
  // A short piece of each kind of join used, with its own small plate, cap and lid. The
  // lid has the pull of the real one, so that it can be tried too.
  function fitTest(b, capped) {
    const plain = { front: 'plain', right: 'plain', back: 'plain', left: 'plain' }, parts = [];
    const plate = m => { const z = sizes(m); return solid([[0, 0, z.tongueWidth, z.tongueHeight, b.plate], [z.reach, z.reach + b.gap, z.tongueWidth - z.reach, z.tongueHeight, b.plate + b.step]]); };
    if (capped) {
      const m = { ...b, width: 44, height: 2 * b.frame + 16, depth: 5, lid: 0, layout: null, cutouts: null, holes: null, walls: { ...plain, front: 'plate' } };
      parts.push(box(m), plate(m), cap(m));
    }
    if (b.lid) {
      const front = b.walls.front === 'plate' ? 'plate' : 'plain';
      const m = { ...b, width: 44, height: front === 'plate' ? 2 * b.frame + 16 : 8 + b.lid, depth: 36, wall: 3, floor: 1, layout: { columns: [null], rows: [null], merged: [] }, raise: 0, dividerHeight: null, cutouts: null, holes: null, letters: null, walls: { ...plain, front } };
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

  return { sizes, lineUp, layOut, spaceIn, insideOf, floorOf, isRaised, holeIn, holesOf, cutoutBar, cutoutOn, lidRoom, pullArea, leastLid, onSide, sides: SIDES, make: makeParts };
}
