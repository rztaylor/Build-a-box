// The box's own parts: the box, its sliding lid, the trays that lift out of its top, the
// dividers that can be taken out, the floors that lift out, the caps that close its frames,
// and a small fit test.
// `solid` comes from the shared engine and turns rectangles into a mesh; `patterns` is
// the gallery for the walls and the lid. The page also runs this whole function inside its
// Web Worker.
function makeBoxParts(solid, patterns) {
  const { abs, min, max, hypot, sqrt, floor, sin, cos, atan2, PI } = Math, close = (a, b) => abs(a - b) < 1e-3;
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
      raised, sectionHeight: ceilingOf(b) - b.floor, raisedHeight: ceilingOf(b) - b.floor - raised, // above the floor, and above a raised front row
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
  // The ledges that a tray rests on, if it does, take some of the width.
  const spaceIn = b => ({ left: b.wall + ledgeOf(b), front: b.wall, width: b.width - 2 * b.wall - 2 * ledgeOf(b), depth: b.depth - 2 * b.wall, divider: b.divider });
  const insideOf = b => layOut(spaceIn(b), b.layout);
  // A section wholly in the front row can be raised. One that goes further back has one
  // level floor, down where the rest is.
  const floorOf = (b, { row, down }) => b.floor + (row === 0 && down === 1 ? b.raise : 0);
  const isRaised = (b, section) => floorOf(b, section) > b.floor;
  const raisedBy = b => b.raise && b.layout && insideOf(b).sections.some(s => isRaised(b, s)) ? b.raise : 0; // how far, or 0 if no section is
  // ---------- the trays that lift out ----------
  // Shallow trays with sections of their own, one on the other, each as wide and deep as the
  // box. `b.trays` has everything they share that is a number, as TRAY in settings.js
  // describes it, and `list`, the depth inside and the `layout` of each, the top one first.
  // Or it is null. The lowest rests `on` a 'ledge', on the 'dividers' or on the 'floor'. The
  // ledge is a step along the whole of the left and the right wall, `ledge` wide. As parts
  // have one height at each point, it goes all the way down to the floor. So the sections
  // lie between the two, and everything about them follows. No divider reaches higher than
  // the lowest tray, whatever that rests on.
  const ledgeOf = b => b.trays?.on === 'ledge' ? b.trays.ledge : 0, ledgeAt = (b, side) => side === 'left' || side === 'right' ? ledgeOf(b) : 0;
  const stackOf = ({ trays: { list, floor } }) => list.reduce((sum, t) => sum + floor + t.depth, 0); // how high they are together
  // How high the underside of the lowest is. They stand on the floor, or on dividers whose
  // height is given, and otherwise the top one is just below the lid or the rim.
  function restOf(b) {
    const { on, below } = b.trays;
    return on === 'floor' ? b.floor + raisedBy(b) : on === 'dividers' && b.dividerHeight !== null ? b.floor + b.dividerHeight : b.height - b.lid - below - stackOf(b);
  }
  const ceilingOf = b => b.trays ? restOf(b) : b.height - b.lid; // what is above the sections: the lowest tray, the lid or the rim
  // How a tray is gripped: by a finger hold in the middle of each of the two sides furthest
  // apart, open to the wall of the box, as wide as the tab of a lifting floor and with the
  // same room for a finger. It has a floor, so that nothing falls through. Fingers in both
  // press inwards and lift. A nook beside one that is narrower than NOOK is filled in, and
  // at least `least` of a section must be left past it.
  const NOOK = 5;
  // The trays of a box, the top one first, whether they can be held or not, which the rules
  // say. Each is:
  //   length, width, high   its size, and `floor`, how thick that is
  //   at       where its lowest corner goes in the box
  //   inside   its layout, from its own front left corner
  //   along    which way the holds are from each other, 'x' or 'y'
  //   holds    the holds, as [x0, y0, x1, y1], and `blocks` the same with their walls
  //   wide     how wide they are, and `fills` what they and their walls take of the sections
  //   cramped  the sections that they leave too little of, each with how much is `missing`
  function traysIn(b) {
    if (!b.trays) return [];
    const { list, floor, clear } = b.trays, laid = new Map(), place = b.wall + clear;
    let top = restOf(b) + stackOf(b);
    return list.map(({ depth, layout }) => {
      const key = JSON.stringify(layout), high = floor + depth; if (!laid.has(key)) laid.set(key, trayOf(b, layout)); // as they are often all alike
      top -= high;
      return { ...laid.get(key), high, at: [place, place, top] };
    });
  }
  function trayOf(b, layout) {
    const { floor, wall, divider, clear, least } = b.trays, [length, width] = [b.width, b.depth].map(v => v - 2 * b.wall - 2 * clear), inside = layOut({ left: wall, front: wall, width: length - 2 * wall, depth: width - 2 * wall, divider }, layout);
    const along = length > width - 1e-3 ? 'x' : 'y', v = along === 'x' ? 'y' : 'x', [long, across] = along === 'x' ? [length, width] : [width, length];
    const reach = TAB.finger - clear, wide = min(TAB.wide, across - 2 * wall), from = (across - wide) / 2, to = from + wide, ends = by => [[0, reach + by], [long - reach - by, long]], areas = by => ends(by).map(([u0, u1]) => lying(along, u0, from - by, u1, to + by));
    const fills = [], cramped = [];
    for (const s of inside.sections) {
      const [u0, u1, v0, v1] = [s[along + 0], s[along + 1], s[v + 0], s[v + 1]], before = from - wall - v0, after = v1 - to - wall; // what is left of it in front of a hold and behind it
      if (before > v1 - v0 - 1e-6 || after > v1 - v0 - 1e-6) continue;
      const met = ends(wall).map(([a, c]) => a < u1 - 1e-6 && c > u0 + 1e-6), past = [met[0] ? ends(wall)[0][1] : u0, met[1] ? ends(wall)[1][0] : u1], left = past[1] - past[0];
      if (!met[0] && !met[1]) continue;
      const [start, end] = [before < NOOK ? v0 : from - wall, after < NOOK ? v1 : to + wall], spare = [start - v0, v1 - end];
      met.forEach((is, i) => { if (is) fills.push(lying(along, i && left >= NOOK ? past[1] : u0, start, i || left < NOOK ? u1 : past[0], end)); });
      if (left < least - 1e-6 && !(min(...spare) < 1e-6 && max(...spare) > least - 1e-6)) cramped.push({ section: s, missing: least - left });
    }
    return { length, width, floor, inside, along, holds: areas(0), blocks: areas(wall), wide, fills, cramped };
  }
  // Prints as it lies.
  function tray({ length, width, high, floor, inside, holds, fills }) {
    return solid([[0, 0, length, width, high], ...inside.sections.map(s => [s.x0, s.y0, s.x1, s.y1, floor]), ...fills.map(area => [...area, high]), ...holds.map(area => [...area, floor])]);
  }
  // The trays as parts, those that are alike as one. The mesh has their `places`, each with
  // `at` and its `number` in the list, which begins with 1 at the top.
  function trayParts(b) {
    const all = traysIn(b);
    return alike(all.map((t, id) => { const own = [t.high, t.inside.sections.map(s => [s.x0, s.y0, s.x1, s.y1])]; return { id, shape: t, own, back: own, at: t.at }; }))
      .map(({ id, shape, places }) => ({ id, mesh: { ...tray(shape), places: places.map(({ at }) => ({ at, number: all.findIndex(t => t.at === at) + 1 })) } }));
  }
  // Whether the fixed dividers alone hold the trays level: they reach it, and the area they
  // span has in it a load that lies `near` a corner of a tray, 20 mm from both sides, or a
  // quarter of the way in if that is less. So it does not tip with only one end filled. Both
  // are taken as they are at worst if the trays are pushed right over.
  function trayHeld(b) {
    const [x0, y0, x1, y1] = [b.wall, b.wall, b.width - b.wall, b.depth - b.wall], kept = 2 * b.trays.clear;
    if (dividerTop(b) < restOf(b) - 1e-6) return false;
    const spots = insideOf(b).edges.filter(e => !sideOf(e) && !b.loose?.at.includes(e.id)).map(e => [max(e.x0, x0 + kept), max(e.y0, y0 + kept), min(e.x1, x1 - kept), min(e.y1, y1 - kept)]).filter(([a, c, d, e]) => a < d && c < e).flatMap(([a, c, d, e]) => [[a, c], [d, c], [d, e], [a, e]]);
    const [near, deep] = [x1 - x0, y1 - y0].map(size => min(20, (size - kept) / 4));
    // A point is within what the spots span if they leave no half turn round it free.
    const within = (x, y) => { const turns = spots.map(([a, c]) => atan2(c - y, a - x)).sort((p, q) => p - q); return turns.length > 2 && turns.every((turn, i) => (i ? turn - turns[i - 1] : turn - turns.at(-1) + 2 * PI) < PI + 1e-9); };
    return [x0 + near, x1 - near].every(x => [y0 + deep, y1 - deep].every(y => within(x, y)));
  }
  // ---------- holes in the floor ----------
  // A round hole goes right through the floor in the middle of its section, to push what is
  // in there up from below. `b.holes` has the ids of the sections with one, `at`, and the
  // `width` they share, or is null. A raised section has none, as its floor is solid and the
  // hole would be a deep shaft. Each is [x, y, radius]. Whatever else goes through the floor,
  // cuts into it or lies on it must go by them.
  const holeIn = (b, s) => b.holes?.at.includes(s.id) && !isRaised(b, s) ? [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, b.holes.width / 2] : null;
  const holesOf = b => b.holes ? insideOf(b).sections.map(s => holeIn(b, s)).filter(Boolean) : [];
  // ---------- recesses under the base ----------
  // The round recesses under the base, as [x, y, radius] each, those in front first, or
  // none. They are as far from two edges of the base, which is the box itself without the
  // frames, ribs and patterns that stand out from its walls. Whatever else goes through
  // the floor or cuts into the base must keep clear of them.
  function recessesOf({ width, depth, recess }) {
    if (!recess) return [];
    const { inset, radius } = recess;
    return [inset, depth - inset].flatMap(y => [inset, width - inset].map(x => [x, y, radius]));
  }
  // ---------- finger cutouts ----------
  // A cutout is a U cut down from the top of an outside wall or a divider, all through it
  // and in the middle of its edge. Its sides are straight, with a round corner at the foot
  // of each that is as big as will fit. `b.cutouts` has the ids of the edges with one, `at`,
  // and the `width` and `depth` they share, or is null.
  const sideOf = edge => SIDES.find(s => edge.id.startsWith(s)); // none for a divider
  const dividerTop = b => min(b.lid ? b.height - b.lid - 0.4 : b.height, b.floor + (b.dividerHeight ?? Infinity), b.trays ? restOf(b) : Infinity);
  const plateTop = b => b.trays ? min(dividerTop(b), restOf(b) - 0.4) : dividerTop(b); // of one that can be taken out, which must not lift the trays off what they rest on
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
  // away from both, as it does from the other side in the middle. What is to be cut is only
  // as `high` as this, if that is given, and where the curve is above it nothing is.
  function cutoutShape(cut, turn, v0, v1, ends, high = Infinity) {
    const HAIR = 0.02, { at, width, round, bottom } = cut, half = width / 2, rects = [], sides = [], steps = Math.ceil(PI / 4 / sqrt(0.1 / round)); // less than 0.05 mm from round
    for (const way of [-1, 1]) {
      const kept = [0, ...ends.map(u => way * (u - at)).filter(s => s > 0 && s < half).sort((a, b) => a - b), half], low = kept.map(s => cutoutHeight(cut, s));
      for (let i = kept.length - 2; i >= 0; i--) { // the inner ones over the outer ones
        if (low[i] > high - 1e-3) continue;
        const middle = at + way * (kept[i] + kept[i + 1]) / 2, [p, q] = [turn(at, v0), turn(middle, v1)];
        rects.push([min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1]), low[i]]);
        const from = kept[i] + HAIR, to = kept[i + 1] - (kept[i + 1] < half ? HAIR : 0);
        if (low[i] < low[i + 1]) for (const v of [v0, v1]) sides.push({ corner: turn(middle, v).map(tidy), low: low[i], place: h => turn(at + way * max(from, min(to, cutoutReach(cut, h))), v).map(tidy) });
      }
    }
    return { rects, sides, heights: Array.from({ length: steps }, (_, i) => bottom + round * (1 - cos((i + 1) / steps * PI / 2))) };
  }
  // ---------- dividers that can be taken out ----------
  // Such a divider is a flat plate that slides from above into two upright slots, and stands
  // on the floor. `b.loose` has the ids of the edges that are removable, `at`, and how far
  // apart extra slots are, `every`, or null for none, or it is null itself. The slots are as
  // `deep` as the gap at both ends and the first of HOLDS for which there is room at every
  // one of them. So much of a plate stays in, even if it is pushed right over to its other
  // end. BEHIND is the least that is left of a wall or divider behind a slot, or between it
  // and what is beside it.
  const HOLDS = [1, 0.5], BEHIND = 0.8, slotWidth = b => b.divider + 2 * b.gap, slotDepth = (b, hold) => hold + 2 * b.gap;
  // How thick the wall or divider that a slot is in must be, besides a ledge along it. The
  // plate must also get past the rim that holds a lid, which leans in over the wall, with
  // half the gap to spare.
  function thickFor(b, { side, both }, hold = HOLDS.at(-1)) {
    const deep = slotDepth(b, hold);
    return both ? 2 * deep + BEHIND : deep + (b.lid && side && side !== 'front' ? RIM + LEAN - b.gap / 2 : BEHIND) - ledgeAt(b, side);
  }
  // The posts where dividers meet, each with those that come to it: `front` and `back`, which
  // run along y, and `left` and `right`. Also the posts at the start and the end of each
  // divider, null for an outside wall. Where one ends is looked for from its own column or
  // row on, as half typed sizes can give several lines the same place.
  function postsOf({ columns, rows, edges }) {
    const posts = new Map(), ends = new Map(), last = (lines, from, to) => lines.findIndex((line, i) => i >= from && line.to === to);
    const at = (c, r, side, e) => {
      if (c < 0 || r < 0 || c >= columns.length - 1 || r >= rows.length - 1) return null;
      const key = c + ',' + r; if (!posts.has(key)) posts.set(key, { x0: columns[c].to, y0: rows[r].to, x1: columns[c + 1].from, y1: rows[r + 1].from });
      return Object.assign(posts.get(key), { [side]: e });
    };
    for (const e of edges) if (!sideOf(e)) {
      const [c, r] = e.id.slice(1).split(',').map(Number);
      ends.set(e, e.along === 'y' ? [at(c, r - 1, 'back', e), at(c, last(rows, r, e.y1), 'front', e)] : [at(c - 1, r, 'right', e), at(last(columns, c, e.x1), r, 'left', e)]);
    }
    return { posts: [...posts.values()], ends };
  }
  // A rectangle that goes from u0 to u1 along x or y, and from v0 to v1 across.
  const lying = (along, u0, v0, u1, v1) => along === 'x' ? [u0, v0, u1, v1] : [v0, u0, v1, u1];
  // Everything about the removable dividers of a box, or null if it has none:
  //   plates    each with the edges it is made of, `run`, the way it runs, `along`, where it
  //             `starts` and `stops` there, how far across it is, `at`, and its `pieces` of
  //             floor, { from, to, floor }. Edges in one line are one plate if nothing fixed
  //             runs across between them
  //   places    where a plate could stand instead, just as it is, in extra slots, and
  //             `room`, whether any spacing would give one. There are none in a section with
  //             a lifting floor, as a plate would stand on that
  //   slots     all of them, those of the places too: `area`, [x0, y0, x1, y1], down to
  //             `floor`, the outside wall it is in, `side`, if one, `both` if there is
  //             another right behind it, and `ids`, the edges it is for, none for an extra one
  //   deep      how deep the slots are, and `hold`, which of HOLDS that is for
  //   cuts      rectangles to lay on the box, with every divider still in it
  // and the edges that cannot be as asked: those that are `meeting` another removable one,
  // those with something fixed on only one side of an end, `half` held, and fixed ones left
  // standing `alone`, without a hold on any outside wall. The rules refuse a box with any.
  function looseIn(b) {
    const inside = insideOf(b), { sections, edges, space } = inside, dividers = edges.filter(e => !sideOf(e)), loose = new Set(dividers.filter(e => b.loose?.at.includes(e.id)));
    if (!loose.size) return null;
    const { posts, ends } = postsOf(inside), meeting = new Set(), half = new Set(), wide = slotWidth(b), floors = new Map(sections.map(s => [s.id, floorOf(b, s)]));
    for (const p of posts) {
      const lines = [[p.front, p.back], [p.left, p.right]].map(pair => pair.filter(Boolean)), own = lines.map(line => line.filter(e => loose.has(e)));
      if (own[0].length && own[1].length) for (const e of own.flat()) meeting.add(e);
      else if (own.flat().length) {
        const n = own[0].length ? 0 : 1, [beside, ...more] = lines[1 - n];
        if (!more.length) if (own[n].length === 2) p.passes = beside; else half.add(own[n][0]); // it goes past a fixed one that ends there
      }
    }
    const held = new Set(), next = dividers.filter(e => !loose.has(e) && ends.get(e).includes(null));
    for (const e of next) if (!held.has(e)) { held.add(e); for (const p of ends.get(e)) if (p && !p.passes) next.push(...[p.front, p.back, p.left, p.right].filter(f => f && !loose.has(f))); }
    const alone = dividers.filter(e => !loose.has(e) && !held.has(e)), cuts = [], slots = [];

    // The two slots of a plate that would stand here. `lines` are the first and the last of
    // the columns or rows that it runs along.
    const addSlots = (along, middle, from, to, lines, floor0, floor1, ids) => [[from, floor0, lines[0] - 1, -1], [to, floor1, lines[1], 1]].forEach(([face, floor, line, way]) => {
      const wall = [-1, inside[along === 'x' ? 'columns' : 'rows'].length - 1].indexOf(line);
      slots.push({ along, face, way, middle, floor, side: wall < 0 ? null : along === 'x' ? ['left', 'right'][wall] : ['front', 'back'][wall], both: false, ids, host: along + line });
    });
    const linesOf = (along, { column, row, across, down }) => along === 'x' ? [column, column + across - 1] : [row, row + down - 1];
    const plates = [...loose].filter(e => !ends.get(e)[0]?.passes).map(first => {
      const { along } = first, v = along === 'x' ? 'y' : 'x', run = [first], pieces = [], add = (from, to, floor) => { if (pieces.at(-1)?.floor === floor) pieces.at(-1).to = to; else pieces.push({ from, to, floor }); };
      const floorBy = e => max(...e.between.map(id => floors.get(id)));
      add(first[along + 0], first[along + 1], floorBy(first));
      for (let p, e; p = ends.get(run.at(-1))[1], e = p?.passes && (along === 'x' ? p.right : p.back), e && !run.includes(e);) {
        const high = max(floorBy(run.at(-1)), floorBy(e)), after = p.passes[v + 0] > p[v + 0];
        cuts.push([p.x0, p.y0, p.x1, p.y1, high], [...lying(along, p[along + 0], after ? p[v + 1] : p[v + 0] - b.gap, p[along + 1], after ? p[v + 1] + b.gap : p[v + 0]), high]); // and the end of the fixed one, a gap short of the plate
        add(p[along + 0], p[along + 1], high); add(e[along + 0], e[along + 1], floorBy(e)); run.push(e);
      }
      for (const e of run) cuts.push([e.x0, e.y0, e.x1, e.y1, floorBy(e)]);
      const starts = first[along + 0], stops = run.at(-1)[along + 1], beside = e => sections.filter(s => e.between.includes(s.id)).map(s => linesOf(along, s)), lines = [max(...beside(first).map(l => l[0])), min(...beside(run.at(-1)).map(l => l[1]))];
      addSlots(along, (first[v + 0] + first[v + 1]) / 2, starts, stops, lines, pieces[0].floor, pieces.at(-1).floor, run.map(e => e.id));
      return { run, along, starts, stops, at: first[v + 0], pieces, like: pieces.length > 1 ? null : [along, ...lines, pieces[0].floor].join() };
    });
    // A place is in a section that is as long as a plate and has its floor, with nothing
    // removable at either end. They are counted from the left or the front of the inside,
    // and go no further than that, however big a section is typed.
    const places = [], likes = new Set(plates.map(p => p.like)), each = b.loose.every > max(wide, 0) + BEHIND - 1e-6 ? b.loose.every : 0; let room = false;
    if (b.loose.every !== null) for (const s of sections.filter(s => !b.lifts?.at.includes(s.id))) for (const along of ['x', 'y']) {
      const lines = linesOf(along, s), floor = floors.get(s.id);
      if (!likes.has([along, ...lines, floor].join())) continue;
      const v = along === 'x' ? 'y' : 'x', hosts = edges.filter(e => e.along === v && e.between.includes(s.id)), cut = hosts.map(e => cutoutOn(b, e)).filter(Boolean), [origin, size] = along === 'x' ? [space.front, space.depth] : [space.left, space.width];
      if (hosts.some(e => loose.has(e))) continue;
      const clear = wide / 2 + BEHIND, [from, to, low, high] = [s[along + 0], s[along + 1], max(s[v + 0], origin) + b.gap + clear, min(s[v + 1], origin + size) - b.gap - clear], barred = at => cut.some(c => at > c[v + 0] - clear + 1e-6 && at < c[v + 1] + clear - 1e-6);
      room ||= [low, ...cut.map(c => c[v + 1] + clear)].some(at => at <= high + 1e-6 && !barred(at));
      if (each) for (let n = Math.ceil((low - origin) / each - 1e-6), at; at = origin + n * each, at <= high + 1e-6; n++) {
        if (barred(at)) continue;
        addSlots(along, at, from, to, lines, floor, floor, []); places.push({ along, starts: from, stops: to, at: at - b.divider / 2, pieces: [{ from, to, floor }] });
      }
    }
    const hosts = new Map(); for (const s of slots) if (!s.side) hosts.set(s.host, [...hosts.get(s.host) || [], s]);
    for (const list of hosts.values()) for (const s of list) s.both = list.some(other => other.way !== s.way && abs(other.middle - s.middle) < wide + BEHIND);
    const hold = HOLDS.find(hold => slots.every(s => (s.side ? b.wall : b.divider) >= thickFor(b, s, hold) - 1e-6)) || HOLDS.at(-1), deep = slotDepth(b, hold);
    for (const s of slots) s.area = lying(s.along, min(s.face, s.face + s.way * deep), s.middle - wide / 2, max(s.face, s.face + s.way * deep), s.middle + wide / 2);
    return { plates, places, room, slots, hold, deep, cuts: [...cuts, ...slots.map(s => [...s.area, s.floor])], meeting: [...meeting], half: [...half], alone };
  }
  // What a plate looks like as it lies: its length and height, where its lower edge is cut
  // away to stand on a higher floor, `notches`, and its cutouts, each by its middle. Also
  // where it `starts` in the box, and its `low`est floor.
  function shapeOf(b, { run, starts, stops, pieces }, deep) {
    const reach = deep - b.gap, start = starts - reach, length = stops - starts + 2 * reach, low = min(...pieces.map(p => p.floor));
    return {
      length, height: plateTop(b) - low, start, low,
      notches: pieces.filter(p => p.floor > low).map(p => [p.from === starts ? 0 : p.from - b.gap - start, p.to === stops ? length : p.to + b.gap - start, p.floor - low]),
      cuts: run.map(e => cutoutOn(b, e)).filter(Boolean).map(c => c.middle - start),
    };
  }
  // Lies flat, its lower edge in front. A cutout is a rectangle whose edge is moved onto the
  // U, which is the same at every height.
  function panel(b, { length: L, height: H, notches, cuts }) {
    const { width, depth } = b.cutouts || {}, round = min(width / 2, depth), foot = H - depth;
    const slopes = cuts.map(middle => {
      const [x0, x1] = [middle - width / 2, middle + width / 2], steps = Math.ceil(PI / 4 / sqrt(0.1 / round)), corner = (x, from) => arc(x, foot + round, round, round, from, from + 90, steps);
      const curve = [[x0, H], ...corner(x0 + round, 180), ...corner(x1 - round, 270), [x1, H]].filter((p, i, all) => !i || hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-3);
      return { edges: along([[x0, H], [x0, foot], [x1, foot], [x1, H]], curve.length), start: curve, end: curve, from: 0, to: 1 };
    });
    const { pins, bend } = sloped(slopes), rects = [[0, 0, L, H, b.divider], ...notches.map(([x0, x1, high]) => [x0, 0, x1, high, 0]), ...cuts.map(middle => [middle - width / 2, foot, middle + width / 2, H, 0])];
    return solid(rects, { pins, bend: p => bend(p) || p });
  }
  // Loose parts, equal ones once, also if one is the other turned half round. Each comes
  // with its `id`, its `shape`, all its sizes as it is, `own`, and turned round, `back`, and
  // where it goes: its lowest corner, `at`, and which way it runs, `along`. What comes out
  // has the `id` and `shape` of the first and the `places` of all of them, each with whether
  // it is `turned` round there.
  function alike(all) {
    const kinds = [], same = (a, b) => Array.isArray(a) ? a.length === b.length && a.every((v, i) => same(v, b[i])) : abs(a - b) < 2e-3; // as columns that are a third of something differ by that much
    for (const { id, shape, own, back, at, along } of all) {
      let turned = false, kind = kinds.find(k => same(k.own, own));
      if (!kind) { kind = kinds.find(k => same(k.own, back)); turned = !!kind; }
      if (!kind) kinds.push(kind = { id, shape, own, places: [] });
      kind.places.push({ at, along, turned });
    }
    return kinds;
  }
  // The plates of a box, given what looseIn found, each with the `id` of an edge it goes in.
  // The mesh has its `places`.
  function panels(b, { plates, deep }) {
    return alike(plates.map(p => {
      const shape = shapeOf(b, p, deep), { length, height, notches, cuts, start, low } = shape;
      return {
        id: p.run[0].id, shape, along: p.along, at: p.along === 'x' ? [start, p.at, low] : [p.at, start, low], own: [length, height, notches, cuts],
        back: [length, height, notches.map(([x0, x1, high]) => [length - x1, length - x0, high]).reverse(), cuts.map(x => length - x).reverse()],
      };
    })).map(({ id, shape, places }) => ({ id, mesh: { ...panel(b, shape), places } }));
  }
  // ---------- floors that lift out ----------
  // A loose plate on the floor of a section, that lifts what lies on it by two upright tabs.
  // `b.lifts` has the ids of the sections with one, `at`, or is null. Nothing in a section is
  // narrower above than at its floor, so the plate comes straight up. All round it is the gap
  // and `ease` more: it runs along four walls, and its first layer and the foot of those walls
  // both print a little wide. More would let more fall down beside it.
  // What a tab is and needs, in mm: it is `wide` if there is room, and `least` wide. It is
  // `thick` up to 40 mm high, and 1 mm more for each 40 mm above that. By calculation, a push
  // of 2 N at its top then moves it by about a thirtieth of its height or less. It would break
  // at its foot, between two layers, so the `foot` spreads that much on all sides. It stops
  // `below` the lid, the rim or the tray, and at least `grip` of it must be there to hold, with room for
  // a `finger` beside it. What is `between` the two is for the contents, and for the thumbs.
  const TAB = { wide: 25, least: 15, thick: 2, foot: 2, below: 1, grip: 10, finger: 15, between: 12 };
  const inSteps = v => Math.ceil(v * 5 - 1e-6) / 5; // of 0.2 mm, up
  // Each lifting floor of a box, whether there is room for it or not, which the rules say:
  //   section   the one it is in, `floor`, how high it lies there, `clear`, how much is left
  //             all round it, and `plate`, how thick it is
  //   along     which way its tabs are from each other, 'x' or 'y', and `length`, how long
  //             the plate is that way, and `width` the other way. They are at the two sides
  //             furthest apart, or at the other two if only those are both open, or if there
  //             is room for them only there
  //   tabs      the one on the left or in front and the one opposite, each `from` and `to`
  //             where it stands along the plate, and `start` and `end` across it. `open` is
  //             how a finger gets at it from the other side of its wall: through a 'cutout',
  //             or over the 'top' of a low divider. It then stands right against that. If it
  //             is null, it stands clear of it by the room for a finger
  //   high      how high they are above the plate, `thick` and `wide` how thick and wide
  //   between   how much is left between them, and `room` how high it is above the plate
  //   fits      whether that is enough, and the tabs are wide enough
  function liftsIn(b) {
    if (!b.lifts) return [];
    const { sections, edges } = insideOf(b), ids = new Set(b.lifts.at), beside = new Map(sections.filter(s => ids.has(s.id)).map(s => [s.id, []])), top = ceilingOf(b) - TAB.below, clear = b.gap + b.ease, enough = (has, least) => has > least - 1e-3; // as a third of something comes out a little off
    const within = new Map(sections.map(s => [s.id, s]));
    for (const e of edges) for (const id of e.between) beside.get(id)?.push(e);
    // Where along an edge a finger gets at a tab from the other side: in a cutout, or over a
    // low divider, there as near to `middle` as it goes. Not if another tab may stand there,
    // or if the `next` section leaves too little room between the tab and its far side.
    const openAt = (e, middle, id) => {
      const v = e.along === 'x' ? 'y' : 'x', next = within.get(e.between.find(other => other !== id));
      if (next && (beside.has(next.id) || !enough(clear + e[v + 1] - e[v + 0] + next[v + 1] - next[v + 0], TAB.finger))) return null;
      const c = cutoutOn(b, e), [from, to] = [e[e.along + 0], e[e.along + 1]];
      if (c && enough(c.width, TAB.finger) && enough(top - c.bottom, TAB.grip)) return { by: 'cutout', at: c.middle };
      return !sideOf(e) && enough(top - dividerTop(b), TAB.grip) && enough(to - from, TAB.finger) ? { by: 'top', at: max(from + TAB.finger / 2, min(to - TAB.finger / 2, middle)) } : null;
    };
    return sections.filter(s => ids.has(s.id)).map(s => {
      const floor = floorOf(b, s), size = { x: s.x1 - s.x0, y: s.y1 - s.y0 }, middle = { x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2 }, other = { x: 'y', y: 'x' };
      const opened = along => { const v = other[along]; return [1, 0].map(k => beside.get(s.id).filter(e => e.along === v && e.between[k] === s.id).map(e => openAt(e, middle[v], s.id)).filter(Boolean).sort((p, q) => abs(p.at - middle[v]) - abs(q.at - middle[v]))[0]); };
      const open = { x: opened('x'), y: opened('y') }, longer = size.x > size.y - 1e-3 ? 'x' : 'y', plate = inSteps(max(2, size[longer] / 100)), high = top - floor - plate, thick = inSteps(max(TAB.thick, 1 + high / 40));
      const [first, second] = ['x', 'y'].map(along => {
        const v = other[along], [length, width] = [size[along], size[v]].map(n => n - 2 * clear), wide = min(TAB.wide, width);
        const tabs = open[along].map((opening, last) => {
          const out = opening ? 0 : TAB.finger, from = last ? length - out - thick : out, start = max(0, min(width - wide, (opening?.at ?? middle[v]) - s[v + 0] - clear - wide / 2));
          return { open: opening?.by ?? null, from, to: from + thick, start, end: start + wide };
        }), between = tabs[1].from - tabs[0].to;
        return { along, length, width, tabs, wide, between, fits: enough(between, TAB.between) && enough(wide, TAB.least) };
      }).sort((p, q) => (q.along === longer) - (p.along === longer));
      const handier = second.tabs.every(t => t.open) && !first.tabs.some(t => t.open);
      return { section: s, floor, clear, plate, high, thick, room: high + TAB.below, ...second.fits && (!first.fits || handier) ? second : first };
    });
  }
  // The lifting floors of a box as they print, equal ones once, each with the `id` of a
  // section it goes in, and its mesh with its `places`. They print with their tabs on the
  // left and the right. One whose tabs are in front and behind stands a quarter turn round to
  // the left, so that its near side comes to be on the right.
  function risers(b) {
    return alike(liftsIn(b).map(({ section: s, floor, clear, plate, along, length, width, tabs, high }) => {
      const lying = tabs.map(t => along === 'x' ? [t.from, t.start, t.to, t.end] : [t.from, width - t.end, t.to, width - t.start]), about = [length, width, plate, high];
      return {
        id: s.id, along, at: [s.x0 + clear, s.y0 + clear, floor], shape: { length, width, plate, high, tabs: lying }, own: [about, lying],
        back: [about, lying.map(([x0, y0, x1, y1]) => [length - x1, width - y1, length - x0, width - y0]).reverse()],
      };
    })).map(({ id, shape, places }) => ({ id, mesh: { ...riser(shape), places } }));
  }
  function riser({ length: L, width: W, plate, high, tabs }) {
    const STEP = 0.5, steps = Array.from({ length: TAB.foot / STEP }, (_, i) => [TAB.foot - i * STEP, plate + (i + 1) * STEP]); // how far out, and how high
    const feet = steps.flatMap(([out, h]) => tabs.map(([x0, y0, x1, y1]) => [max(0, x0 - out), max(0, y0 - out), min(L, x1 + out), min(W, y1 + out), h]));
    return solid([[0, 0, L, W, plate], ...feet, ...tabs.map(tab => [...tab, plate + high])]);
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
  // A bump that rises and falls along an edge: 1 in the middle, 0 at its ends.
  const bump = (d, flat, end) => max(0, min(1, (end - abs(d)) / (end - flat)));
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
  // To the engine, numbers that are equally high need no wall between them. So tiles with
  // different ones, from 1 to 4, leave no mark, but divide a pattern or a picture into small
  // faces with few holes. Those are quick to cut into triangles. With many holes and exact
  // diagonal lines, as in herringbone, that can go wrong: tiles of 128 dots are too big.
  const tile = (i, j) => 1 + (i >> 6 & 1) + 2 * (j >> 6 & 1);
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
  // lid has the pull of the real one, so that it can be tried too. For removable dividers,
  // whose slots are for `hold`, it is a low box with two slots, and a plate to go in. For
  // lifting floors it is a low box with a cutout on two sides, and a small one to go in, and
  // for a tray one with a ledge, and a small tray with both its finger holds. None of its
  // boxes has recesses.
  function fitTest(b, capped, hold, lifting) {
    const plain = { front: 'plain', right: 'plain', back: 'plain', left: 'plain' }, parts = [];
    const plate = m => { const z = sizes(m); return solid([[0, 0, z.tongueWidth, z.tongueHeight, b.plate], [z.reach, z.reach + b.gap, z.tongueWidth - z.reach, z.tongueHeight, b.plate + b.step]]); };
    if (capped) {
      const m = { ...b, width: 44, height: 2 * b.frame + 16, depth: 5, lid: 0, layout: null, cutouts: null, holes: null, recess: null, loose: null, lifts: null, trays: null, walls: { ...plain, front: 'plate' } };
      parts.push(box(m), plate(m), cap(m));
    }
    if (b.lid) {
      const front = b.walls.front === 'plate' ? 'plate' : 'plain';
      const m = { ...b, width: 44, height: front === 'plate' ? 2 * b.frame + 16 : 8 + b.lid, depth: 36, wall: 3, floor: 1, layout: { columns: [null], rows: [null], merged: [] }, raise: 0, dividerHeight: null, cutouts: null, holes: null, recess: null, loose: null, lifts: null, trays: null, letters: null, lidPattern: null, lidPicture: null, walls: { ...plain, front } };
      parts.push(box(m), lid(m));
      if (front === 'plate') parts.push(cap(m), ...capped ? [] : [plate(m)]);
    }
    if (hold) {
      const least = tidy(slotDepth(b, hold) + BEHIND), wall = hold === HOLDS[0] ? max(3, least) : least; // no thicker, or its slots would be deeper
      const m = { ...b, width: 2 * wall + b.divider + 24, depth: 2 * wall + 14, height: 16, wall, floor: 1, lid: 0, layout: { columns: [null, null], rows: [null], merged: [] }, raise: 0, dividerHeight: null, cutouts: null, holes: null, recess: null, loose: { at: ['x0,0'], every: null }, lifts: null, trays: null, walls: plain };
      parts.push(box(m), panels(m, looseIn(m))[0].mesh);
    }
    if (lifting) {
      const wall = 2, above = 3, height = 1 + above + TAB.grip + TAB.below, around = 2 * (wall + b.gap + b.ease);
      const m = { ...b, width: around + 28, depth: around + 18, height, wall, floor: 1, lid: 0, layout: { columns: [null], rows: [null], merged: [] }, raise: 0, dividerHeight: null, cutouts: { at: ['left0', 'right0'], width: TAB.finger, depth: height - 1 - above }, holes: null, recess: null, loose: null, lifts: { at: ['s0,0'] }, trays: null, walls: plain };
      parts.push(box(m), risers(m)[0].mesh);
    }
    if (b.trays) {
      const wall = 2, around = 2 * (wall + b.trays.clear), layout = { columns: [null], rows: [null], merged: [] }, small = { ...b.trays, floor: 1.6, on: 'ledge', list: [{ depth: TAB.grip, layout }] }, edge = 2 * small.wall;
      const m = { ...b, width: around + 2 * (TAB.finger - small.clear) + edge + 4, depth: around + TAB.least + edge, height: 1 + 3 + stackOf({ trays: small }) + small.below, wall, floor: 1, lid: 0, layout, raise: 0, dividerHeight: null, cutouts: null, holes: null, recess: null, loose: null, lifts: null, trays: small, walls: plain };
      parts.push(box(m), tray(traysIn(m)[0]));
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
  // The lid and where it goes.
  function makeLid(b) { const { left, front, seat } = lidSizes(b); return { ...lid(b), at: [left, front, seat] }; }
  // Everything but the faceplates. Opposite walls share a size of cap, except
  // that the front one is lower under a lid.
  function makeParts(b) {
    const capped = SIDES.filter(s => b.walls[s] === 'plate' && !sizes(b, s).lidded), parts = { box: box(b) };
    if (b.lid) parts.lid = makeLid(b);
    for (const [name, pair] of [['cap', ['front', 'back']], ['sideCap', ['right', 'left']]]) if (capped.some(s => pair.includes(s))) parts[name] = cap(b, pair[0] === 'front' ? 'back' : 'right');
    if (b.lid && b.walls.front === 'plate') parts.frontCap = cap(b, 'front');
    const loose = b.loose && looseIn(b); if (loose) for (const { id, mesh } of panels(b, loose)) parts['divider-' + id] = mesh;
    const lifting = risers(b); for (const { id, mesh } of lifting) parts['lift-' + id] = mesh;
    for (const { id, mesh } of trayParts(b)) parts['tray-' + id] = mesh;
    if (capped.length || b.lid || loose || lifting.length || b.trays) parts.fitTest = fitTest(b, capped.length > 0, loose?.hold, lifting.length > 0);
    return parts;
  }

  return { sizes, lineUp, layOut, spaceIn, insideOf, floorOf, isRaised, holeIn, holesOf, recessesOf, cutoutBar, cutoutOn, slotWidth, slotBehind: BEHIND, postsOf, looseIn, thickFor, liftsIn, liftTab: TAB, traysIn, restOf, stackOf, trayHeld, lidRoom, patternLack, pictureRoom, pullArea, leastLid, onSide, sides: SIDES, make: makeParts, makeLid };
}
