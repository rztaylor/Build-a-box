// The rules on floors that lift out: whether each fits its section and a finger gets at its tabs,
// and what would make it so.
function makeLiftChecks({
  lack, liftTab, KEPT, insideOf, liftsIn, HOLES, upTo, number, boxText, leastWider, roomier, WAYS,
  tight, rounded, orTakeOff,
}, rules) {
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
    const held = rules.looseFits(set);
    const clears = changes => { const next = { ...set, ...changes }, then = wrong(next); return then.count === now.count && !then[kind] && Object.keys(LIFT_FAULTS).every(k => then[k] <= now[k]) && rules.sound({ ...next, liftingFloors: [] }, letters, faces) && (!held || rules.looseFits(next)); };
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

  return { liftsWrong, liftFault };
}
