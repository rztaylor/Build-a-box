// The trays that lift out: their sizes, sections and finger holds, whether the dividers hold them
// level, and the trays as parts. How high they rest is in inside.js.
function makeTrays({ restOf, stackOf, layOut, TAB, lying, solid, alike, dividerTop, insideOf, sideOf }) {
  const { min, max, atan2, PI } = Math;
  // What `b.trays` has is described in inside.js.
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

  return { traysIn, tray, trayParts, trayHeld };
}
