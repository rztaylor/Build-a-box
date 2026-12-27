// The filaments, and the colours and print order of the chosen face: which filament each colour gets,
// in which order they are printed, and the list to choose them from.
function pageColours({
  face, sourceOf, $, state, number, inkOf, isText, steady, FACES, faces, pictured, designs, fillIn,
  later, run, copy, DEFAULTS,
}, page) {
  // What was last made of the chosen faceplate, unless that was of its text and it now has a
  // picture, or the other way round, or of another picture. Its colours are then not those of
  // what is there now, and nothing may be chosen for them.
  const current = () => face().of === sourceOf(face()) ? face().result : null;
  function showFace() { // the colours and print order of the chosen faceplate
    const { overrides, order } = face(), result = current();
    $('made').hidden = $('matched').hidden = !result; $('unmade').hidden = !!result;
    if (!result) { $('matches').replaceChildren(); $('levels').replaceChildren(); return; }
    const choices = id => state.set.inks.filter(k => k.on).map(k => `<option value="${k.id}"${k.id === id ? ' selected' : ''}></option>`).join('');
    $('matches').innerHTML = result.colours.map((c, i) => `<li class="pick"><span class="sw" style="background:${c.hex}"></span><span class="small">${Math.max(1, Math.round(c.share * 100))}%</span>
      <select id="match${i}" data-match="${c.hex}" aria-label="Filament for this colour">${choices(c.filament)}</select></li>`).join('');
    $('levels').innerHTML = result.levels.map((l, i) => `<li class="level"><span class="sw" style="background:${l.hex}"></span><span><b></b><br><span class="small">${i ? `Change at ${number(l.from)} mm, after layer ${Math.round(l.from / state.set.layer)}` : 'Start with this'}</span></span>
      <button class="plain" id="up${i}" data-move="${i},-1" aria-label="Print earlier"${i ? '' : ' disabled'}>↑</button><button class="plain" id="down${i}" data-move="${i},1" aria-label="Print later"${i < result.levels.length - 1 ? '' : ' disabled'}>↓</button></li>`).join('');
    document.querySelectorAll('#matches option').forEach(o => { o.textContent = inkOf(o.value).name; });
    document.querySelectorAll('#levels b').forEach((b, i) => { b.textContent = result.levels[i].name; });
    $('rematch').hidden = !Object.keys(overrides).length; $('reorder').hidden = !order.length || isText(face()); // that of text is its style
  }
  $('copy').onclick = async () => {
    const result = current();
    if (!result) return;
    const text = result.levels.map((l, i) => i ? `Change to ${l.name} at ${number(l.from)} mm (after layer ${Math.round(l.from / state.set.layer)})` : `Start with ${l.name}, ${number(state.set.layer)} mm layers`).join('\n');
    try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Copying was blocked'; }
    setTimeout(() => { $('copy').textContent = 'Copy filament changes'; }, 1800);
  };
  function inks() {
    $('inks').innerHTML = state.set.inks.map((f, i) => `<li class="ink"><input type="checkbox" id="on${i}" data-ink="${i}" data-key="on" aria-label="Available"${f.on ? ' checked' : ''}><input type="color" id="hex${i}" data-ink="${i}" data-key="hex" aria-label="Colour" value="${f.hex}"><input type="text" id="ink${i}" data-ink="${i}" data-key="name" aria-label="Name"><button class="plain" data-drop="${i}" aria-label="Remove this filament">×</button></li>`).join('');
    state.set.inks.forEach((f, i) => { $('ink' + i).value = f.name; });
    $('add').disabled = state.set.inks.length >= 16;
  }
  // The list of filaments without some it had. Colours matched with those are seen to by finish.
  function relist(inks) {
    const known = state.set.inks; state.set.inks = inks; steady(known);
    page.library.forced(() => {
      for (const s of FACES) {
        const f = faces[s], order = f.order.filter(inkOf), gone = f.order.length && !inkOf(f.order[0]);
        if (pictured().includes(s) && order.length < f.order.length) page.note(gone ? designs.orderGone(s) : `The print order of the ${s} picture is without the filament that is no longer in your list.`);
        f.order = gone ? [] : order;
      }
      for (const [ink, what] of [['boxInk', 'box'], ['lidInk', 'lid']]) if (state.set[ink] && !inkOf(state.set[ink])) page.note(`The filament of the ${what} is no longer in your list, so its colour is ${what === 'box' ? `“${state.set.inks[0].name}”` : 'that of the box'}.`);
      fillIn();
    });
  }
  $('add').onclick = () => { state.set.inks.push({ id: 'f' + Date.now(), name: 'New filament', hex: '#c8372d', on: true }); fillIn(); page.library.keep(); later(); };
  $('rematch').onclick = () => { Object.assign(face(), { overrides: {}, shifts: [] }); page.library.keep(); run(); };
  $('reorder').onclick = () => { face().order = []; page.library.keep(); run(); };
  $('reset').onclick = () => { relist(copy(DEFAULTS.inks)); page.library.keep(); later(); };

  return { showFace, inks, current, relist };
}
