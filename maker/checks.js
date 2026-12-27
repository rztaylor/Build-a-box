// Whether a box can be made from the settings: every rule that says it cannot, with
// the reason in words and the controls that could put it right. The same rules say
// what a wall style or a lid would need before it can be chosen. No page code here,
// and no geometry: the sizes of the box come from makeBoxParts. The settings, their
// limits, when each applies and the box they describe come from settings.js, by its
// SETTINGS, limitsOf, RULES, allowance, measured, linesIn, relined and boxFrom. What a
// column, row, edge or section is called, which columns or rows an edge runs along, and
// what another number of them or another size does to their sizes, comes from sections.js,
// by its columnName, rowName, edgeName, sectionName, linesAlong, resized and withSize.
//
//   sizes, lineUp, spaceIn, insideOf, floorOf, isRaised, holeIn, cutoutOn, cutoutBar, slotWidth, slotBehind, postsOf, looseIn, thickFor, lidRoom, leastLid, onSide, sides   those of makeBoxParts
function makeChecks({ sizes, lineUp, spaceIn, insideOf, floorOf, isRaised, holeIn, cutoutOn, cutoutBar, slotWidth, slotBehind, postsOf, looseIn, thickFor, lidRoom, leastLid, onSide, sides }) {
  // The least room above the floor, and above a raised front row. It is enough for a
  // few coins or cards, and lets a box with the usual floor and lid be 12 mm high.
  const ROOM = 5;
  // A patterned wall must show one whole repeat standing out in full. This much of a
  // wall is enough for any size of repeat, though: how much of a big one shows is a
  // matter of taste, and every wall 40 mm high has it, even under the thickest lid.
  const ENOUGH = 24;
  // The thinnest walls that can carry a sliding lid.
  const LID_WALL = 3;
  // Text on a faceplate keeps this much clear of the frame on every side, in mm.
  const CLEAR = 1;
  const number = v => String(Math.round(v * 100) / 100);
  // The same for a size that must just do: rounded up if `way` is 1, and down if it is -1.
  const rounded = (v, way) => number(way * Math.ceil(way * v * 100 - 1e-4) / 100);
  const capital = text => text[0].toUpperCase() + text.slice(1);
  // How much too small something is, if at all. Less than can be measured is not.
  const lack = (has, least) => least - has > 1e-6 ? least - has : 0;

  const SPOKEN = ['height', 'width', 'depth']; // the order sizes are given in
  // What the box needs, as sizes to type in. `needs` has them for the outside, and
  // `why` may have what a size is for, to go straight after it. If it needs thicker
  // walls, those add to the outside of a box measured inside, and may even be enough. By
  // section, several columns or rows have no one size to type in, so what they must come
  // to is given for the outside, as the page shows it.
  function inWords(set, needs, why = {}) {
    const less = set.sizeBy === 'outside' ? {} : allowance({ ...set, ...needs.wall && { wall: needs.wall } }), typed = k => needs[k] - (less[k] || 0), now = measured(set);
    const several = k => RULES.bySection(set) && WAYS.some(way => way.size === k && linesOf(set, way) > 1), size = v => `${rounded(v, 1)} mm`;
    const each = SPOKEN.filter(k => k in needs && lack(now[k], typed(k))).map(k => (several(k) ? `a ${k} of ${size(needs[k])} on the outside` : `a ${k} of ${size(typed(k))}${k in less ? ' inside' : ''}`) + (why[k] || ''));
    if (needs.wall) each.push(`outer walls ${needs.wall} mm thick (under Box dimensions, Fine-tune)`);
    const last = each.pop();
    return each.length ? `${each.join(', ')} and ${last}` : last;
  }

  // ---------- the sizes of columns and rows ----------
  const WAYS = [
    { count: 'columns', list: 'columnWidths', size: 'width', one: 'column', wide: 'wide', named: columnName },
    { count: 'rows', list: 'rowDepths', size: 'depth', one: 'row', wide: 'deep', named: rowName },
  ];
  const linesOf = (set, { count }) => set.dividers ? linesIn(set[count]) : 1; // how many there are
  const settingOf = name => SETTINGS.find(s => s.name === name);
  // The number to use instead, as an offer in words. "Fewer columns" is the next one down.
  const useText = (n, now, one) => `use ${n === now + 1 ? `more ${one}s` : n === now - 1 ? `fewer ${one}s` : `${n} ${one}${n > 1 ? 's' : ''}`}`;
  const asOffer = ways => { const last = ways.at(-1), text = ways.length > 1 ? `${ways.slice(0, -1).join(', ')} or ${last}` : last; return `${capital(text)}.`; };
  const COUNTS = Array.from({ length: MOST_LINES }, (_, i) => i + 1);
  // What is wrong with the sizes set for columns, or for rows, or null if nothing is.
  //   small   the place of one that is too small
  //   each    what is left for each automatic one, if that is too little
  //   spare   what is left over with none automatic, below zero if they do not fit
  // `room` is all there is, `taken` what those set and the dividers take of it, and
  // `autos` how many are automatic.
  function misfit(set, { count, size }) {
    const b = boxFrom(set), { [size]: room, divider } = spaceIn(b), sizes = b.layout[count], { lines, spare } = lineUp(0, room, sizes, divider);
    const small = sizes.findIndex(v => v !== null && !(v >= LEAST_LINE)), each = lines.find(line => line.auto)?.size;
    const taken = sizes.reduce((sum, v) => sum + (v ?? 0), (sizes.length - 1) * divider), autos = sizes.filter(v => v === null).length;
    return small >= 0 || lack(each, LEAST_LINE) || spare ? { small, each, spare, room, taken, autos } : null;
  }
  // The same as a fault, with the ways out. Each is tried and offered only if it clears
  // the fault by itself: an automatic size may be too small, and the box cannot have
  // just any size. The words are general, such as "use fewer columns", only if the next
  // one does it, and otherwise name one that does. The plan always has a way out, as the
  // sections would all fit if they were equal.
  function sizesFault(set, way) {
    const { count, list, size, one, wide, named } = way, wrong = misfit(set, way);
    if (!wrong) return null;
    const { small, each, spare, room, taken, autos } = wrong, clears = changes => !misfit({ ...set, ...changes }, way);
    const emptied = i => clears({ [list]: set[list].map((v, k) => k === i ? null : v) }), counts = COUNTS.filter(n => clears({ [count]: n }));
    if (small >= 0) return { ids: ['plan', ...counts.length ? [count] : []], line: { of: count, at: small }, text: `${capital(named(small))} needs a ${size} of at least ${LEAST_LINE} mm${emptied(small) ? ', or none at all to be automatic' : ''}.` };
    // The size of the box that would just do, as it is typed in.
    const fit = Math.ceil((set[size] + taken + autos * LEAST_LINE - room) * 100 - 1e-4) / 100, [least, most] = limitsOf(set, settingOf(size)), resizing = fit >= least && fit <= most && clears({ [size]: fit });
    const many = autos > 1 ? 's' : '', short = !autos && spare > 0;
    const reason = !autos ? `The ${one}s and the dividers between them take ${number(taken)} mm, but the inside is ${number(room)} mm ${wide}`
      : each > 0 ? `The sizes you set leave ${number(each)} mm for ${many ? 'each' : 'the'} automatic ${one}, which needs ${LEAST_LINE} mm` : `The sizes you set leave no room for the automatic ${one}${many}`;
    const all = Array.from({ length: Math.min(set[count], MOST_LINES) }, (_, i) => i), empty = autos ? [] : all.filter(emptied), next = short ? counts.find(n => n > set[count]) : counts.findLast(n => n < set[count]);
    const ways = [
      !short && (autos ? 'set smaller sizes' : `make the ${one}s smaller`),
      empty.length && `leave ${empty.length === all.length ? 'one' : named(empty[0])} empty to ${short ? 'take the rest' : 'be automatic'}`,
      next && useText(next, set[count], one),
      resizing && `give the box a ${size} of ${number(fit)} mm${set.sizeBy === 'inside' ? ' inside' : ''}`,
    ].filter(Boolean);
    return { line: { of: count }, ids: ['plan', counts.length && count, resizing && size, clears({ divider: settingOf('divider').min }) && 'divider'].filter(Boolean), text: `${reason}. ${asOffer(ways)}` };
  }
  // The same for a box measured by section, where the sizes always fit, as the box follows
  // from them. But each must be given, and the box must not come out too big or too small.
  function sectionFault(set, way) {
    const { count, list, size, one, wide, named } = way, ids = ['sectionSizes'], lines = linesOf(set, way), { min, max } = settingOf(size), sizes = Array.from({ length: lines }, (_, i) => set[list][i]);
    const tooSmall = v => !Number.isFinite(v) || lack(v, LEAST_LINE), small = sizes.findIndex(tooSmall);
    if (small >= 0) {
      // They are all too small if a small box was just divided into this many.
      const undivided = { ...set, dividers: false }, undone = lines > 1 && sizes.every(tooSmall) && !sectionFault({ ...undivided, ...relined(undivided, 'dividers') }, way);
      if (undone) return { ids: [...ids, 'dividers'], line: { of: count }, text: `The ${one}s need a ${size} of at least ${LEAST_LINE} mm each. Make them bigger under Box dimensions, which makes the box bigger too, or do not divide it.` };
      return { ids, line: { of: count, at: small }, text: `${lines > 1 ? capital(named(small)) : 'The section'} needs a ${size} of at least ${LEAST_LINE} mm.` };
    }
    const outer = boxFrom(set)[size], big = outer > max, clears = changes => { const v = boxFrom({ ...set, ...changes })[size]; return !lack(v, min) && !lack(max, v); };
    if (clears({}) || !Number.isFinite(outer)) return null; // or a wall or divider is half typed, which has a reason of its own
    const next = set.dividers && COUNTS[big ? 'findLast' : 'find'](n => (big ? n < lines : n > lines) && clears({ [count]: n, [list]: resized(set[list], n) }));
    const wall = clears({ wall: big ? set.lid ? LID_WALL : settingOf('wall').min : settingOf('wall').max }), sized = !big || !lack(max, boxFrom({ ...set, [list]: sizes.map(() => LEAST_LINE) })[size]);
    const [least, most] = limitsOf(set, settingOf(size));
    const ways = [
      sized && (lines > 1 ? `make the ${one}s ${big ? 'smaller' : 'bigger'}` : `choose a ${size} from ${rounded(Math.max(least, LEAST_LINE), 1)} to ${rounded(most, -1)} mm`),
      next && useText(next, lines, one),
      wall && `make the walls ${big ? 'thinner' : 'thicker'}`,
    ].filter(Boolean);
    return {
      ids: [...ids, next && count, wall && 'wall', lines > 1 && clears({ divider: settingOf('divider')[big ? 'min' : 'max'] }) && 'divider'].filter(Boolean), line: { of: count },
      text: `${lines > 1 ? `The ${one}s, the dividers between them` : 'The section'} and the walls come to ${number(outer)} mm, but the box ${big ? `can be at most ${max}` : `must be at least ${min}`} mm ${wide}. ${ways.length ? asOffer(ways) : `Make the ${one}s smaller and use fewer of them.`}`,
    };
  }

  // ---------- finger cutouts and holes in the floor ----------
  // This much of a wall or divider must be left on each side of a cutout and below it, in
  // mm. What is on each side is held by the wall or divider that it ends at. As much of the
  // floor must be left round a hole, for the contents to stand on.
  const KEPT = 3;
  // A column whose size is a third of something comes out up to 0.001 mm off what it says,
  // which must not make one too small that is just wide enough.
  const tight = room => KEPT - room > 1e-3;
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
  // Those of one kind that leave too little `beside` or `below`, as a fault with the ways
  // out, or null. Each way is tried, and offered only if it clears all of them by itself
  // and leaves every one where it is.
  function roomFault(set, { rooms, list, width: across, of, called, from, where: placed }, which) {
    const all = rooms(set), short = all.filter(c => tight(c[which]));
    if (!short.length) return null;
    const limit = name => limitsOf(set, settingOf(name)), inside = insideOf(boxFrom(set)), bySection = RULES.bySection(set);
    const clears = changes => { const now = { ...set, ...changes }, left = rooms(now); return left.length === all.length && !left.some(c => tight(c[which])) && !WAYS.some(way => (bySection ? sectionFault : misfit)(now, way)); };
    const missing = Math.max(...short.map(c => KEPT - c[which])), ways = [], offer = (id, value, words) => { if (value >= limit(id)[0] - 1e-6 && value <= limit(id)[1] + 1e-6 && clears({ [id]: value })) ways.push([id, words]); };
    const up = v => Math.ceil(v * 100 - 1e-4) / 100, down = v => Math.floor(v * 10 + 1e-4) / 10, box = (size, v) => `give the box a ${size} of ${number(v)} mm${set.sizeBy === 'outside' ? '' : ' inside'}`;
    if (which === 'beside') {
      const width = down(set[across] - 2 * missing); offer(across, width, `make ${called}s ${number(width)} mm wide or less`);
      for (const way of WAYS.filter(way => short.some(c => c.size === way.size))) {
        const { count, size, one } = way, fewer = !bySection && COUNTS.findLast(n => n < set[count] && clears({ [count]: n }));
        if (bySection) { const wider = widerLines(set, way, short, set[across]); if (wider && clears(wider.changes)) ways.push(['sectionSizes', wider.text]); continue; }
        if (fewer) ways.push([count, useText(fewer, set[count], one)]);
        let [low, high] = [Math.floor(set[size]) + 1, limit(size)[1]]; // the smallest in whole mm, as how much each section gets of it depends on the rest
        if (low <= high && clears({ [size]: high })) { while (low < high) { const middle = Math.floor((low + high) / 2); if (clears({ [size]: middle })) high = middle; else low = middle + 1; } offer(size, low, box(size, low)); }
      }
    } else {
      const depth = down(set.cutoutDepth - missing), height = up(set.height + missing); offer('cutoutDepth', depth, `make cutouts ${number(depth)} mm deep or less`);
      if (RULES.raised(set) && clears({ raise: 0 })) ways.push(['raise', 'raise the front row less']);
      if (RULES.shortDividers(set)) offer('dividerHeight', up(set.dividerHeight + missing), `make the dividers ${number(up(set.dividerHeight + missing))} mm high`);
      offer('height', height, box('height', height));
    }
    const at = [...new Set(short.map(c => c.at))], one = at.length === 1, words = [...ways.map(way => way[1]), one ? 'take this one off' : 'take these off'], last = words.pop(), offered = words.length ? `${words.join(', ')}, or ${last}` : last;
    const what = one ? `The ${called}${placed(inside, at[0])} leaves` : `${at.length} ${called}s leave`, where = which === 'beside' ? 'on each side' : 'above the floor';
    return { ids: [...ways.map(way => way[0]), 'plan'], line: { of, list, at: at.map(t => t.id) }, text: `${what} less than ${KEPT} mm of ${from} ${where}. ${offered[0].toUpperCase()}${offered.slice(1)}.` };
  }
  // By section, the columns or rows that these cutouts or holes lie along are made wider
  // instead, as the box has no width or depth to type in: the changes for it, and the offer
  // in words. Each is `across` mm wide.
  function widerLines(set, way, short, across) {
    const { list, wide, one, named } = way, inside = insideOf(boxFrom(set)), least = Math.ceil((across + 2 * KEPT) * 100 - 1e-4) / 100, runs = short.filter(c => c.size === way.size).map(c => c.lines);
    let sizes = set[list];
    for (const [first, last] of runs) { // one after the other, as they may share a column
      const lines = Array.from({ length: last - first + 1 }, (_, i) => sizes[first + i]), room = lines.reduce((sum, v) => sum + set.divider + v);
      if (lack(room, least)) sizes = withSize(sizes, first, lines[0] + least - room);
    }
    const single = runs.every(([first, last]) => first === last && first === runs[0][0]), what = linesOf(set, way) > 1 ? named(runs[0][0]) : inside.sections.length > 1 ? 'the sections' : 'the section';
    return { changes: { [list]: sizes }, text: `make ${single ? `${what} at least ${number(least)} mm ${wide}` : `the ${one}s ${{ wide: 'wider', deep: 'deeper' }[wide]}`} under Box dimensions` };
  }
  // Those in a wall that holds the lid, as a fault, or null. To do without the lid is only
  // offered if the box can be made then. `faces` are those that `faults` was given.
  function rimFault(set, faces) {
    const b = boxFrom(set), { edges } = insideOf(b), cut = edges.filter(e => b.cutouts.at.includes(e.id) && cutoutBar(b, e) === 'lid');
    if (!cut.length) return null;
    const walls = sides.filter(s => cut.some(e => e.id.startsWith(s))), last = walls.pop(), one = !walls.length && cut.length === 1, without = !faults({ ...set, lid: false }, null, faces).length;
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

  // ---------- dividers that can be taken out ----------
  // Their faults are about whether each is held at both ends, whether there is enough wall
  // or divider for the slots, and whether they are high enough to be held: KEPT at least.
  const unheld = l => !!l && l.meeting.length + l.half.length + l.alone.length > 0;
  const plateHeight = (b, l) => Math.min(...l.plates.flatMap(p => p.pieces.map(q => b.floor + b.dividerHeight - q.floor)));
  // The slots that a box has no room for, in its outside walls or in its dividers.
  const thinFor = (b, l, walls) => l ? l.slots.filter(s => !!s.side === walls && lack(walls ? b.wall : b.divider, thickFor(b, s))) : [];
  // How far apart extra slots must be at least, in mm, if they are closer than that.
  const tooClose = (set, b) => { const least = slotWidth(b) + slotBehind; return RULES.spareSlots(set) && lack(set.slotSpacing, least) ? least : 0; };
  // `letters` and `faces` are those that `faults` was given.
  function looseFault(set, letters, faces) {
    const b = boxFrom(set), inside = insideOf(b), l = looseIn(b), named = e => `The ${edgeName(inside, e)}`, idsOf = list => list.map(e => e.id);
    if (!l) return null;
    const fault = (ids, at, text, more) => ({ ids: [...ids, 'plan'], line: { of: 'edges', list: 'looseDividers', at }, text, ...more });
    const kept = ids => ({ looseDividers: set.looseDividers.filter(id => !ids.includes(id)) }), held = changes => !unheld(looseIn(boxFrom({ ...set, ...changes })));
    if (l.meeting.length) {
      const ways = [['x', 'those from left to right'], ['y', 'those from front to back']].filter(([along]) => held(kept(idsOf(l.meeting.filter(e => e.along === along))))).map(way => way[1]);
      return fault([], idsOf(l.meeting), `Removable dividers cannot cross or meet, as each needs something fixed to hold its ends. Keep ${ways.length ? `${ways.join(' fixed or ')} fixed` : 'them all fixed'}.`);
    }
    if (l.half.length) { // the fixed one goes on where the removable one ends, with something at only one side of it
      const runs = idsOf(l.plates.filter(p => p.run.some(e => l.half.includes(e))).flatMap(p => p.run)), lineOf = id => id[0] + id.slice(1).split(',')[id[0] === 'x' ? 0 : 1], lines = l.half.map(e => lineOf(e.id)), one = l.half.length === 1;
      const rest = held({ looseDividers: [...new Set([...set.looseDividers, ...idsOf(inside.edges).filter(id => /^[xy]\d/.test(id) && lines.includes(lineOf(id)))])] });
      return fault([], runs, `${one ? named(l.half[0]) : `${l.half.length} removable dividers`} cannot be held at ${one ? 'one end' : 'an end'}, as there is something fixed on only one side of it. ${rest ? `Make the rest of ${one ? 'that divider' : 'those dividers'} removable too, or keep` : 'Keep'} ${one ? 'it' : 'them'} fixed.`);
    }
    if (l.alone.length) {
      const alone = idsOf(l.alone), meets = postsOf(inside).posts.map(({ front, back, left, right }) => idsOf([front, back, left, right].filter(Boolean))).filter(ids => ids.some(id => alone.includes(id)));
      const by = l.plates.filter(p => p.run.some(e => meets.some(ids => ids.includes(e.id)))), one = alone.length === 1;
      return fault([], idsOf(by.flatMap(p => p.run)), `${one ? `${named(l.alone[0])} would stand by itself, as it ends` : `${l.alone.length} dividers would stand by themselves, as they end`} only at removable ones. Keep ${by.length > 1 && by.every(p => held(kept(idsOf(p.run)))) ? 'one of ' : ''}those fixed.`);
    }
    const all = idsOf(l.plates.flatMap(p => p.run)), least = tooClose(set, b);
    if (least) return { ids: ['slotSpacing', 'spareSlots'], text: `The slots are ${number(slotWidth(b))} mm wide and would run into each other. Space them at least ${rounded(least, 1)} mm apart, or do without the extra slots.` };
    const high = b.dividerHeight === null ? KEPT : plateHeight(b, l);
    if (lack(high, KEPT)) {
      const height = Math.ceil((set.dividerHeight + KEPT - high) * 100 - 1e-4) / 100, lower = b.raise && !lack(plateHeight({ ...b, raise: 0 }, looseIn({ ...b, raise: 0 })), KEPT);
      return fault(['dividerHeight', lower && 'raise'].filter(Boolean), all, `The removable dividers would stand only ${number(high)} mm above ${lower ? 'the raised front row' : 'the floor'}, which is too low for their slots to hold them. ${asOffer([`make the dividers at least ${number(height)} mm high`, ...lower ? ['raise the front row less'] : [], 'keep them fixed'])}`);
    }
    return thinFault(true) || thinFault(false);

    // Slots that the outside walls, or the dividers, are too thin for, as a fault with the
    // ways out, or null. Each way is tried first and may bring no other reason, but it may
    // leave slots in the other of the two, which have a reason of their own.
    function thinFault(walls) {
      const thin = thinFor(b, l, walls), id = walls ? 'wall' : 'divider', what = walls ? 'outer walls' : 'dividers'; if (!thin.length) return null;
      const need = Math.ceil(Math.max(...thin.map(s => thickFor(b, s))) * 10 - 1e-4) / 10, lidded = walls && b.lid > 0 && thin.some(s => s.side !== 'front'), twice = thin.some(s => s.both);
      const ways = [], offer = (id, value, words) => { if (clears({ [id]: value })) ways.push([id, words]); };
      function clears(changes) {
        const now = { ...set, ...changes }, c = boxFrom(now), found = looseIn(c);
        return !thinFor(c, found, walls).length && !unheld(found) && !tooClose(now, c) && (walls || !thinFor(c, found, true).length) && !otherFaults(now, letters, faces).length;
      }
      if (need <= settingOf(id).max) offer(id, need, `make the ${what} at least ${number(need)} mm thick${walls ? ' (under Box dimensions, Fine-tune)' : ' (under Inside, Fine-tune)'}`);
      if (lidded) offer('lid', false, 'do without the lid');
      if (RULES.spareSlots(set)) offer('spareSlots', false, 'do without the extra slots');
      const { min, max } = settingOf('gap'), steps = Math.floor((Math.min(set.gap, max) - min) / 0.05 + 1e-6), gap = Array.from({ length: steps }, (_, i) => Math.round((min + (steps - i - 1) * 0.05) * 100) / 100).find(gap => clears({ gap }));
      if (gap) offer('gap', gap, `make the gap around moving parts ${number(gap)} mm or less (under Print and download)`);
      const some = [...new Set(thin.flatMap(s => s.ids))], enough = some.length && clears(kept(some)), own = enough ? some : all, one = own.length === 1; // the extra slots of the others may be left
      const why = lidded ? 'With a lid, removable dividers go in past the rim that holds it, and into slots behind that' : twice ? 'With slots for removable dividers on both sides of a divider, too little of it is left between them' : `The slots for removable dividers leave too little of the ${what} behind them`;
      return fault(ways.map(way => way[0]), own, `${why}. The ${what} must be at least ${number(need)} mm thick, and are ${number(b[id])} mm. ${asOffer([...ways.map(way => way[1]), `keep ${!enough ? 'all the removable dividers' : one ? 'that divider' : 'those dividers'} fixed`])}`, walls && { needs: { wall: need }, lid: lidded });
    }
  }
  // Why some dividers cannot be removable: the reason for each, by its id. It is only said of
  // those that would meet one that already is. The rest can be put right afterwards.
  function looseBars(set) {
    const inside = insideOf(boxFrom(set)), { ends } = postsOf(inside), on = e => set.looseDividers.includes(e?.id);
    return Object.fromEntries([...ends].filter(([e, posts]) => !on(e) && posts.some(p => p && (e.along === 'x' ? on(p.front) || on(p.back) : on(p.left) || on(p.right)))).map(([e]) => [e.id, 'This divider ends at a removable one, or one ends at it. One of the two must be fixed to hold the other. To take this one out, keep the other one fixed first.']));
  }

  // Everything wrong with the settings, the most basic first, as only the first is
  // shown. `letters` has the width and height of the text on the lid, if it has any.
  // `faces` has what each faceplate has for itself, by its wall, with the `letters` of its
  // own text. Without it, only the box itself is looked at.
  //   ids     the controls that could put it right, by id, the likeliest first. Each
  //           must help on its own
  //   text    the reason, in words
  //   needs   the least width, depth, height or wall that would do, if that is what
  //           is wrong. Sizes are those of the outside of the box
  //   wall    the wall whose style is at fault, if it is one
  //   face    the wall whose faceplate the reason is about, if that has settings of its own
  //           among `ids`. They must be those of this wall
  //   lid     true if it would not be wrong, or not as wrong, without the lid
  //   line    whose sizes are at fault: `of` is 'columns' or 'rows', and `at` the place
  //           of the one, or nothing if it is all those that are set. Or it is about
  //           what some have: `of` is 'edges' or 'sections', `at` their ids and `list` the
  //           setting that has those with it
  function faults(set, letters, faces = {}) {
    return [...otherFaults(set, letters, faces), ...[looseFault(set, letters, faces)].filter(Boolean)];
  }
  // All but that of the removable dividers, which comes last. Its ways out are tried on these.
  function otherFaults(set, letters, faces = {}) {
    const bySection = RULES.bySection(set), found = [];
    // By section, the width and depth come from the sizes of the columns and rows.
    function check(bad, ids, text, more) {
      if (!bad) return;
      const list = ids.split(' '), way = bySection && WAYS.find(way => list.includes(way.size));
      found.push(way ? { ids: [...new Set(list.map(id => WAYS.some(way => way.size === id) ? 'sectionSizes' : id))], text, line: { of: way.count }, ...more } : { ids: list, text, ...more });
    }
    for (const s of SETTINGS.filter(s => s.type === 'number' && !s.each && (!s.when || RULES[s.when](set)))) {
      const [least, most] = limitsOf(set, s), v = set[s.name];
      check(!Number.isFinite(v) || lack(v, least) || lack(most, v), s.name, `Choose a number from ${rounded(least, 1)} to ${rounded(most, -1)}${bySection && s.name === 'height' ? `, as the box with its floor${set.lid ? ' and lid' : ''} can be ${s.min} to ${s.max} mm high` : ''}.`);
    }
    check(!set.inks.some(f => f.on), 'inks', 'Tick at least one filament.');
    const b = boxFrom(set), z = sizes(b), run = s => onSide(b, s).run, along = s => ['front', 'back'].includes(s) ? 'width' : 'depth';
    check(set.dividers && (set.columns % 1 || set.rows % 1), 'columns', 'The number of sections must be whole.');
    // Measured inside or by section, the box grows by its walls, floor and lid, so making
    // those thinner leaves no more room. `taking` is what does take room from the height.
    const outside = set.sizeBy === 'outside', lid = b.lid > 0;
    const { raised } = z, taking = [raised && 'raise', ...outside ? [lid && 'lid', 'floor', lid && 'lidThickness'] : []].filter(Boolean), underLid = taking.includes('lid');
    const space = spaceIn(b);
    for (const way of WAYS) {
      if (bySection) { const own = sectionFault(set, way); if (own) found.push(own); continue; }
      const { size, count } = way, cramped = lack(space[size], LEAST_LINE); // however few the sections
      check(cramped, size + (outside ? ' wall' : ''), `There would be less than ${LEAST_LINE} mm of room inside. Make the box bigger${outside ? ' or its walls thinner' : ''}.`);
      const equal = lineUp(0, space[size], b.layout[count].map(() => null), b.divider).lines[0].size, crowded = !cramped && lack(equal, LEAST_LINE); // whatever their sizes
      check(crowded, `${count} ${size} divider`, `The sections would be less than ${LEAST_LINE} mm across. Use fewer, or a bigger box.`);
      const own = !cramped && !crowded && sizesFault(set, way);
      if (own) found.push(own);
    }
    const shallow = lack(z.raisedHeight, ROOM), deeper = { height: b.height + shallow }, enough = `${inWords(set, deeper)}, to leave ${ROOM} mm of room`;
    const shallowText = {
      raise: `The raised front row is nearly as high as the box. Raise it less, or give the box ${enough} above it.`,
      lid: `With this lid, the box needs ${enough} inside. Make it higher, or its floor or lid thinner.`,
      floor: `The floor is nearly as high as the box. Make it thinner, or give the box ${enough} above it.`,
    };
    check(shallow, [...taking, 'height'].join(' '), shallowText[taking[0]] || `The box needs ${enough}.`, { needs: deeper, lid: underLid });
    check(b.dividerHeight !== null && raised && b.dividerHeight <= raised && insideOf(b).sections.length > 1, 'dividerHeight raise', 'The dividers would not reach above the raised front row. Make them taller or raise it less.');
    check(b.lid && b.wall < LID_WALL, 'lid wall', `A sliding lid needs outer walls at least ${LID_WALL} mm thick. Those are under Box dimensions, Fine-tune.`, { needs: { wall: LID_WALL }, lid });
    check(b.lid && b.depth < 30, 'lid depth', 'A sliding lid needs a box at least 30 mm deep on the outside.', { needs: { depth: 30 }, lid });
    check(b.lid && b.walls.front === 'plate' && lack(b.frame - b.lid, 2), 'lid lidThickness frame', 'The frame must be at least 2 mm wider than the lid is thick, to leave room for the front cap. Make the lid thinner or the frame wider.', { lid });
    // The lid is a whole number of layers thick, so what it needs is too.
    const thin = lack(b.lid, leastLid(b.pull)), thicker = Math.ceil(leastLid(b.pull) / set.layer - 1e-6) * set.layer;
    check(thin, 'lidPull lidThickness', `The ${b.pull === 'scoop' ? 'thumb scoop' : 'front notch'} needs a lid at least ${number(thicker)} mm thick, to be deep enough to pull on and leave some lid beneath it. Make the lid thicker, or choose the rounded ridge or no pull.`, { lid });
    if (b.text) {
      const past = space => letters ? [letters.width > space.width && 'width', letters.height > space.height && 'depth'].filter(Boolean) : [];
      const space = lidRoom(b), over = past(space);
      const pulls = [['ridge', 'the rounded ridge'], ['none', 'no pull']].filter(([pull]) => !past(lidRoom({ ...b, pull })).length).map(([, name]) => name).join(' or '); // those with room for it. The other two take up the most
      const shallow = space.height < 3; // for even the smallest letters
      const shallowText = pulls ? `With this pull, there is no room for text on the lid. Make the box deeper, or choose ${pulls}.` : 'The box is not deep enough for this text on its lid.';
      check(over.length, ['lidText', !shallow && 'lidTextSize', pulls && 'lidPull', ...over].filter(Boolean).join(' '), shallow ? shallowText : `The text is ${number(letters?.width)} × ${number(letters?.height)} mm, but the lid has room for ${number(space.width)} × ${number(space.height)} mm. Make the text smaller${pulls && `, or choose ${pulls}`}.`, { lid });
      check(lack(b.lid + b.text.depth, 0.8), 'lidTextStyle lidTextDepth lidThickness', 'Inset text must leave at least 0.8 mm of lid below it. Make the text shallower or the lid thicker.', { lid });
    }
    const styled = rule => sides.filter(s => RULES[rule](set, s)), plated = styled('plateHere'), ribbed = styled('ribsHere'), patterned = styled('patternHere');
    // A wall too low or too narrow for its style, by the amount `missing`. `own` are
    // the settings of the style that would make it need less, and `less` says so.
    function tooSmall(wall, k, missing, what, { own = '', less = '', lid = false } = {}) {
      const needs = { [k]: b[k] + missing };
      check(missing, `gallery ${k}${own}${lid ? ' lid lidThickness' : ''}`, `${what} needs ${inWords(set, needs)}. Make the box bigger${less}, or give that wall another style.`, { needs, wall, lid });
    }
    for (const s of plated) {
      const { pictureWidth, pictureHeight } = sizes(b, s), what = `The ${s} faceplate`, narrower = { own: ' frame', less: ' or the frame narrower' };
      tooSmall(s, 'height', lack(pictureHeight, 20), what, narrower);
      tooSmall(s, along(s), lack(pictureWidth, 20), what, narrower);
    }
    for (const s of plated) if (faces[s] && RULES.plateText(set, s, faces[s])) checkText(s, faces[s]);
    // A faceplate made from text. Its letters can be made smaller in proportion, but for
    // half a millimetre, as they are measured in dots. The box is made bigger by whole ones.
    function checkText(wall, face) {
      const { letters, plateTextSize: size } = face, { min, max } = SETTINGS.find(s => s.name === 'plateTextSize'), about = { face: wall }, what = `The text on the ${wall} faceplate`;
      check(set.inks.filter(f => f.on).length < 2, 'inks plateFrom', 'Text on a faceplate needs two filaments, one for the letters and one for the background. Tick another, or make the faceplate from a picture.', about);
      if (!RULES.plateWords(set, wall, face)) return;
      check(!(size >= min && size <= max), 'plateTextSize', `On the ${wall} faceplate, choose a number from ${min} to ${max}.`, about);
      if (!letters) return;
      check(face.plateInk === face.plateGround, 'plateInk plateGround', `${what} and its background have the same filament, so it would not show. Choose another for one of them.`, about);
      const { pictureWidth, pictureHeight } = sizes(b, wall), room = { width: pictureWidth - 2 * CLEAR, height: pictureHeight - 2 * CLEAR };
      const over = Object.keys(room).filter(k => lack(room[k], letters[k]));
      if (!over.length || lack(Math.min(pictureWidth, pictureHeight), 20)) return; // or the opening itself is too small, which is said above
      const least = Math.floor(2 * size * Math.min(...Object.keys(room).map(k => (room[k] - 0.5) / letters[k]))) / 2, smaller = least >= min;
      const needs = Object.fromEntries(over.map(k => [k === 'width' ? along(wall) : k, Math.ceil(b[k === 'width' ? along(wall) : k] + letters[k] - room[k] + 0.5)]));
      const bigger = Object.entries(needs).every(([k, v]) => v <= SETTINGS.find(s => s.name === k).max);
      check(true, ['plateText', smaller && 'plateTextSize', ...bigger ? Object.keys(needs) : []].filter(Boolean).join(' '), `${what} is ${number(letters.width)} × ${number(letters.height)} mm, but there is room for ${number(room.width)} × ${number(room.height)} mm. ${smaller ? `Make its letters ${least} mm high or less` : 'Use less text'}${bigger ? `, or give the box ${inWords(set, needs)}` : ''}.`, about);
    }
    check(ribbed.length && lack(b.ribPitch, b.ribWidth + 0.4), 'ribPitch gallery', 'The ribs run into each other. Space them further apart.');
    const crowded = ribbed.filter(s => lack(run(s), b.ribWidth + 8));
    check(crowded.length, ['ribWidth', ...new Set(crowded.map(along))].join(' '), 'The ribs are too wide for this box.');
    check(patterned.length && lack(b.pattern.size * 0.7, b.pattern.line), 'patternLine patternSize gallery', 'The pattern’s lines are too wide for its size. Make them thinner or the pattern bigger.');
    for (const s of patterned) {
      const { patternHeight, lidded } = sizes(b, s), what = `The pattern on the ${s} wall`;
      tooSmall(s, 'height', lack(patternHeight, Math.min(ENOUGH, b.pattern.size + 2 * b.pattern.depth)), what, { own: ` patternSize${b.pattern.size < ENOUGH ? ' patternDepth' : ''}`, less: ' or the pattern smaller', lid: lidded && underLid });
      tooSmall(s, along(s), lack(run(s), 20), what);
    }
    if (b.cutouts) found.push(...[rimFault(set, faces), roomFault(set, CUTOUTS, 'beside'), roomFault(set, CUTOUTS, 'below')].filter(Boolean));
    if (b.holes) found.push(...[shaftFault(set), roomFault(set, HOLES, 'beside')].filter(Boolean));
    return found;
  }

  // What the box would need for the faults given, in words, or nothing. A setting of
  // the thing asked about may be out of sight until it is chosen, so if a smaller one
  // would do with less, the words say what it is now. That goes after the last size it
  // affects. `own` are the settings of that thing.
  const ASSUMED = { lidThickness: 'lid', frame: 'frame', patternSize: 'repeat' };
  function needed(set, list, own) {
    const needs = {}, why = {};
    for (const f of list) for (const k in f.needs) {
      if (f.needs[k] <= needs[k]) continue;
      const now = own.find(name => f.ids.includes(name)), size = now && number(set[now]);
      needs[k] = f.needs[k]; why[k] = now ? ` for ${/^(8|1[18](?!\d))/.test(size) ? 'an' : 'a'} ${size} mm ${ASSUMED[now]}` : '';
    }
    SPOKEN.forEach((k, i) => { if (SPOKEN.slice(i + 1).some(later => why[later] === why[k])) why[k] = ''; }); // once, after the last
    return Object.keys(needs).length ? inWords(set, needs, why) : '';
  }
  // What the box would need before every one of these walls could have a style: '' if
  // they can have it now. Only what is wrong with those walls counts, and only their
  // size: a clash between the settings of a style is put right after choosing it.
  function styleNeeds(set, walls, style) {
    const tried = { ...set, walls: { ...set.walls, ...Object.fromEntries(walls.map(w => [w, style])) } };
    return needed(tried, faults(tried).filter(f => walls.includes(f.wall)), ['frame', 'patternSize']);
  }
  // The same for a sliding lid. Under one the front wall is lower, which can leave
  // too little of it for its pattern.
  function lidNeeds(set) {
    const tried = { ...set, lid: true };
    return needed(tried, faults(tried).filter(f => f.lid), ['lidThickness']);
  }

  return { faults, styleNeeds, lidNeeds, cutoutBars, holeBars, looseBars };
}
