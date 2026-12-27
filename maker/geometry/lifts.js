// The floors that lift out: where each lies, where its tabs stand and how a finger gets at them,
// and the floors as parts.
function makeLifts({ insideOf, ceilingOf, cutoutOn, sideOf, dividerTop, floorOf, alike, solid }) {
  const { abs, min, max } = Math;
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

  return { TAB, liftsIn, risers };
}
