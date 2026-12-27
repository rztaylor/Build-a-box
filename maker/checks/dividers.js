// The rules on dividers that can be taken out: whether each is held and has room for its slots, and
// which cannot be made removable.
function makeDividerChecks({
  lack, thickFor, slotWidth, slotBehind, looseIn, KEPT, insideOf, postsOf, number, rounded, asOffer,
  settingOf,
}, rules) {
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
        return !thinFor(c, found, walls).length && !unheld(found) && !tooClose(now, c) && (walls || !thinFor(c, found, true).length) && rules.sound(now, letters, faces);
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

  return { looseFits, looseFault, looseBars };
}
