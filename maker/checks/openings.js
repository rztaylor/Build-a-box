// The rules on finger cutouts and holes in the floor: whether enough is left around each, and
// which edges and sections cannot have one.
function makeOpeningChecks({
  insideOf, floorOf, cutoutOn, holeIn, COUNTS, useText, settingOf, boxText, WAYS, sectionFault,
  misfit, number, upTo, orTakeOff, lack, linesOf, cutoutBar, sides, isRaised,
}, rules) {
  // This much of a wall or divider must be left on each side of a cutout and below it, in
  // mm. What is on each side is held by the wall or divider that it ends at. As much of the
  // floor must be left round a hole, for the contents to stand on.
  const KEPT = 3;
  // A column whose size is a third of something comes out up to 0.001 mm off what it says,
  // which must not make one too small that is just wide enough.
  const tight = (room, least = KEPT) => least - room > 1e-3;
  // Each cutout there is, with how much is left `beside` it and `below` it. `size` is the
  // size of the box that it runs along, `at` the edge, and `lines` the first and the last of
  // the columns or rows that share that size there.
  function cutoutRooms(set) {
    const b = boxFrom(set), inside = insideOf(b), floors = Object.fromEntries(inside.sections.map(s => [s.id, floorOf(b, s)]));
    return inside.edges.flatMap(e => {
      const c = cutoutOn(b, e);
      return c ? [{ at: e, size: e.along === 'x' ? 'width' : 'depth', lines: linesAlong(inside, e), beside: (e[e.along + 1] - e[e.along + 0] - c.width) / 2, below: c.bottom - Math.max(...e.between.filter(Boolean).map(id => floors[id])) }] : [];
    });
  }
  // The same for each hole, both ways across its section, which is `at`.
  function holeRooms(set) {
    const b = boxFrom(set);
    return insideOf(b).sections.flatMap(s => holeIn(b, s) ? [['width', s.x1 - s.x0, s.column, s.across], ['depth', s.y1 - s.y0, s.row, s.down]].map(([size, across, first, count]) => ({ at: s, size, lines: [first, first + count - 1], beside: (across - b.holes.width) / 2 })) : []);
  }
  // How each kind is measured and spoken of: its `list` of ids, its setting for the
  // `width`, what it is `called`, what it is cut `from` and `where` one is.
  const CUTOUTS = { rooms: cutoutRooms, list: 'cutouts', width: 'cutoutWidth', of: 'edges', called: 'cutout', from: 'wall', where: (inside, e) => ` in the ${edgeName(inside, e)}` };
  const HOLES = { rooms: holeRooms, list: 'floorHoles', width: 'floorHoleWidth', of: 'sections', called: 'hole', from: 'floor', where: (inside, s) => inside.sections.length > 1 ? ` in ${sectionName(inside, s).replace('C', 'c')},` : '' };
  // The ways to give sections more room along these `ways`: fewer columns or rows, or a bigger
  // box, or by section what `wider` gives, as widerLines does. `clears` tries each. They come
  // with the control for each.
  function roomier(set, ways, clears, wider) {
    return ways.flatMap(way => {
      const { count, one } = way, fewer = !RULES.bySection(set) && COUNTS.findLast(n => n < set[count] && clears({ [count]: n }));
      return [...fewer ? [[count, useText(fewer, set[count], one)]] : [], ...bigger(set, way, clears, wider)];
    });
  }
  // A bigger box alone.
  function bigger(set, way, clears, wider) {
    const { size } = way;
    if (RULES.bySection(set)) { const more = wider(way); return more && clears(more.changes) ? [['sectionSizes', more.text]] : []; }
    let [low, high] = [Math.floor(set[size]) + 1, limitsOf(set, settingOf(size))[1]]; // the smallest in whole mm, as how much each section gets of it depends on the rest
    if (!(low <= high && clears({ [size]: high }))) return [];
    while (low < high) { const middle = Math.floor((low + high) / 2); if (clears({ [size]: middle })) high = middle; else low = middle + 1; }
    return [[size, boxText(set, size, low)]];
  }
  // Those of one kind that leave too little `beside` or `below`, as a fault with the ways
  // out, or null. Each way is tried, and offered only if it clears all of them by itself,
  // leaves every one where it is and moves none too near a recess.
  function roomFault(set, { rooms, list, width: across, of, called, from, where: placed }, which) {
    const all = rooms(set), short = all.filter(c => tight(c[which]));
    if (!short.length) return null;
    const limit = name => limitsOf(set, settingOf(name)), inside = insideOf(boxFrom(set)), bySection = RULES.bySection(set), kept = rules.recessesFit(set);
    const clears = changes => { const now = { ...set, ...changes }, left = rooms(now); return left.length === all.length && !left.some(c => tight(c[which])) && !WAYS.some(way => (bySection ? sectionFault : misfit)(now, way)) && (!kept || rules.recessesFit(now)); };
    const missing = Math.max(...short.map(c => KEPT - c[which])), ways = [], offer = (id, value, words) => { if (value >= limit(id)[0] - 1e-6 && value <= limit(id)[1] + 1e-6 && clears({ [id]: value })) ways.push([id, words]); };
    const down = v => Math.floor(v * 10 + 1e-4) / 10;
    if (which === 'beside') {
      const width = down(set[across] - 2 * missing); offer(across, width, `make ${called}s ${number(width)} mm wide or less`);
      ways.push(...roomier(set, WAYS.filter(way => short.some(c => c.size === way.size)), clears, way => widerLines(set, way, short, set[across] + 2 * KEPT)));
    } else {
      const depth = down(set.cutoutDepth - missing), height = upTo(set.height + missing); offer('cutoutDepth', depth, `make cutouts ${number(depth)} mm deep or less`);
      if (RULES.raised(set) && clears({ raise: 0 })) ways.push(['raise', 'raise the front row less']);
      if (RULES.shortDividers(set)) offer('dividerHeight', upTo(set.dividerHeight + missing), `make the dividers ${number(upTo(set.dividerHeight + missing))} mm high`);
      offer('height', height, boxText(set, 'height', height));
    }
    const at = [...new Set(short.map(c => c.at))], one = at.length === 1;
    const what = one ? `The ${called}${placed(inside, at[0])} leaves` : `${at.length} ${called}s leave`, where = which === 'beside' ? 'on each side' : 'above the floor';
    return { ids: [...ways.map(way => way[0]), 'plan'], line: { of, list, at: at.map(t => t.id) }, text: `${what} less than ${KEPT} mm of ${from} ${where}. ${orTakeOff(ways.map(way => way[1]), one)}` };
  }
  // By section, the columns or rows that these cutouts, holes or lifting floors lie along are
  // made wider instead, as the box has no width or depth to type in: the changes for it, and
  // the offer in words. Each needs `need` mm.
  function widerLines(set, way, short, need) {
    const { list, wide, one, named } = way, inside = insideOf(boxFrom(set)), least = upTo(need), runs = short.filter(c => c.size === way.size).map(c => c.lines);
    let sizes = set[list];
    for (const [first, last] of runs) { // one after the other, as they may share a column
      const lines = Array.from({ length: last - first + 1 }, (_, i) => sizes[first + i]), room = lines.reduce((sum, v) => sum + set.divider + v);
      if (lack(room, least)) sizes = withSize(sizes, first, lines[0] + least - room);
    }
    const single = runs.every(([first, last]) => first === last && first === runs[0][0]), what = linesOf(set, way) > 1 ? named(runs[0][0]) : inside.sections.length > 1 ? 'the sections' : 'the section';
    return { changes: { [list]: sizes }, text: `make ${single ? `${what} at least ${number(least)} mm ${wide}` : `the ${one}s ${{ wide: 'wider', deep: 'deeper' }[wide]}`} under Box dimensions` };
  }
  // The same with the least that `does`, to a hundredth, for these `lines` of columns or rows.
  function leastWider(set, way, lines, does) {
    const to = n => widerLines(set, way, lines, n / 100);
    let [low, high] = [100 * LEAST_LINE, 100 * MOST_SIZE]; while (low < high) { const middle = Math.floor((low + high) / 2); if (does(to(middle).changes)) high = middle; else low = middle + 1; }
    return to(low);
  }
  // Those in a wall that holds the lid, as a fault, or null. To do without the lid is only
  // offered if the box can be made then. `faces` are those that `faults` was given.
  function rimFault(set, faces) {
    const b = boxFrom(set), { edges } = insideOf(b), cut = edges.filter(e => b.cutouts.at.includes(e.id) && cutoutBar(b, e) === 'lid');
    if (!cut.length) return null;
    const walls = sides.filter(s => cut.some(e => e.id.startsWith(s))), last = walls.pop(), one = !walls.length && cut.length === 1, without = rules.fine({ ...set, lid: false }, null, faces);
    return { ids: [without && 'lid', 'plan'].filter(Boolean), lid: true, line: { of: 'edges', list: 'cutouts', at: cut.map(e => e.id) }, text: `The ${walls.length ? `${walls.join(', ')} and ${last} walls hold` : `${last} wall holds`} the lid, which slides in a rim along the top. ${one ? 'The cutout' : 'Cutouts'} there would cut that rim. Take ${one ? 'it' : 'them'} off${without ? ', or do without the lid' : ''}.${others(b, edges)}` };
  }
  // Where a cutout can go instead, if anywhere.
  function others(b, edges) {
    const free = [b.walls.front !== 'plate' && 'the front wall', edges.some(e => !e.between.includes(null)) && 'any divider'].filter(Boolean).join(' or ');
    return free && ` You can have one in ${free}.`;
  }
  // Why some edges can have no cutout, whatever its size: the reason for each, by its id.
  function cutoutBars(set) {
    const b = boxFrom(set), { edges } = insideOf(b), WHY = {
      plate: 'This wall has a faceplate, and a cutout would go through its frame. For a cutout here, give the wall another style first, under Outer walls.',
      lid: `This wall holds the lid, which slides in a rim along the top. A cutout here would cut that rim. For one here, do without the lid.${others(b, edges)}`,
    };
    return Object.fromEntries(edges.map(e => [e.id, WHY[cutoutBar(b, e)]]).filter(([, why]) => why));
  }

  // Those in a section that is raised, as a fault, or null.
  function shaftFault(set) {
    const b = boxFrom(set), at = insideOf(b).sections.filter(s => b.holes.at.includes(s.id) && isRaised(b, s)), one = at.length === 1;
    return at.length ? { ids: ['raise', 'plan'], line: { of: 'sections', list: 'floorHoles', at: at.map(s => s.id) }, text: `The front row is raised, which makes its floor thick. The ${one ? 'hole' : 'holes'} there would be ${one ? 'a deep shaft' : 'deep shafts'}. Take ${one ? 'it' : 'them'} off, or do not raise the front row.` } : null;
  }
  // Why some sections can have no hole, whatever its size: the reason for each, by its id.
  function holeBars(set) {
    const b = boxFrom(set);
    return Object.fromEntries(insideOf(b).sections.filter(s => isRaised(b, s)).map(s => [s.id, 'This section is raised, which makes its floor thick, and a hole would be a deep shaft. For one here, do not raise the front row.']));
  }

  return {
    KEPT, tight, CUTOUTS, HOLES, roomier, bigger, roomFault, widerLines, leastWider, rimFault,
    cutoutBars, shaftFault, holeBars,
  };
}
