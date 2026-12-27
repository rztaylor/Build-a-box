// The rules on the recesses under the base: whether the floor, the walls and the holes leave room
// for them, and what would.
function makeRecessChecks({
  tight, holesOf, recessesOf, settingOf, number, asOffer, insideOf, holeIn, HOLES, orTakeOff, WAYS,
  upTo, inWords, widerLines, linesOf,
}, rules) {
  // This much of the base stays round a recess, in mm. Above it, that is the floor alone,
  // whatever walls or raised sections stand on it, as slots for dividers go down to the
  // floor. It is four layers of 0.2 mm: the first sags a little as it is printed over the
  // gap, and the others close it and carry the box. Beside it, two lines of a common nozzle
  // part it from the edge, from the next one and from a hole in the floor. The contents
  // stand on the floor above it, so there it needs no more than that.
  const SOLID = 0.8;
  // How much is missing: `above` a recess, beside the `edge`, between two of them across the
  // `width` and the `depth` of the box, and beside a `hole`, given all `holes` as holesOf has
  // them.
  const missing = (room, least) => tight(room, least) ? least - room : 0;
  const besideHole = (recesses, [x, y, radius]) => Math.max(...recesses.map(([u, v, r]) => missing(Math.hypot(x - u, y - v), radius + r + SOLID)));
  function recessLacks(b, holes = holesOf(b)) {
    if (!b.recess) return {};
    const all = recessesOf(b), [x0, y0, radius] = all[0], [x1, y1] = all.at(-1), apart = 2 * radius + SOLID;
    return { above: missing(b.floor, b.recess.depth + SOLID), edge: missing(Math.min(x0, y0), radius + SOLID), width: missing(x1 - x0, apart), depth: missing(y1 - y0, apart), hole: Math.max(0, ...holes.map(hole => besideHole(all, hole))) };
  }
  const recessesFit = set => !Object.values(recessLacks(boxFrom(set))).some(Boolean);
  // Each reason a recess can have, by what it is about.
  const RECESS_FAULTS = [['above'], ['edge', 'width', 'depth'], ['hole']];
  // What is wrong with the recesses, which lack something of these `kinds`. Each way out is
  // tried. It must clear the fault by itself, make nothing else about the recesses worse, and
  // leave no other reason but one about the trays, lifting floors or removable dividers that
  // is there now. Sizes are given to a tenth of a mm. `letters` and `faces` are those that
  // `faults` was given.
  function recessFault(set, kinds, letters, faces) {
    const b = boxFrom(set), holes = holesOf(b), now = recessLacks(b, holes);
    const held = rules.looseFits(set), lifted = !rules.liftsWrong(set), known = rules.trayFaultsIn(set), ways = [];
    const within = ([name, v]) => { const s = settingOf(name), [least, most] = s?.type === 'number' ? limitsOf(set, s) : []; return !(v < least || v > most); };
    const clears = changes => {
      const next = { ...set, ...changes }, then = recessLacks(boxFrom(next));
      return Object.entries(changes).every(within) && !kinds.some(k => then[k]) && Object.keys(now).every(k => then[k] <= now[k]) && (!held || rules.looseFits(next)) && rules.sound({ ...next, recesses: false, ...!lifted && { liftingFloors: [] } }, letters, faces, known);
    };
    const offer = (changes, words, ids = Object.keys(changes)) => { if (clears(changes)) ways.push({ ids, words }); };
    const up = v => Math.ceil(v * 10 - 1e-4) / 10, down = v => Math.floor(v * 10 + 1e-4) / 10;
    if (kinds.includes('above')) {
      const recessDepth = down(set.recessDepth - now.above), floor = up(set.floor + now.above);
      offer({ recessDepth }, `make them at most ${number(recessDepth)} mm deep`); offer({ floor }, `make the floor at least ${number(floor)} mm thick (under Fine-tune)`);
      return fault(`The recesses would leave less than ${SOLID} mm of floor above them.`, asOffer);
    }
    // The nearest distance from the edges at which they fit, if there is one.
    const [least, most] = limitsOf(set, settingOf('recessInset')).map(v => 10 * v), fits = inset => { const { edge, width, depth, hole } = recessLacks({ ...b, recess: { ...b.recess, inset } }, holes); return !(edge || width || depth || hole); };
    const recessInset = Array.from({ length: most - least + 1 }, (_, i) => (least + i) / 10).sort((p, q) => Math.abs(p - set.recessInset) - Math.abs(q - set.recessInset)).find(fits);
    if (kinds.includes('hole')) {
      const recessWidth = down(set.recessWidth - 2 * now.hole), floorHoleWidth = down(set.floorHoleWidth - 2 * now.hole), inside = insideOf(b), recesses = recessesOf(b);
      const near = inside.sections.filter(s => { const hole = holeIn(b, s); return hole && besideHole(recesses, hole); }), at = near.map(s => s.id), one = at.length === 1;
      if (recessInset) offer({ recessInset }, `put the centres of the recesses ${number(recessInset)} mm from the edges`);
      offer({ recessWidth }, `make the recesses at most ${number(recessWidth)} mm wide`); offer({ floorHoleWidth }, `make holes ${number(floorHoleWidth)} mm wide or less`);
      return { ...fault(`${one ? `The hole${HOLES.where(inside, near[0])}` : `${at.length} holes`} would come within ${SOLID} mm of a recess under the base.`, words => orTakeOff(words, one, one ? 'that hole' : 'those holes'), 'plan'), line: { of: 'sections', list: 'floorHoles', at } };
    }
    const between = Math.max(now.width, now.depth), recessWidth = down(set.recessWidth - Math.max(2 * now.edge, between)), short = WAYS.filter(way => now[way.size]);
    if (recessInset) offer({ recessInset }, `put their centres at ${recessInset > set.recessInset ? 'least' : 'most'} ${number(recessInset)} mm from the edges`);
    offer({ recessWidth }, `make them at most ${number(recessWidth)} mm wide`);
    if (!RULES.bySection(set) && short.length) offer(Object.fromEntries(short.map(({ size }) => [size, upTo(set[size] + now[size])])), `give the box ${inWords(set, Object.fromEntries(short.map(({ size }) => [size, b[size] + now[size]])))}`);
    // By section, a column or row is made bigger instead. If the box is short both ways, that
    // is not offered, as it would take two sizes.
    const [way] = short, bySection = RULES.bySection(set) && short.length === 1;
    if (bySection) { const { changes, text } = widerLines(set, way, [{ size: way.size, lines: [0, linesOf(set, way) - 1] }], measured(set)[way.size] + now[way.size]); offer(changes, text, ['sectionSizes']); }
    return { ...fault(`The recesses would come within ${SOLID} mm of ${now.edge ? 'the edge of the base' : 'each other'}.`, asOffer), ...bySection && ways.at(-1)?.ids[0] === 'sectionSizes' && { line: { of: way.count } } };

    // To switch them off always helps, but is only put in words if nothing else does.
    function fault(text, inFull, ...ids) {
      return { ids: [...ways.flatMap(way => way.ids), ...ids, 'recesses'], text: `${text} ${inFull(ways.length || inFull !== asOffer ? ways.map(way => way.words) : ['switch the recesses off'])}` };
    }
  }

  return { missing, recessLacks, recessesFit, RECESS_FAULTS, recessFault };
}
