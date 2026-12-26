// The preview and its list of parts: which view is chosen (everything together,
// taken apart, or one part alone), the list to choose it from, and drawing it.
// What the parts are, and which view suits them, comes from parts.js. Turning the
// view to suit a section, and making and saving the parts, belong to app.js.
//
//   viewer    from makeViewer, or null if this browser has no 3D
//   list      the element for the list, and `toggle` the button that opens it on a
//             narrow page, where it is a pop-up over the settings
//   front, angle   the buttons that turn the view
//   spoken    the line that tells a screen reader what is now shown
//   hidden    gives the parts to leave out of the finished box for now
//   standing  called when the box is shown again after a part that was lying down
//   picked    called with the part that has been chosen from the list, if it was one
//   download  saves the part it is given
function makePreview({ viewer, list, toggle, front, angle, spoken, hidden, standing, picked, download }) {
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
  const settle = () => { for (const b of list.querySelectorAll('[data-get]')) b.setAttribute('aria-disabled', !ready || !!partOf(b.dataset.get).mesh.open); };
  function fill() {
    list.innerHTML = viewsOf(parts).map(v => `<li><button data-view="${v}"><b></b></button>${v in WHOLE ? '' : `<button data-get="${v}">Download</button>`}</li>`).join('');
    for (const b of list.querySelectorAll('[data-view]')) {
      const p = partOf(b.dataset.view), line = text => b.append(Object.assign(document.createElement('span'), { className: 'small', textContent: text }));
      b.firstChild.textContent = nameOf(b.dataset.view);
      if (!p) continue;
      line(`${p.size.map(v => Math.round(v * 10) / 10).join(' × ')} mm`);
      line(`At most ${p.weight} g${p.at.length > 1 ? ' each' : ''}${p.note ? '. ' + p.note : ''}`);
      b.nextSibling.setAttribute('aria-label', `Download ${p.name}`);
    }
    settle();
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
    // Whether the parts are as the settings say, and so may be saved.
    ready(on) { ready = on; settle(); },
    // Opens or closes the list where it is a pop-up.
    open(on) { open(on); if (on) list.querySelector('[aria-pressed=true]').focus(); },
  };
}
