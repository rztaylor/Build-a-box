// The rules on the sizes of columns and rows, of the box and of its trays: whether those that are
// set fit, and what would make them.
function makeLineChecks({
  traysIn, spaceIn, lineUp, lack, holderOf, COUNTS, capital, settingOf, number, useText, those,
  asOffer, linesOf, LID_WALL, rounded,
}) {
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

  return { misfit, sizesFault, sectionFault };
}
