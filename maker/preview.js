// The preview and its list of parts: which view is chosen (everything together,
// taken apart, or one part alone), the list to choose it from, and drawing it.
// What the parts are, which view suits them, and which are too big for the printer,
// comes from parts.js. Turning the view to suit a section, and making and saving the
// parts, belong to page/view.js, page/making.js and page/results.js.
//
//   viewer    from makeViewer, or null if this browser has no 3D
//   list      the element for the list, and `toggle` the button that opens it on a
//             narrow page, where it is a pop-up over the settings
//   title     the heading of the list
//   front, angle   the buttons that turn the view
//   spoken    the line that tells a screen reader what is now shown
//   fit       the line that tells it which parts are too big for the printer
//   bed       the size of the printer's bed to begin with, as fitOnBed takes it
//   hidden    gives the parts to leave out of the finished box for now
//   standing  called when the box is shown again after a part that was lying down
//   picked    called with the part that has been chosen from the list, if it was one
//   download  saves the part it is given
function makePreview({ viewer, list, toggle, title, front, angle, spoken, fit, bed, hidden, standing, picked, download }) {
  const WHOLE = { together: 'Everything together', apart: 'Taken apart' }, LYING = [-0.4, 0.8];
  let parts = [], view = 'together', lying = false, ready = false; // lying: as it prints, not the way up it is used
  const partOf = key => parts.find(p => p.key === key), nameOf = v => WHOLE[v] || partOf(v).name;
  const draw = () => { if (parts.length) viewer?.show(partsToDraw(parts, view, view === 'together' ? hidden() : [])); };

  function mark() {
    for (const b of list.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', b.dataset.view === view);
    front.textContent = lying ? 'Above' : 'Front'; // the front of a flat part is only its edge
  }
  // Shows what is asked for, or the whole box if that is no longer there or, with
  // `where`, does not suit the section opened or the wall picked.
  function choose(to, where) {
    const before = view, lay = lying;
    view = viewFor(parts, to, where); lying = !(view in WHOLE) && !partOf(view).stands;
    const changed = view !== before;
    mark(); draw();
    if (changed) spoken.textContent = `Showing ${nameOf(view)}${view in WHOLE ? '' : ' on its own'}`;
    if (lying) { if (changed) viewer?.look(...LYING); } else if (lay) standing();
  }
  // Not `disabled`, which would lose the keyboard's place at every change.
  const settle = () => { for (const b of list.querySelectorAll('[data-get]')) b.setAttribute('aria-disabled', !ready || !isSound(partOf(b.dataset.get).mesh)); };
  // Says which parts are too big for the printer, and which must be turned to fit. It
  // is written in place, so that the mouse and the keyboard keep hold of what they are
  // on. The title and the button count those that are too big, as one may be out of
  // sight and the list may be closed.
  function measure() {
    const big = parts.filter(p => {
      const found = fitOnBed(p.size, bed), words = wordsForFit(found), line = list.querySelector(`[data-view="${p.key}"] .fits`);
      line.textContent = words; line.hidden = !words; line.classList.toggle('bad', !!found.over);
      return found.over;
    });
    for (const e of [title, toggle]) { e.textContent = big.length ? `Parts, ${big.length} too big` : 'Parts'; e.classList.toggle('bad', big.length > 0); }
    const text = big.length ? `Too big for the printer: ${big.map(p => p.name).join(', ')}` : parts.length && bed.some(v => v !== null) ? 'Every part fits the printer' : '';
    if (fit.textContent !== text) fit.textContent = text; // only a change is read out
  }
  function fill() {
    list.innerHTML = viewsOf(parts).map(v => `<li><button data-view="${v}"><b></b></button>${v in WHOLE ? '' : `<button data-get="${v}">Download</button>`}</li>`).join('');
    for (const b of list.querySelectorAll('[data-view]')) {
      const p = partOf(b.dataset.view), line = (text, more = '') => b.append(Object.assign(document.createElement('span'), { className: 'small' + more, textContent: text }));
      b.firstChild.textContent = nameOf(b.dataset.view);
      if (!p) continue;
      line(`${p.size.map(v => Math.round(v * 10) / 10).join(' × ')} mm`);
      line('', ' fits');
      line(`At most ${p.weight} g${p.at.length > 1 ? ' each' : ''}${p.note ? '. ' + p.note : ''}`);
      b.nextSibling.setAttribute('aria-label', `Download ${p.name}`);
    }
    settle(); measure();
  }
  list.onclick = e => {
    const v = e.target.closest('[data-view]')?.dataset.view, get = e.target.closest('[data-get]:not([aria-disabled=true])')?.dataset.get;
    if (v) { choose(v); if (partOf(v)) picked(partOf(v)); } else if (get) download(partOf(get));
  };
  front.onclick = () => viewer?.look(0, lying ? 1.5 : 0);
  angle.onclick = () => viewer?.look(...lying ? LYING : [-0.55, 0.45]);
  function open(on) { list.classList.toggle('open', on); toggle.setAttribute('aria-expanded', on); }
  toggle.onclick = () => open(toggle.getAttribute('aria-expanded') !== 'true');
  list.onkeydown = toggle.onkeydown = e => { if (e.key === 'Escape' && list.classList.contains('open')) { open(false); toggle.focus(); } };

  fill(); mark(); // the whole box can be chosen before there are any parts
  return {
    get lying() { return lying; },
    choose,
    // A section has been opened, or a wall picked to work on.
    openSection(section) { choose(view, { section }); },
    pickWall(wall) { choose(view, { wall }); },
    // Takes a new list of parts. The chosen one stays chosen while it still exists.
    use(next) {
      const at = list.contains(document.activeElement) && { ...document.activeElement.dataset }; // the keyboard's place
      parts = next; fill(); choose(view);
      if (at) (list.querySelector(at.get ? `[data-get="${at.get}"]` : `[data-view="${at.view}"]`) || list.querySelector('[aria-pressed=true]')).focus({ preventScroll: true });
    },
    // Takes a new size for the printer's bed.
    useBed(next) { bed = next; measure(); },
    // Tells a screen reader again which parts are too big, as things are a moment later.
    sayAgain() { fit.textContent = ''; setTimeout(measure, 100); },
    // Whether the parts are as the settings say, and so may be saved.
    ready(on) { ready = on; settle(); },
    // Opens or closes the list where it is a pop-up.
    open(on) { open(on); if (on) list.querySelector('[aria-pressed=true]').focus(); },
  };
}
