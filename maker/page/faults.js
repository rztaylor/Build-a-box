// Shows what is wrong with the design beside the control that can put it right, and in the list of
// sections. What is wrong is decided in checks.js.
function pageFaults({
  state, checks, lettering, plated, faces, wording, plan, trayPlan, sectionSizes, $, plateNear,
  PER_FACE, say,
}, page) {
  const FOR_PLATES = SETTINGS.filter(s => s.when === 'faceplate').map(s => s.name); // out of sight while the lid is edited

  // The first thing wrong with the box: the reason, and the controls that could put it right.
  const problem = (of = state.set) => checks.faults(of, lettering(), Object.fromEntries(plated().map(s => [s, { ...faces[s], letters: wording(s) }])))[0] || null;
  // Puts the reason beside the control concerned, in the open section if it is
  // there, marks that section in the list, and fades the preview, which is old.
  function explain() {
    document.querySelectorAll('.tabs .warn').forEach(e => e.classList.remove('warn'));
    document.querySelectorAll('[aria-describedby=why]').forEach(e => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
    document.body.classList.toggle('stale', !!state.wrong); plan.mark(state.wrong?.tray ? {} : state.wrong?.line); if (state.set.tray) { trayPlan.mark(state.wrong?.tray && state.wrong.at === state.level ? state.wrong.line : {}); page.markTrays(); } sectionSizes.mark();
    if (!state.wrong) { $('why')?.remove(); return; }
    const panelOf = id => $(id).closest('.panel'), away = id => $(id).closest('[hidden]:not(.panel)'); // away: not for the wall being worked on
    // If it is about another faceplate or tray than the one being worked on, that has to be picked first.
    // So does any faceplate, if it is about them all and the lid is being worked on.
    const about = state.wrong.face || state.side === 'lid' && state.wrong.ids.some(id => FOR_PLATES.includes(id)) && plateNear(), elsewhere = about && about !== state.side, above = state.wrong.tray && state.wrong.at !== undefined && state.wrong.at !== state.level;
    const ids = elsewhere ? state.wrong.ids.map(id => id in PER_FACE || FOR_PLATES.includes(id) ? 'whichPlate' : id) : above ? state.wrong.ids.map(id => id in TRAY_START || id === 'trayPlan' ? 'trayList' : id) : state.wrong.ids;
    const id = [state.changed, ...ids].find(id => ids.includes(id) && !away(id)) || ids[0], name = panelOf(id).id.slice(6), t = $('tab-' + name);
    const place = id === 'sectionSizes' && sectionSizes.groupOf(state.wrong.line) || $(id).closest('.size') || $(id).closest('label') || $(id).closest('details') || $(id), folded = $(id).closest('details');
    if (folded) folded.open = true;
    if ($('why')?.textContent !== state.wrong.text || place.nextElementSibling !== $('why')) { // once, so it is read out once
      $('why')?.remove();
      const p = Object.assign(document.createElement('p'), { className: 'wrong', id: 'why', textContent: state.wrong.text });
      p.setAttribute('role', 'alert'); place.after(p);
    }
    if ([id, state.wrong.ids[0]].includes('sectionSizes')) sectionSizes.mark(state.wrong.line); // even if the reason is beside the number of columns
    if (!['plan', 'trayPlan', 'trayList', 'sectionSizes'].includes(id)) { $(id).setAttribute('aria-invalid', 'true'); $(id).setAttribute('aria-describedby', 'why'); } // those mark their own fields
    t.classList.add('warn'); $('sum-' + name).textContent = 'Needs a change';
    $('sum-print').textContent = 'Waiting for a change';
    say(name === state.tab ? 'This can’t be made yet. The reason is beside the setting.' : state.wrong.text + ' ', true);
    if (name !== state.tab) $('status').append(Object.assign(document.createElement('button'), { textContent: `Go to ${t.querySelector('b').textContent}`, onclick: () => { if (elsewhere) page.choose(about); if (above) page.pickTray(state.wrong.at); page.openTab(name, true); } }));
    $('facts').textContent = '';
  }

  return { explain, problem };
}
