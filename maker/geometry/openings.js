// What is cut out of a box: the holes in its floor, the recesses under its base and the finger
// cutouts in its walls and dividers. Where each lies, and the shape of a cutout.
function makeOpenings({ isRaised, insideOf, sideOf, dividerTop, tidy }) {
  const { abs, min, max, hypot, sqrt, cos, PI } = Math;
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

  return { holeIn, holesOf, recessesOf, cutoutBar, cutoutOn, cutoutsOf, cutoutHeight, fromCutout, cutoutShape };
}
