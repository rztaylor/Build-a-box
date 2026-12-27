// Keeps designs and opens them: connects library.js with the page, puts a design on it, and says what
// there is to know about the one just opened.
function pageKeeping({
  $, state, designs, pictures, faces, pictured, newKey, save, starting, openTab, run, sayAgain,
  copy, FACES, blank, balloon, plated, lend, preview, plan, trayPlan, edit, summaries,
}) {
  // Things to know about the design just opened, above the settings of every section.
  let told = [];
  function tell(lines) {
    told = lines; $('toldOk').hidden = !lines.length;
    $('told').replaceChildren(...lines.map(text => Object.assign(document.createElement('p'), { textContent: text })));
  }
  const note = (text, on = true) => { if (told.includes(text) !== on) tell(on ? [...told, text] : told.filter(line => line !== text)); };
  $('toldOk').onclick = () => { tell([]); $('tab-' + state.tab).focus(); };
  const library = makeLibrary({
    at: { list: $('designs'), none: $('noDesigns'), loadNote: $('loadNote'), savedNote: $('savedNote'), where: document.querySelectorAll('.unkept'), name: $('designName'), save: $('saveDesign'), toFile: $('exportDesign'), fromFile: $('openDesign'), question: $('question') },
    designs, shelf: makeShelf('box-maker-designs', designs.picturesOf), pictures, LAST: 'pen-holder-maker', BEFORE: 'box-maker-before', WINDOW: 'box-maker-window-',
    now: () => {
      const design = designs.describe($('designName').value, state.set, faces), away = pictured().filter(s => designs.isAway(faces[s]));
      const canvases = Object.fromEntries(pictured().filter(s => !away.includes(s)).map(s => [faces[s].id, faces[s].picture]));
      return { design, canvases, own: Object.keys(canvases).some(key => !designs.isSample(key)), away };
    },
    inks: () => state.set.inks, place, tell, note, newKey, download: save,
    placed: () => { const away = $('editor').hidden; starting(false); openTab('box', true); run(); if (away) sayAgain(); }, // or a note about it would not be read out
    listed: n => { $('sum-load').textContent = n === null ? 'Not available now' : n ? `${n} saved` : 'None saved yet'; },
  });
  // Puts a design on the page, in place of the one there. Filaments stay. A face whose
  // picture is not among the canvases shows the sample. If it is the sample's, everything
  // about it is as it was. If it could not be read, the sample only stands in for it.
  function place(design, canvases) {
    state.set = { ...copy(design.set), inks: state.set.inks }; $('designName').value = design.name;
    for (const s of FACES) {
      const { picture: id = null, matches = {}, ...kept } = design.faces[s] || {}, f = Object.assign(faces[s], blank()), canvas = canvases[id] || (id && designs.isSample(id) ? balloon().picture : null);
      if (canvas) Object.assign(f, kept, { id, picture: canvas, overrides: matches });
      else if (design.faces[s]) { Object.assign(f, id ? designs.textOf(kept) : kept, balloon()); if (id) designs.standIn(f, design.faces[s]); }
    }
    state.wall = plated()[0] || 'front'; state.side = pictured()[0] || state.wall; state.level = 0;
    lend(state.side); // which is shown even if it has no faceplate
    state.made = null; state.PARTS = []; preview.use(state.PARTS); preview.choose('together');
    plan.forget(); trayPlan.forget(); state.shared = null; edit(state.side);
  }
  $('designName').oninput = () => { library.keep(); summaries(); };
  addEventListener('focus', () => library.refresh()); // another window may have changed them

  return { library, note };
}
