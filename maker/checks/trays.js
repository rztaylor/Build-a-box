// The rules on the trays: whether they fit, are held and can be gripped, and when they are to blame
// for what is wrong under them. Also whether a box as a whole is `sound`, which every rule asks
// before it offers a way out.
function makeTrayChecks({
  lack, stackOf, sizes, ROOM, restOf, insideOf, liftTab, trayHeld, misfit, trayWays, traysIn,
  settingOf, number, COUNTS, useText, trayName, WAYS, leastWider, linesOf, asOffer, rounded, upTo,
  boxText, bigger, lineUp, sizesFault,
}, rules) {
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
    const others = rules.otherFaults(set, letters, faces, true);
    return others.length <= most && !others.some(f => f.over) && !rules.liftsWrong(set) && trayFaultsIn(set).every(f => known.some(({ kind, at }) => kind === f.kind && at === f.at));
  }
  const fine = (set, letters, faces) => rules.looseFits(set) && sound(set, letters, faces); // whether the box can be made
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
    const inThem = trayFaultsIn(set), now = over ? [{ kind: 'over' }, ...inThem] : inThem, [{ kind, at } = {}] = now, most = over ? rules.otherFaults(set, letters, faces, true).length - 1 : 0, many = set.trays.length > 1, [they, them, are] = many ? ['trays', 'them', 'are'] : ['tray', 'it', 'is'];
    if (!kind) return null;
    if (kind === 'whole') return { tray: true, at, ids: ['trayColumns', 'trayRows', 'tray'], text: `The number of sections in ${trayName(set, at)} must be whole.` };
    // Each way out is tried. It must clear this fault by itself, and leave no other reason but
    // one about the trays or removable dividers that is there now.
    const held = rules.looseFits(set), fits = next => sound(next, letters, faces, now.slice(1), most) && (!held || rules.looseFits(next)), clears = changes => fits(withChanges(set, changes, at));
    const b = boxFrom(set), all = traysIn(b), t = all[at ?? 0], ways = [], offer = (id, value, words) => { if (clears({ [id]: value })) ways.push([id, words]); }, more = {};
    const [along, across] = t.along === 'x' ? WAYS : [...WAYS].reverse(), wider = way => leastWider(set, way, [{ size: way.size, lines: [0, linesOf(set, way) - 1] }], clears);
    // The last way out is to do without them. If even that is not enough by itself and there
    // is no other, what the box needs then is said with it.
    const fault = (text, more) => {
      offer('tray', false, `do without the ${they}`);
      const left = !ways.length && rules.faults({ ...set, tray: false }, letters, faces)[0]; if (left) ways.push(['tray', `do without the ${they}`]);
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

  return { trayFaultsIn, sound, fine, trayFault, blameTrays };
}
