// What happens when a setting is changed or a button in the settings is pressed.
function pageChanges({
  state, boxParts, fillIn, FIELDS, home, face, lend, settle, notes, offers, drawBox, startInks,
  steady, showFace, drawGallery, lookUnder, preview, turnTo, listParts, current, counts, later,
  choose, turnToFace, explain, offered, restyle, pictured, isText, run, relist, $,
}, page) {
  document.querySelector('.side').addEventListener('input', e => {
    const t = e.target;
    if (BED.some(s => s.name === t.id)) return; // it changes no part
    if (t.id) state.changed = t.id;
    if (t.id === 'sizeBy') { // the same box, measured another way
      const { columnWidths, rowDepths } = state.set; if (RULES.asWhole(state.set)) state.shared = { columnWidths, rowDepths };
      Object.assign(state.set, remeasured(state.set, t.value, boxParts.insideOf, state.shared)); fillIn();
    } else if (FIELDS.includes(t.id)) {
      if (t.id in TRAY_START) state.set.trays = state.set.trays.map((of, i) => i === state.level ? { ...of } : of); // which may be shared with a design that is kept
      home(t.id)[t.id] = t.type === 'checkbox' ? t.checked : t.type === 'number' || t.type === 'range' ? t.valueAsNumber : t.value;
      if (t.id === 'colours') face().colours = Number(t.value);
      if (['columns', 'rows', 'dividers'].includes(t.id)) Object.assign(state.set, relined(state.set, t.id));
      if (t.id === 'lid' || t.id === 'lidDecor') { // which may give the lid a picture, or take it off
        const on = RULES.lidPicture(state.set);
        if (on) lend('lid');
        if (on || state.side === 'lid') settle(on ? 'lid' : state.wall);
      }
      notes(); offers(); drawBox();
      if (t.id === 'plateFrom') { if (!face().plateText) startInks(face()); steady(); showFace(); }
      if (t.id === 'patternSwap' || t.id === 'boxInk' || t.id.startsWith('plate')) drawGallery();
      if (t.id === 'recesses') { if (t.checked) lookUnder(); else if (!preview.lying) turnTo('box'); }
      if (t.id === 'boxInk' || t.id === 'lidInk') { page.library.keep(); listParts(); return; }
    } else if (t.dataset.match && current()) {
      const { overrides } = face(), hex = t.dataset.match, { chosen } = current().colours.find(c => c.hex === hex) || {};
      if (chosen !== hex) delete overrides[chosen]; // for the same colour, when it was another shade
      overrides[hex] = t.value; face().shifts = face().shifts.filter(shade => shade !== chosen && shade !== hex);
    } else if (t.dataset.ink) {
      state.set.inks[t.dataset.ink][t.dataset.key] = t.type === 'checkbox' ? t.checked : t.value;
      if (t.dataset.key === 'on') counts();
      steady();
    } else return;
    page.library.keep(); later();
  });
  document.addEventListener('click', e => {
    const m = e.target.closest('[data-move]'), d = e.target.closest('[data-drop]');
    const w = e.target.closest('[data-wall]'), style = e.target.closest('[data-style]'), p = e.target.closest('[data-plate]'), go = e.target.closest('[data-go]');
    if (w) { state.wall = w.dataset.wall; if (state.set.walls[state.wall] === 'plate') choose(state.wall); else { notes(); drawGallery(); offers(); turnToFace(state.wall); } explain(); }
    if (style && offered(style)) restyle(style.dataset.style, [state.wall]);
    if (p) { choose(p.dataset.plate); explain(); }
    if (go) { const s = go.dataset.face || state.wall; if (go.dataset.go === 'picture' && pictured().includes(s)) choose(s); page.openTab(go.dataset.go, true); }
    const result = m && current();
    if (result) {
      const [i, by] = m.dataset.move.split(',').map(Number), ids = result.levels.map(l => l.filament);
      if (isText(face())) { face().plateTextStyle = face().plateTextStyle === 'raised' ? 'inset' : 'raised'; fillIn(); } else { [ids[i], ids[i + by]] = [ids[i + by], ids[i]]; face().order = ids; }
      page.library.keep(); run();
    }
    if (d && state.set.inks.length > 1) { relist(state.set.inks.filter((_, i) => i !== Number(d.dataset.drop))); page.library.keep(); later(); }
  });
  $('lid').onclick = e => { if (!offered(e.target)) e.preventDefault(); }; // which leaves the switch off
}
