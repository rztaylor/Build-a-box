// Whether a box can be made from the settings: every rule that says it cannot, with
// the reason in words and the controls that could put it right. The same rules say
// what a wall style or a lid would need before it can be chosen. No page code here,
// and no geometry: the sizes of the box come from makeBoxParts. The settings, their
// limits, when each applies and the box they describe come from settings.js, by its
// SETTINGS, limitsOf, RULES, allowance, measured, linesIn, relined, withChanges and boxFrom. What a
// column, row, edge or section is called, which columns or rows an edge runs along, and
// what another number of them or another size does to their sizes, comes from sections.js,
// by its columnName, rowName, edgeName, sectionName, linesAlong, resized and withSize.
//
//   sizes, lineUp, spaceIn, insideOf, floorOf, isRaised, holeIn, holesOf, recessesOf, cutoutOn, cutoutBar, slotWidth, slotBehind, postsOf, looseIn, thickFor, liftsIn, liftTab, traysIn, restOf, stackOf, trayHeld, lidRoom, patternLack, pictureRoom, leastLid, onSide, sides   those of makeBoxParts
function makeChecks({ sizes, lineUp, spaceIn, insideOf, floorOf, isRaised, holeIn, holesOf, recessesOf, cutoutOn, cutoutBar, slotWidth, slotBehind, postsOf, looseIn, thickFor, liftsIn, liftTab, traysIn, restOf, stackOf, trayHeld, lidRoom, patternLack, pictureRoom, leastLid, onSide, sides }) {
  // The least room above the floor, and above a raised front row. It is enough for a
  // few coins or cards, and lets a box with the usual floor and lid be 12 mm high.
  const ROOM = 5;
  // A patterned wall must show one whole repeat standing out in full, and so must a
  // patterned lid. This much is enough for any size of repeat, though: how much of a big
  // one shows is a matter of taste, and every wall 40 mm high has it, even under the
  // thickest lid.
  const ENOUGH = 24;
  // A picture on the lid must be this deep, as the opening of a faceplate must. The lid is
  // always wide enough for that.
  const LEAST_PICTURE = 20;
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
  // The same for the tray that is `at` this place in the list, which has settings of its own.
  // `of` is what its layout calls them, as in that of the box, and `its` what to call it.
  const trayName = (set, at) => set.trays.length > 1 ? `tray ${at + 1}` : 'the tray', those = set => set.trays.length > 1 ? 'trays' : 'tray';
  const trayWays = (set, at) => WAYS.map(way => ({ ...way, tray: true, at, its: ` of ${trayName(set, at)}`, of: way.count, count: way.size === 'width' ? 'trayColumns' : 'trayRows', list: way.size === 'width' ? 'trayColumnWidths' : 'trayRowDepths', named: i => `${way.named(i)} of ${trayName(set, at)}` }));
  const holderOf = (set, { tray, at }) => tray ? set.trays[at] : set; // what has the settings for them
  const linesOf = (set, { count, tray, at }) => tray ? linesIn(set.trays[at][count]) : set.dividers ? linesIn(set[count]) : 1; // how many there are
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
  function misfit(set, { count, size, tray, at, of = count }) {
    const b = boxFrom(set), { [size]: room, divider } = tray ? traysIn(b)[at].inside.space : spaceIn(b), sizes = (tray ? b.trays.list[at] : b).layout[of], { lines, spare } = lineUp(0, room, sizes, divider);
    const small = sizes.findIndex(v => v !== null && !(v >= LEAST_LINE)), each = lines.find(line => line.auto)?.size;
    const taken = sizes.reduce((sum, v) => sum + (v ?? 0), (sizes.length - 1) * divider), autos = sizes.filter(v => v === null).length;
    return small >= 0 || lack(each, LEAST_LINE) || spare ? { small, each, spare, room, taken, autos } : null;
  }
  // The same as a fault, with the ways out. Each is tried and offered only if it clears
  // the fault by itself: an automatic size may be too small, and the box cannot have
  // just any size. The words are general, such as "use fewer columns", only if the next
  // one does it, and otherwise name one that does. The plan always has a way out, as the
  // sections would all fit if they were equal. For a tray, `sound` says of other settings
  // whether they bring no other fault.
  function sizesFault(set, way, sound = () => true) {
    const { count, list, size, one, wide, named, tray, at, its = '', of = count } = way, wrong = misfit(set, way), plan = tray ? 'trayPlan' : 'plan', own = holderOf(set, way);
    if (!wrong) return null;
    const { small, each, spare, room, taken, autos } = wrong, clears = changes => { const next = withChanges(set, changes, at); return !misfit(next, way) && sound(next); };
    const emptied = i => clears({ [list]: own[list].map((v, k) => k === i ? null : v) }), counts = COUNTS.filter(n => clears({ [count]: n }));
    if (small >= 0) return { tray, at, ids: [plan, ...counts.length ? [count] : []], line: { of, at: small }, text: `${capital(named(small))} needs a ${size} of at least ${LEAST_LINE} mm${emptied(small) ? ', or none at all to be automatic' : ''}.` };
    // The size of the box that would just do, as it is typed in.
    const fit = Math.ceil((set[size] + taken + autos * LEAST_LINE - room) * 100 - 1e-4) / 100, [least, most] = limitsOf(set, settingOf(size)), resizing = fit >= least && fit <= most && clears({ [size]: fit });
    const many = autos > 1 ? 's' : '', short = !autos && spare > 0;
    const reason = !autos ? `The ${one}s${its} and the dividers between them take ${number(taken)} mm, but ${tray ? 'it is' : 'the inside is'} ${number(room)} mm ${wide}${tray ? ' inside' : ''}`
      : each > 0 ? `The sizes you set leave ${number(each)} mm for ${many ? 'each' : 'the'} automatic ${one}${its}, which needs ${LEAST_LINE} mm` : `The sizes you set leave no room for the automatic ${one}${many}${its}`;
    const all = Array.from({ length: Math.min(own[count], MOST_LINES) }, (_, i) => i), empty = autos ? [] : all.filter(emptied), next = short ? counts.find(n => n > own[count]) : counts.findLast(n => n < own[count]), without = tray && sound({ ...set, tray: false });
    const ways = [
      !short && (autos ? 'set smaller sizes' : `make the ${one}s smaller`),
      empty.length && `leave ${empty.length === all.length ? 'one' : named(empty[0])} empty to ${short ? 'take the rest' : 'be automatic'}`,
      next && useText(next, own[count], one),
      resizing && `give the box a ${size} of ${number(fit)} mm${set.sizeBy === 'inside' ? ' inside' : ''}`,
      without && `do without the ${those(set)}`,
    ].filter(Boolean);
    return { tray, at, line: { of }, ids: [plan, counts.length && count, resizing && size, tray ? without && 'tray' : clears({ divider: settingOf('divider').min }) && 'divider'].filter(Boolean), text: `${reason}. ${asOffer(ways)}` };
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
      text: `${lines > 1 ? `The ${one}s, the dividers between them` : 'The section'}${ledgesOf(set) && size === 'width' ? ', the ledges for the trays' : ''} and the walls come to ${number(outer)} mm, but the box ${big ? `can be at most ${max}` : `must be at least ${min}`} mm ${wide}. ${ways.length ? asOffer(ways) : `Make the ${one}s smaller and use fewer of them.`}`,
    };
  }

  // ---------- finger cutouts and holes in the floor ----------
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
  const upTo = v => Math.ceil(v * 100 - 1e-4) / 100;
  const boxText = (set, size, v) => `give the box a ${size} of ${number(v)} mm${set.sizeBy === 'outside' ? '' : ' inside'}`;
  // The ways out in words, the last of which always is to take off what is at fault.
  function orTakeOff(ways, one, them = one ? 'this one' : 'these') {
    const words = [...ways, `take ${them} off`], last = words.pop();
    return `${capital(words.length ? `${words.join(', ')}, or ${last}` : last)}.`;
  }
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
    const limit = name => limitsOf(set, settingOf(name)), inside = insideOf(boxFrom(set)), bySection = RULES.bySection(set), kept = recessesFit(set);
    const clears = changes => { const now = { ...set, ...changes }, left = rooms(now); return left.length === all.length && !left.some(c => tight(c[which])) && !WAYS.some(way => (bySection ? sectionFault : misfit)(now, way)) && (!kept || recessesFit(now)); };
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
    const walls = sides.filter(s => cut.some(e => e.id.startsWith(s))), last = walls.pop(), one = !walls.length && cut.length === 1, without = fine({ ...set, lid: false }, null, faces);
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

  // ---------- the recesses under the base ----------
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
    const held = looseFits(set), lifted = !liftsWrong(set), known = trayFaultsIn(set), ways = [];
    const within = ([name, v]) => { const s = settingOf(name), [least, most] = s?.type === 'number' ? limitsOf(set, s) : []; return !(v < least || v > most); };
    const clears = changes => {
      const next = { ...set, ...changes }, then = recessLacks(boxFrom(next));
      return Object.entries(changes).every(within) && !kinds.some(k => then[k]) && Object.keys(now).every(k => then[k] <= now[k]) && (!held || looseFits(next)) && sound({ ...next, recesses: false, ...!lifted && { liftingFloors: [] } }, letters, faces, known);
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

  // ---------- dividers that can be taken out ----------
  // Their faults are about whether each is held at both ends, whether there is enough wall
  // or divider for the slots, and whether they are high enough to be held: KEPT at least.
  const unheld = l => !!l && l.meeting.length + l.half.length + l.alone.length > 0;
  const plateHeight = (b, l) => Math.min(...l.plates.flatMap(p => p.pieces.map(q => b.floor + b.dividerHeight - q.floor)));
  // The slots that a box has no room for, in its outside walls or in its dividers.
  const thinFor = (b, l, walls) => l ? l.slots.filter(s => !!s.side === walls && lack(walls ? b.wall : b.divider, thickFor(b, s))) : [];
  // How far apart extra slots must be at least, in mm, if they are closer than that.
  const tooClose = (set, b) => { const least = slotWidth(b) + slotBehind; return RULES.spareSlots(set) && lack(set.slotSpacing, least) ? least : 0; };
  // Whether the removable dividers of a box can be made, for whatever may not spoil that.
  function looseFits(set) {
    const b = boxFrom(set), l = looseIn(b);
    return !l || !unheld(l) && !tooClose(set, b) && ![true, false].some(walls => thinFor(b, l, walls).length) && (b.dividerHeight === null || !lack(plateHeight(b, l), KEPT));
  }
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
        return !thinFor(c, found, walls).length && !unheld(found) && !tooClose(now, c) && (walls || !thinFor(c, found, true).length) && sound(now, letters, faces);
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

  // ---------- floors that lift out ----------
  // What can be wrong with one, and by how much: its tabs are too low to hold, the dividers
  // round it are so low that it could slip over them, of which KEPT must stand above it, or
  // its tabs have no room.
  const LIFT_FAULTS = {
    low: (set, b, l) => lack(l.high, liftTab.grip),
    loose: (set, b, l) => { const missing = b.dividerHeight === null ? 0 : lack(b.floor + b.dividerHeight - l.floor - l.plate, KEPT); return missing && insideOf(b).sections.length > 1 ? missing : 0; },
    tight: (set, b, l) => l.fits ? 0 : Math.max(lack(l.wide, liftTab.least), lack(l.between, liftTab.between)),
  };
  // Whether any is, without looking for ways out, which takes long with many sections.
  const liftsWrong = set => { const b = boxFrom(set); return liftsIn(b).some(l => Object.values(LIFT_FAULTS).some(by => by(set, b, l))); };
  function liftFault(set, letters, faces) {
    const b = boxFrom(set), all = liftsIn(b), wrong = set => { const b = boxFrom(set), all = liftsIn(b); return { count: all.length, ...Object.fromEntries(Object.entries(LIFT_FAULTS).map(([kind, by]) => [kind, all.filter(l => by(set, b, l)).length])) }; };
    const now = wrong(set), kind = Object.keys(LIFT_FAULTS).find(kind => now[kind]);
    if (!kind) return null;
    // Each way out is tried. It must clear this fault by itself, leave every lifting floor
    // where it is, and leave no other reason but one about removable dividers that is there now.
    const held = looseFits(set);
    const clears = changes => { const next = { ...set, ...changes }, then = wrong(next); return then.count === now.count && !then[kind] && Object.keys(LIFT_FAULTS).every(k => then[k] <= now[k]) && sound({ ...next, liftingFloors: [] }, letters, faces) && (!held || looseFits(next)); };
    const short = all.filter(l => LIFT_FAULTS[kind](set, b, l)), missing = Math.max(...short.map(l => LIFT_FAULTS[kind](set, b, l))), ways = [], offer = (id, value, words) => { if (clears({ [id]: value })) ways.push([id, words]); };
    const one = short.length === 1, [l] = short, where = one ? HOLES.where(insideOf(b), l.section) : '', height = upTo(set.height + missing), dividerHeight = upTo(set.dividerHeight + missing), more = {};
    if (kind === 'loose') offer('dividerHeight', dividerHeight, `make the dividers at least ${number(dividerHeight)} mm high`);
    if (kind !== 'tight' && RULES.raised(set)) offer('raise', 0, 'raise the front row less');
    if (kind === 'low') {
      offer('height', height, boxText(set, 'height', height));
      if (b.lid) offer('lid', false, 'do without the lid');
      Object.assign(more, { needs: { height: b.height + missing }, lid: ways.some(way => way[0] === 'lid') });
    }
    if (kind === 'tight') {
      const wider = way => leastWider(set, way, short.map(({ section: s }) => ({ size: way.size, lines: way.size === 'width' ? [s.column, s.column + s.across - 1] : [s.row, s.row + s.down - 1] })), changes => !wrong({ ...set, ...changes }).tight);
      ways.push(...cutoutsFor(set, b, short, clears), ...roomier(set, WAYS, clears, wider));
    }
    const { grip, finger, between } = liftTab, narrow = tight(l.wide, liftTab.least), size = narrow ? l.width + 2 * l.clear : l.length + 2 * l.clear, across = (l.along === 'x') === !narrow ? 'wide' : 'deep', behind = l.tabs.some(t => !t.open);
    const text = {
      low: () => `The tabs of ${one ? `the lifting floor${where}` : `${short.length} lifting floors`} would stand only ${number(Math.max(0, Math.min(...short.map(l => l.high))))} mm high, and they need ${grip} mm to hold them by.`,
      loose: () => `${one ? `The lifting floor${where}` : `${short.length} lifting floors`} could slip over the dividers, which must stand at least ${KEPT} mm above ${one ? 'it' : 'them'}.`,
      tight: () => !one ? `${short.length} lifting floors do not fit. The two tabs of each must be ${liftTab.least} mm wide with ${between} mm between them, and need ${finger} mm behind them for a finger where there is no cutout.`
        : `The lifting floor${where} does not fit. ${narrow ? `Its tabs must be ${liftTab.least} mm wide, for which it needs ${number(liftTab.least + 2 * l.clear)} mm` : `Its two tabs, ${between} mm between them${behind ? ` and ${finger} mm for a finger behind ${l.tabs.every(t => !t.open) ? 'each' : 'one'}` : ''} come to ${rounded(size + between - l.between, 1)} mm`}, and the section is ${number(size)} mm ${across}.`,
    }[kind]();
    return { ids: [...new Set(ways.map(way => way[0]).filter(Boolean)), 'plan'], line: { of: 'sections', list: 'liftingFloors', at: short.map(l => l.section.id) }, text: `${text} ${orTakeOff(ways.map(way => way[1]), one)}`, ...more };
  }
  // Finger cutouts that give the tabs of these lifting floors room, as they then stand
  // right against the wall: on one side, or on two opposite ones. A side may have several
  // edges, and any of them must do. They are switched on in the plan, so there is no control.
  function cutoutsFor(set, b, short, clears) {
    const { edges } = insideOf(b), SIDES = { 'on the left': ['y', 1], 'on the right': ['y', 0], 'in front': ['x', 1], behind: ['x', 0] }, along = ([way, k], { section: s }) => edges.filter(e => e.along === way && e.between[k] === s.id);
    const helps = names => {
      const each = short.flatMap(l => names.map(name => along(SIDES[name], l)));
      return Array.from({ length: Math.max(...each.map(of => of.length)) }, (_, i) => each.map(of => of[i % of.length].id)).every(ids => clears({ cutouts: [...new Set([...set.cutouts, ...ids])].sort() }));
    };
    const [left, right, front, behind] = Object.keys(SIDES), found = [[left], [right], [front], [behind], [left, right], [front, behind]].find(helps), its = short.length === 1 ? 'its section' : 'their sections';
    return found ? [[null, `give ${its} ${found.length === 1 ? `a finger cutout ${found[0]}` : `finger cutouts ${found[0] === left ? 'on the left and right' : 'in front and behind'}`}`]] : [];
  }

  // ---------- the trays ----------
  // What can be wrong with all of them: they are too high for the room there is, or leave
  // too little under them, they are too narrow for their finger holds, or the dividers do
  // not hold them level. `tooHigh` is by how much.
  const tooHigh = b => Math.max(lack(trayRoom(b), stackOf(b)), restsUp(b) ? 0 : lack(sizes(b).raisedHeight, ROOM));
  // Whether they stand on the floor or on dividers of a height that is given, and how much
  // height there is above that, or above such dividers beside a ledge.
  const restsUp = b => b.trays.on === 'floor' || b.trays.on === 'dividers' && b.dividerHeight !== null;
  const trayRoom = b => { const base = restsUp(b) ? restOf(b) : b.dividerHeight !== null && insideOf(b).sections.length > 1 ? b.floor + b.dividerHeight : -Infinity; return b.height - b.lid - b.trays.below - base; };
  const TRAY_FAULTS = {
    low: b => tooHigh(b) > 0,
    narrow: (b, all) => lack(all[0].wide, liftTab.least) > 0,
    tips: b => b.trays.on === 'dividers' && !trayHeld(b),
  };
  // And with each: its sections are too small or do not fit, or a finger hold leaves too
  // little of one.
  const EACH_TRAY = {
    whole: (set, at) => set.trays[at].trayColumns % 1 || set.trays[at].trayRows % 1,
    ...Object.fromEntries([0, 1].map(i => [['trayColumns', 'trayRows'][i], (set, at) => !!misfit(set, trayWays(set, at)[i])])),
    cramped: (set, at, all) => all[at].cramped.length > 0,
  };
  // Every one there is, as { kind, at }, the first of each kind first.
  function trayFaultsIn(set) {
    const b = boxFrom(set), all = traysIn(b), seen = new Map(), places = set.trays.map((_, at) => at);
    if (!all.length || ![b.width, b.depth, b.height].every(Number.isFinite)) return [];
    const wrong = (kind, at) => { const key = kind + JSON.stringify(b.trays.list[at].layout) + (kind === 'whole' ? at : ''); if (!seen.has(key)) seen.set(key, !!EACH_TRAY[kind](set, at, all)); return seen.get(key); }; // once for those that are alike
    return [...places.filter(at => wrong('whole', at)).map(at => ({ kind: 'whole', at })), ...Object.keys(TRAY_FAULTS).filter(kind => TRAY_FAULTS[kind](b, all)).map(kind => ({ kind })), ...Object.keys(EACH_TRAY).slice(1).flatMap(kind => places.filter(at => wrong(kind, at)).map(at => ({ kind, at })))];
  }
  // Whether nothing is wrong but maybe with removable dividers. It is asked for each way out
  // that is tried, so what would put a tray or a lifting floor right is not worked out.
  // `known` are those of trayFaultsIn that do not count, and `most` how many others there may be.
  function sound(set, letters, faces, known = [], most = 0) {
    const others = otherFaults(set, letters, faces, true);
    return others.length <= most && !others.some(f => f.over) && !liftsWrong(set) && trayFaultsIn(set).every(f => known.some(({ kind, at }) => kind === f.kind && at === f.at));
  }
  const fine = (set, letters, faces) => looseFits(set) && sound(set, letters, faces); // whether the box can be made
  // Lower ones, or fewer, that take this much less height. All of them are made lower together,
  // taken from the deepest, and it does not matter which of them go.
  function lessHeight(set, missing, clears) {
    const many = set.trays.length > 1, least = settingOf('trayDepth').min, spare = set.trays.reduce((sum, t) => sum + Math.max(0, t.trayDepth - least), 0), less = Math.ceil(missing * 10 - 1e-4) / 10, ways = [];
    const lower = () => { let left = less; return set.trays.map(t => { const by = Math.min(left, Math.max(0, t.trayDepth - least)); left -= by; return { ...t, trayDepth: Math.round((t.trayDepth - by) * 1e4) / 1e4 }; }); };
    if (!lack(spare, less) && clears({ trays: lower() })) ways.push(many ? ['trayList', `make them ${number(less)} mm lower in all`] : ['trayDepth', `make the tray ${number(Math.floor((set.trays[0].trayDepth - missing) * 10 + 1e-4) / 10)} mm deep or less`]);
    const deepest = [...set.trays].sort((p, q) => q.trayDepth - p.trayDepth), fewer = COUNTS.findLast(n => n < set.trays.length && [deepest.slice(0, n), deepest.slice(-n)].every(trays => clears({ trays })));
    if (fewer) ways.push(['trayList', useText(fewer, set.trays.length, 'tray')]);
    return ways;
  }
  // The reason for the first of them. By section the box grows with the trays, and `over` is
  // by how much they then make it higher than any box can be.
  function trayFault(set, letters, faces, over = 0) {
    const inThem = trayFaultsIn(set), now = over ? [{ kind: 'over' }, ...inThem] : inThem, [{ kind, at } = {}] = now, most = over ? otherFaults(set, letters, faces, true).length - 1 : 0, many = set.trays.length > 1, [they, them, are] = many ? ['trays', 'them', 'are'] : ['tray', 'it', 'is'];
    if (!kind) return null;
    if (kind === 'whole') return { tray: true, at, ids: ['trayColumns', 'trayRows', 'tray'], text: `The number of sections in ${trayName(set, at)} must be whole.` };
    // Each way out is tried. It must clear this fault by itself, and leave no other reason but
    // one about the trays or removable dividers that is there now.
    const held = looseFits(set), fits = next => sound(next, letters, faces, now.slice(1), most) && (!held || looseFits(next)), clears = changes => fits(withChanges(set, changes, at));
    const b = boxFrom(set), all = traysIn(b), t = all[at ?? 0], ways = [], offer = (id, value, words) => { if (clears({ [id]: value })) ways.push([id, words]); }, more = {};
    const [along, across] = t.along === 'x' ? WAYS : [...WAYS].reverse(), wider = way => leastWider(set, way, [{ size: way.size, lines: [0, linesOf(set, way) - 1] }], clears);
    // The last way out is to do without them. If even that is not enough by itself and there
    // is no other, what the box needs then is said with it.
    const fault = (text, more) => {
      offer('tray', false, `do without the ${they}`);
      const left = !ways.length && faults({ ...set, tray: false }, letters, faces)[0]; if (left) ways.push(['tray', `do without the ${they}`]);
      return { tray: true, at, text: `${text} ${asOffer(ways.map(way => way[1]))}${left ? ` Then there is more to change: ${left.text}` : ''}`, ...more, ids: [...new Set(ways.map(way => way[0]))] };
    };
    if (kind === 'over') {
      const highest = settingOf('height').max; let under = set.height, less = lessHeight(set, over, clears);
      if (!less.length && under > ROOM) { // the height would have to be less too, so this is for the least there can be
        const low = { ...set, height: ROOM }; over -= under - ROOM; under = ROOM;
        less = lessHeight(low, over, changes => sound({ ...low, ...changes }, letters, faces, now.slice(1), most));
      }
      ways.push(...less); if (b.lid) offer('lid', false, 'do without the lid');
      return fault(`The ${they} ${many ? 'come' : 'comes'} to ${rounded(stackOf(b), 1)} mm with ${many ? 'their floors' : 'its floor'}. With ${under > ROOM ? '' : 'only '}${number(under)} mm of height under ${them} the box would be ${number(highest + over)} mm high, and it can be ${highest} mm at most.`, { over: true });
    }
    if (kind === 'low') {
      const z = sizes(b), { on } = b.trays, missing = tooHigh(b), height = upTo(set.height + missing), room = trayRoom(b);
      ways.push(...lessHeight(set, missing, clears));
      const short = RULES.shortDividers(set) && on !== 'floor' && Math.floor((set.dividerHeight - missing) * 100 + 1e-4) / 100;
      if (short >= settingOf('dividerHeight').min) offer('dividerHeight', short, `make the dividers ${number(short)} mm high or less`);
      if (RULES.raised(set)) offer('raise', 0, 'raise the front row less');
      if (height <= limitsOf(set, settingOf('height'))[1]) offer('height', height, boxText(set, 'height', height));
      if (b.lid) offer('lid', false, 'do without the lid');
      const text = lack(room, stackOf(b)) ? `The ${they} ${many ? 'come' : 'comes'} to ${rounded(stackOf(b), 1)} mm with ${many ? 'their floors' : 'its floor'}, but there is room for only ${rounded(Math.max(0, room), -1)} mm between the ${on === 'floor' ? z.raised ? 'raised floor' : 'floor' : 'dividers'} and the ${b.lid ? 'lid' : 'rim'}.`
        : `The ${they} ${many ? 'leave' : 'leaves'} ${number(Math.max(0, z.raisedHeight))} mm of height ${z.raised ? 'above the raised front row' : `under ${them}`}, and at least ${ROOM} mm is needed.`;
      return fault(text, { needs: { height: b.height + missing }, lid: ways.some(way => way[0] === 'lid') });
    }
    if (kind === 'narrow') {
      ways.push(...bigger(set, across, clears, wider));
      return fault(`The ${they} ${are} too ${{ wide: 'narrow', deep: 'shallow' }[across.wide]} from ${across.size === 'depth' ? 'front to back' : 'left to right'} for ${many ? 'their' : 'its'} finger holds, which must be ${liftTab.least} mm wide.`);
    }
    if (kind === 'tips') {
      offer('trayRest', 'ledge', `rest ${them} on a ledge`);
      return fault(`The ${they} would tip on the dividers when a corner is filled, as the fixed ones do not reach far enough towards every corner.`);
    }
    const waysIn = trayWays(set, at), its = trayName(set, at), own = waysIn.find(way => way.count === kind), mine = set.trays[at];
    if (own) {
      const { lines } = lineUp(0, t.inside.space[own.size], Array(linesOf(set, own)).fill(null), b.trays.divider), few = lack(lines[0].size, LEAST_LINE);
      if (!few) return sizesFault(set, own, fits); // or there are too many of them, whatever their sizes
      const fewer = COUNTS.findLast(n => n < mine[own.count] && clears({ [own.count]: n })); if (fewer) ways.push([own.count, useText(fewer, mine[own.count], own.one)]);
      return fault(`The ${own.one}s of ${its} would be less than ${LEAST_LINE} mm ${own.wide}.`);
    }
    // Cramped by a finger hold.
    const way = waysIn.find(way => way.size === along.size), { count, list, one, wide } = way, [first, span] = t.along === 'x' ? ['column', 'across'] : ['row', 'down'], single = t.cramped.length === 1;
    const fewer = COUNTS.findLast(n => n < mine[count] && clears({ [count]: n })); if (fewer) ways.push([count, useText(fewer, mine[count], one)]);
    // Or the columns that the holds are in are made wider, each to what it needs.
    const widths = new Map(t.cramped.filter(({ section: s }) => s[span] === 1).map(({ section: s, missing }) => [s[first], upTo(s[t.along + 1] - s[t.along + 0] + missing)])), each = [...widths.keys()].sort((p, q) => p - q), size = Math.max(...widths.values());
    if (widths.size && clears({ [list]: each.reduce((sizes, i) => withSize(sizes, i, size), mine[list]) })) ways.push(['trayPlan', `make ${each.map(i => each.length > 1 ? along.named(i) : way.named(i)).join(' and ')} at least ${number(size)} mm ${wide}`]);
    ways.push(...bigger(set, along, clears, wider));
    const found = fault(`The finger ${single ? 'hold' : 'holds'} of ${its} ${single ? 'leaves' : 'leave'} too little of ${single && t.inside.sections.length > 1 ? sectionName(t.inside, t.cramped[0].section).replace(/^C/, 'c') : single ? 'it' : `${t.cramped.length} of its sections`}. At least ${LEAST_LINE} mm must be left past ${single ? 'it' : 'them'}.`);
    return { ...found, ids: [...new Set([...found.ids.filter(id => id !== 'tray'), 'trayPlan', ...found.ids])], line: { of: 'sections', at: t.cramped.map(c => c.section.id) } };
  }
  // Trays also take room from the sections of the box, and so can be why something else no
  // longer fits. Then the reason says so, with what would do. It is only offered if the box
  // can be made then.
  function blameTrays(set, fault, letters, faces) {
    const [they, them] = set.trays.length > 1 ? ['trays take', 'them'] : ['tray takes', 'it'], under = ledgesOf(set) ? 'below' : 'ledge';
    const ways = [['trayRest', { trayRest: under }, `rest ${them} on ${under === 'ledge' ? 'a ledge' : undivided(set) ? 'the floor' : 'the dividers'}`], ['tray', { tray: false }, `do without ${them}`]].filter(([, changes]) => fine({ ...set, ...changes }, letters, faces));
    return ways.length ? { ...fault, ids: [...fault.ids, ...ways.map(way => way[0])], text: `${fault.text} The ${they} some of the room, so you could also ${ways.map(way => way[2]).join(' or ')} (under Lift-out trays).` } : fault;
  }

  // ---------- the pattern or picture on the lid ----------
  // The pulls that would do instead, each with what it is called. The other two take up more.
  const otherPulls = (b, fits) => [['ridge', 'the rounded ridge'], ['none', 'no pull']].filter(([pull]) => pull !== b.pull && fits({ ...b, pull }));
  // What is wrong with it, and by how much: the `lines` of a pattern are too wide for its
  // repeat, or the lid is not deep enough to have `room` for a whole one, or for a picture.
  function lidDecorLacks(set) {
    const b = boxFrom(set), { size, line } = b.lidPattern || {};
    if (!b.lidPattern) return { lines: 0, room: b.lidPicture ? missing(pictureRoom(b).height, LEAST_PICTURE) : 0 };
    return { lines: RULES.lidPatternLine(set) ? lack(size * 0.7, line) : 0, room: missing(0, patternLack(b, Math.min(ENOUGH, size))) };
  }
  // Each of those as a fault, with the ways out. Each way is tried. It must clear the fault by
  // itself, make the other one no worse and bring no other reason, about the trays or the
  // recesses either. What is wrong with something else already has a reason of its own. None
  // of the ways takes room from the text, so that is left out, and a picture has none.
  // `faces` are those that `faults` was given.
  function lidDecorFaults(set, faces) {
    const now = lidDecorLacks(set), b = boxFrom(set), found = [];
    if (!now.lines && !now.room) return found;
    const held = looseFits(set), lacks = recessLacks(b), rest = { lidDecor: 'none', lidText: '', recesses: false, ...liftsWrong(set) && { liftingFloors: [] } }, trays = trayFaultsIn(set);
    // By the kind of thing that does not fit, or by their first sentence without its numbers,
    // as how many there are and their ways out differ with the size.
    const reasons = set => otherFaults({ ...set, ...rest }, null, faces, true).map(f => f.line?.list || f.text.split('. ')[0].replace(/[\d.]+/g, '')), known = reasons(set);
    const within = ([name, v]) => { const s = settingOf(name), [least, most] = s?.type === 'number' ? limitsOf(set, s) : []; return !(v < least || v > most); };
    const clears = (kind, changes) => {
      const next = { ...set, ...changes }, then = lidDecorLacks(next);
      return Object.entries(changes).every(within) && !then[kind] && Object.keys(now).every(k => then[k] <= now[k]) && Object.entries(recessLacks(boxFrom(next))).every(([k, v]) => !v || lacks[k]) && (!held || looseFits(next))
        && sound({ ...next, ...rest }, null, faces, trays, known.length) && (!known.length || reasons(next).every(why => known.includes(why)));
    };
    if (now.lines) {
      const thinner = clears('lines', { lidPatternLine: Math.floor(set.lidPatternSize * 7 + 1e-4) / 10 }), bigger = clears('lines', { lidPatternSize: Math.ceil(set.lidPatternLine / 0.35 - 1e-4) / 2 });
      fault('The lines of the lid’s pattern are too wide for its size.', [thinner && ['lidPatternLine', 'make them thinner'], bigger && ['lidPatternSize', thinner ? 'the pattern bigger' : 'make the pattern bigger']], ' or ');
    }
    if (now.room) {
      const ways = [], picture = b.lidPicture, offer = (id, changes, words) => { if (clears('room', changes)) ways.push([id, words]); }, rows = WAYS[1];
      const least = settingOf('lidPatternSize').min, size = Array.from({ length: 2 * (ENOUGH - least) + 1 }, (_, i) => ENOUGH - i / 2).find(v => !picture && v < set.lidPatternSize && !missing(0, patternLack(b, v)));
      if (size) offer('lidPatternSize', { lidPatternSize: size }, `make the size of one repeat ${number(size)} mm or less`);
      if (RULES.bySection(set)) { const { changes, text } = widerLines(set, rows, [{ size: 'depth', lines: [0, linesOf(set, rows) - 1] }], measured(set).depth + now.room); offer('sectionSizes', changes, text); }
      else offer('depth', { depth: upTo(set.depth + now.room) }, `give the box ${inWords(set, { depth: b.depth + now.room })}`);
      const pulls = otherPulls(b, ({ pull }) => clears('room', { lidPull: pull }));
      if (pulls.length) ways.push(['lidPull', `choose ${pulls.map(([, name]) => name).join(' or ')}`]);
      // Taking a picture off is offered beside the others, as the reason then stands by the choice
      // of it. But it brings the lid's text back, and nobody can say yet whether that fits.
      if (picture && !set.lidText.trim()) offer('lidDecor', { lidDecor: 'none' }, 'take the picture off');
      fault(picture ? `From front to back, the lid has ${number(Math.max(0, pictureRoom(b).height))} mm for a picture, which needs ${LEAST_PICTURE} mm.` : 'The lid has no room for one whole repeat of its pattern.', ways, ', or ', ways.some(([id]) => id === 'sectionSizes') && { line: { of: rows.count } });
    }
    return found;

    // To take the pattern off always helps, but is only offered if nothing else does. So it is with a picture.
    function fault(text, offered, or, more) {
      const ways = offered.filter(Boolean); if (!ways.length) ways.push(['lidDecor', `take the ${b.lidPicture ? 'picture' : 'pattern'} off`]);
      const words = ways.map(way => way[1]), last = words.pop();
      found.push({ ids: ways.map(way => way[0]).sort((a, b) => (b === 'lidDecor') - (a === 'lidDecor')), lid: true, text: `${text} ${capital(words.length ? `${words.join(', ')}${or}${last}` : last)}.`, ...more });
    }
  }

  // Everything wrong with the settings, the most basic first, as only the first is
  // shown. `letters` has the width and height of the text on the lid, if it has any.
  // `faces` has what each faceplate has for itself, by its wall, with the `letters` of its
  // own text. Without it, only the box itself is looked at. What is wrong with the
  // trays themselves is only looked at once the rest is right.
  //   ids     the controls that could put it right, by id, the likeliest first. Each
  //           must help on its own
  //   text    the reason, in words
  //   needs   the least width, depth, height or wall that would do, if that is what
  //           is wrong. Sizes are those of the outside of the box
  //   wall    the wall whose style is at fault, if it is one
  //   face    the wall whose faceplate the reason is about, if that has settings of its own
  //           among `ids`. They must be those of this wall
  //   tray    true if it is about the trays themselves, and `at` the place in the list of the
  //           one it is about, if it is about one. Then `ids` and `line` are about that one
  //   lid     true if it would not be wrong, or not as wrong, without the lid
  //   line    whose sizes are at fault: `of` is 'columns' or 'rows', and `at` the place
  //           of the one, or nothing if it is all those that are set. Or it is about
  //           what some have: `of` is 'edges' or 'sections', `at` their ids and `list` the
  //           setting that has those with it
  function faults(set, letters, faces = {}) {
    const found = [...otherFaults(set, letters, faces), ...[looseFault(set, letters, faces)].filter(Boolean)], [first, ...rest] = found;
    return set.tray && first && !first.tray && !first.typed ? [blameTrays(set, first, letters, faces), ...rest] : found;
  }
  // Why trays leave no height for what is under them, in a box measured by section. It is for
  // the height that was typed, or for the least there can be if that is none.
  const depthsWrong = set => { const { min, max } = settingOf('trayDepth'); return !set.trays.every(t => t.trayDepth >= min && t.trayDepth <= max); };
  function overFault(set, letters, faces, bare) {
    if (bare) return { ids: ['tray'], text: '', tray: true, over: true };
    const setting = settingOf('height'), height = set.height >= ROOM && set.height <= limitsOf({ ...set, tray: false }, setting)[1] ? set.height : ROOM;
    return trayFault({ ...set, height }, letters, faces, height - limitsOf(set, setting)[1]);
  }
  // All but that of the removable dividers, which comes last. Its ways out are tried on these.
  // With `bare`, those of the trays and the lifting floors are left out too, but not what the
  // trays take from the rest, and those of the recesses and of the lid's pattern are only
  // counted, without their words.
  function otherFaults(set, letters, faces = {}, bare = false) {
    const bySection = RULES.bySection(set), found = [];
    // By section, the width and depth come from the sizes of the columns and rows.
    function check(bad, ids, text, more) {
      if (!bad) return;
      const list = ids.split(' '), way = bySection && WAYS.find(way => list.includes(way.size));
      found.push(way ? { ids: [...new Set(list.map(id => WAYS.some(way => way.size === id) ? 'sectionSizes' : id))], text, line: { of: way.count }, ...more } : { ids: list, text, ...more });
    }
    for (const s of SETTINGS.filter(s => s.type === 'number' && !s.each && (!s.when || RULES[s.when](set)))) {
      const v = set[s.name], trays = bySection && s.name === 'height' && set.tray, of = trays && depthsWrong(set) ? { ...set, tray: false } : set, [least, most] = limitsOf(of, s); // a depth that is wrong has its own reason
      if (trays && lack(most, ROOM) && !lack(limitsOf({ ...set, tray: false }, s)[1], ROOM)) { found.push(overFault(set, letters, faces, bare)); continue; }
      check(!Number.isFinite(v) || lack(v, least) || lack(most, v), s.name, `Choose a number from ${rounded(least, 1)} to ${rounded(most, -1)}${bySection && s.name === 'height' ? `, as the box with its floor${set.lid && set.tray ? ', trays and lid' : set.lid ? ' and lid' : set.tray ? ' and trays' : ''} can be ${s.min} to ${s.max} mm high` : ''}.`, { typed: !(bySection && s.name === 'height') });
    }
    if (set.tray) set.trays.forEach((t, at) => { const { min, max } = settingOf('trayDepth'), v = t.trayDepth; check(!(v >= min && v <= max), 'trayDepth', `${set.trays.length > 1 ? `For tray ${at + 1}, choose` : 'Choose'} a number from ${min} to ${max}.`, { typed: true, tray: true, at }); for (const k of ['trayColumns', 'trayRows']) check(!(t[k] >= 1 && t[k] <= MOST_LINES), k, `${set.trays.length > 1 ? `For tray ${at + 1}, choose` : 'Choose'} a number from 1 to ${MOST_LINES}.`, { typed: true, tray: true, at }); });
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
    const shallow = b.trays && !lack(sizes({ ...b, trays: null }).raisedHeight, ROOM) ? 0 : lack(z.raisedHeight, ROOM), deeper = { height: b.height + shallow }, enough = `${inWords(set, deeper)}, to leave ${ROOM} mm of room`;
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
    if (b.lidPattern || b.lidPicture) found.push(...bare ? Object.values(lidDecorLacks(set)).filter(Boolean).map(() => ({ ids: ['lidDecor'], text: '' })) : lidDecorFaults(set, faces));
    if (b.text) {
      const past = space => letters ? [letters.width > space.width && 'width', letters.height > space.height && 'depth'].filter(Boolean) : [];
      const space = lidRoom(b), over = past(space);
      const pulls = otherPulls(b, b => !past(lidRoom(b)).length).map(([, name]) => name).join(' or '); // those with room for it
      const shallow = space.height < 3; // for even the smallest letters
      const deeper = bySection ? `Make the ${linesOf(set, WAYS[1]) > 1 ? 'rows' : insideOf(b).sections.length > 1 ? 'sections' : 'section'} deeper under Box dimensions` : 'Make the box deeper';
      const shallowText = pulls ? `With this pull, there is no room for text on the lid. ${deeper}, or choose ${pulls}.` : 'The box is not deep enough for this text on its lid.';
      check(over.length, ['lidText', !shallow && 'lidTextSize', pulls && 'lidPull', ...over].filter(Boolean).join(' '), shallow ? shallowText : `The text is ${number(letters?.width)} × ${number(letters?.height)} mm, but the lid has room for ${number(space.width)} × ${number(space.height)} mm. Make the text smaller${pulls && `, or choose ${pulls}`}.`, { lid });
      check(!b.lidPattern && lack(b.lid + b.text.depth, 0.8), 'lidTextStyle lidTextDepth lidThickness', 'Inset text must leave at least 0.8 mm of lid below it. Make the text shallower or the lid thicker.', { lid });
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
    if (b.recess) { const lacks = recessLacks(b); found.push(...RECESS_FAULTS.filter(kinds => kinds.some(k => lacks[k])).map(kinds => bare ? { ids: ['recesses'], text: '' } : recessFault(set, kinds, letters, faces))); }
    if (b.lifts && !bare) found.push(...[liftFault(set, letters, faces)].filter(Boolean));
    if (b.trays && !bare && !found.length) found.push(...[trayFault(set, letters, faces)].filter(Boolean));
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
  // size: a clash between the settings of a style is put right after choosing it. Lifting
  // floors, removable dividers, recesses and the pattern or picture on the lid are left out, as they make
  // no difference to a wall and take long to look at.
  function styleNeeds(set, walls, style) {
    const tried = { ...set, liftingFloors: [], looseDividers: [], recesses: false, lidDecor: 'none', walls: { ...set.walls, ...Object.fromEntries(walls.map(w => [w, style])) } };
    return needed(tried, otherFaults(tried, null, {}, true).filter(f => walls.includes(f.wall)), ['frame', 'patternSize']);
  }
  // The same for a sliding lid. Under one the front wall is lower, which can leave
  // too little of it for its pattern. The recesses make no difference to it either, and
  // what is wrong with the pattern or picture on it is put right after choosing it.
  function lidNeeds(set) {
    const tried = { ...set, lid: true, recesses: false, lidDecor: 'none' };
    return needed(tried, faults(tried).filter(f => f.lid), ['lidThickness']);
  }

  return { faults, styleNeeds, lidNeeds, cutoutBars, holeBars, looseBars };
}
