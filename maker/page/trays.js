// The section on trays: the list of them, which one is being worked on, and what they take and leave.
function pageTrays({
  number, state, typedRight, $, boxParts, problem, trayPlan, tray, fillIn, explain, preview, run,
  copy, offered,
}, page) {
  // What the trays take and leave. What a ledge takes is said before they are switched on, as
  // the sections may have been made to measure.
  const REACH = 80, HAND = 90; // how far down a finger still lifts a tray, and the room a hand needs to go in, in mm
  function trayNotes(b, z) {
    const ledge = number(ledgeWidth(state.set)), both = number(2 * ledgeWidth(state.set)), known = typedRight() && [b.width, b.depth, b.height].every(v => v > 0), bySection = RULES.bySection(state.set), open = undivided(state.set);
    const many = state.set.trays.length > 1, [they, them, s] = many ? ['trays', 'them', ''] : ['tray', 'it', 's'], narrower = `makes ${bySection ? 'the box' : 'the space for the sections'} ${both} mm ${bySection ? 'wider' : 'narrower'}`;
    $('trayRest').options[0].text = open ? 'The floor' : 'The dividers';
    if (!b.trays) { $('trayNote').textContent = `Shallow trays with sections of their own, as wide and deep as the box, that lift out one after the other.${known && state.set.trayRest === 'ledge' ? ` The ledge they rest on ${narrower}.` : ''}`; return; }
    const all = boxParts.traysIn(b), t = all[state.level], { sections, columns, rows } = t.inside, fits = known && [...columns, ...rows].every(line => line.size > 0), stack = boxParts.stackOf(b), { on, below } = b.trays;
    const rest = boxParts.restOf(b), top = b.height - b.lid, spare = top - rest - stack, end = b.lid ? 'lid' : 'rim', takes = `The ${they} take${s} ${number(stack)} mm with ${many ? 'their floors' : 'its floor'}`;
    const fit = known && z.raisedHeight > -1e-6 && spare > 0; // or the reason that they do not says enough
    $('trayNote').textContent = !known ? 'How much height is left follows once every size makes sense.'
      : !fit ? `${takes}.` : on === 'floor' ? `${takes}, and ${number(spare)} mm of height is left above ${them}.`
      : `There is ${number(z.sectionHeight)} mm of height left under the ${they}${z.raised ? `, and ${number(z.raisedHeight)} mm in the raised front row` : ''}. ${takes}, and end${s} ${number(spare)} mm below the ${end}.`;
    const heavy = known && z.sectionHeight > 0 ? `, which takes at most ${grams(2 * b.trays.ledge * (b.depth - 2 * b.wall) * z.sectionHeight)} g` : '', held = known && (open || boxParts.trayHeld({ ...b, trays: { ...b.trays, on: 'dividers' } }));
    $('restNote').textContent = on === 'floor' ? `The box is not divided, so the ${they} stand${s} on its floor. A ledge would hold ${them} up, to keep larger things below.` : on === 'dividers' ? held ? `The fixed dividers end where the ${they} begin${s} and hold ${them} up.` : ''
      : `The ledge runs along the left and the right wall, ${known ? `${ledge} mm wide and ` : ''}solid down to the floor${heavy}.${known ? ` It ${narrower}.` : ''}${held && !open ? ` The dividers of this box reach far enough to hold the ${they} without one.` : ''}`;
    // Where the lowest finger holds are, and what would bring them within reach. Each is tried.
    // Trays that hang from the top come nearer if there are fewer or they are lower. Others only
    // do in a lower box or on a ledge, and maybe not even then.
    const depthOf = b => { const low = boxParts.traysIn(b).at(-1); return b.height - low.at[2] - low.high; }, down = depthOf(b), across = Math.min(b.width, b.depth) - 2 * b.wall, helps = changes => { const next = { ...state.set, ...changes }; return depthOf(boxFrom(next)) <= REACH && !problem(next); };
    const far = fit && down > REACH && across < HAND, hung = on === 'ledge' || on === 'dividers' && b.dividerHeight === null, lower = Math.ceil((state.set.height - spare + below) * 100 - 1e-4) / 100;
    const nearer = !far ? [] : hung ? ['fewer or lower trays'] : [helps({ height: lower }) && 'a lower box', helps({ trayRest: 'ledge' }) && 'a ledge'].filter(Boolean); if (far && !nearer.length) nearer.push('fewer or lower trays on a ledge');
    $('reachNote').textContent = far ? `The finger holds of the ${many ? 'lowest ' : ''}tray are ${number(down)} mm down, which is further than most fingers reach, and the box is too narrow for a hand. You can tip the box to get it out. ${nearer.join(', ').replace(/^./, c => c.toUpperCase())} or ${HAND} mm of room both ways inside would bring it within reach.` : '';
    // How big the sections are, what takes part of some, and why walls are not at their thinnest.
    const each = [...new Set(sections.map(s => `${number(s.x1 - s.x0)} × ${number(s.y1 - s.y0)} mm`))], part = sections.filter(s => t.fills.some(([x0, y0, x1, y1]) => x0 < s.x1 - 1e-6 && x1 > s.x0 + 1e-6 && y0 < s.y1 - 1e-6 && y1 > s.y0 + 1e-6)).length;
    const { wall, divider } = b.trays, deep = trayThick(Math.max(...state.set.trays.map(t => t.trayDepth))), thickest = [divider > TRAY.divider && 'dividers', wall > TRAY.wall && wall === deep && 'walls'].filter(Boolean), of = many ? 'all trays' : 'the tray';
    const thick = `${thickest.length ? ` The ${thickest.join(' and ')} of ${of} are ${number(deep)} mm thick, because ${many ? 'of the deepest one' : 'it is this deep'}.` : ''}${wall > TRAY.wall && wall > deep ? ` The walls of ${of} are ${number(wall)} mm thick, because of the gap setting.` : ''}`;
    $('traySizes').textContent = !fits ? '' : `${sections.length === 1 ? `One open space, ${each[0]}` : each.length > 1 ? `${sections.length} sections of different sizes` : `${sections.length} sections, each ${each[0]}`}. The finger holds take part of ${sections.length === 1 ? 'it' : part === 1 ? 'one' : part === sections.length ? part === 2 ? 'both' : 'all of them' : `${part} of them`}.${thick}`;
    listTrays(all);
    trayPlan.show(t.inside, { widths: tray().trayColumnWidths, depths: tray().trayRowDepths, merged: tray().trayMergedSections }, true, t.blocks);
  }

  const sectionsIn = t => t.inside.sections.length > 1 ? `${t.inside.sections.length} sections` : 'one open space', trayText = (all, i) => { const deep = state.set.trays[i].trayDepth, [least, most] = limitsOf(state.set, SETTINGS.find(s => s.name === 'trayDepth')); return all[i] ? `${deep >= least && deep <= most ? `${number(deep)} mm deep, ` : ''}${sectionsIn(all[i])}` : ''; };
  // The list of trays, in the order they lie in the box. The buttons in it are only made
  // again if there are more or fewer, so that the keyboard keeps its place.
  function listTrays(all) {
    const list = $('trayList'), many = all.length > 1, may = (id, can) => $(id).setAttribute('aria-disabled', !can);
    if (list.children.length !== all.length) list.replaceChildren(...all.map((_, i) => Object.assign(document.createElement('button'), { innerHTML: `<b>Tray ${i + 1}</b><span></span>`, onclick: () => pickTray(i) })));
    all.forEach((_, i) => { const row = list.children[i]; row.lastChild.textContent = trayText(all, i); row.setAttribute('aria-pressed', i === state.level); });
    const which = many ? `Tray ${state.level + 1} of ${all.length}` : 'The tray'; if ($('whichTray').textContent !== which) $('whichTray').textContent = which;
    may('addTray', all.length < MOST_TRAYS); may('dropTray', many); may('raiseTray', state.level > 0); may('lowerTray', state.level < all.length - 1); for (const id of ['raiseTray', 'lowerTray']) $(id).hidden = !many;
    $('sameTrays').hidden = new Set(state.set.trays.map(t => JSON.stringify(t))).size < 2; if (!$('sameTrays').hidden) $('alikeNow').textContent = '';
  }
  function markTrays() {
    [...$('trayList').children].forEach((row, i) => { const bad = !!state.wrong?.tray && state.wrong.at === i; row.classList.toggle('bad', bad); row.setAttribute('aria-label', `${row.firstChild.textContent}, ${row.lastChild.textContent}${bad ? ', needs a change' : ''}`); });
  }
  function pickTray(i) { state.level = i; trayPlan.forget(); fillIn(); explain(); preview.openSection(state.tab); } // which leaves off those above it
  function changeTrays(trays, i) { state.set.trays = trays; state.changed = 'trayList'; pickTray(i); page.library.keep(); run(); }
  for (const [id, change] of Object.entries({
    addTray: all => [all.toSpliced(state.level + 1, 0, copy(all[state.level])), state.level + 1],
    dropTray: all => [all.toSpliced(state.level, 1), Math.min(state.level, all.length - 2)],
    raiseTray: all => [all.with(state.level - 1, all[state.level]).with(state.level, all[state.level - 1]), state.level - 1],
    lowerTray: all => [all.with(state.level + 1, all[state.level]).with(state.level, all[state.level + 1]), state.level + 1],
    sameTrays: all => [all.map(() => copy(all[state.level])), state.level],
  })) $(id).onclick = () => {
    if (!offered($(id))) return;
    changeTrays(...change(state.set.trays));
    if (id === 'sameTrays') { $('trayList').children[state.level].focus(); $('alikeNow').textContent = 'All trays are alike now.'; } else $('alikeNow').textContent = ''; // that button is gone then
  };

  return { markTrays, pickTray, trayNotes, sectionsIn, trayText };
}
