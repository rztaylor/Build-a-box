// The controls of the settings: makes each one from its description in settings.js, and fills them all
// in from the design. What happens when one is used is in changes.js.
function pageControls({ designs, state, FACES, faces, pictured, $, face, FONTS, inkOf, FIELDS, home }, page) {
  // Each one is a label holding its control, whose id is the setting's name. The size
  // of the printer's bed has controls like any other, but bed.js looks after them.
  for (const s of [...SETTINGS, ...BED]) {
    const row = document.createElement('label'), tag = { choice: 'select', text: 'textarea' }[s.type] || 'input', control = document.createElement(tag), place = document.querySelector(`[data-slot=${s.slot}]`);
    row.append(s.label, control); control.id = s.name;
    if (tag === 'input') control.type = { switch: 'checkbox', colour: 'color' }[s.type] || s.type;
    if (tag === 'textarea') { control.rows = 2; control.placeholder = s.hint; control.maxLength = designs.MOST_TEXT; if (s.each) control.dir = 'auto'; }
    if (s.type === 'switch') control.setAttribute('role', 'switch');
    for (const k of ['min', 'max', 'step']) if (k in s) control[k] = s[k];
    for (const [value, text] of s.options || []) control.add(new Option(text, value));
    if (s.type !== 'text' && !place.classList.contains('size')) row.className = 'row';
    if (s.when) row.dataset.when = s.when;
    place.append(row);
  }
  // As many colours as there are filaments ticked can be chosen for a picture.
  function counts() {
    const most = state.set.inks.filter(f => f.on).length;
    for (const s of FACES) {
      const fewer = designs.fewColours(s, faces[s].colours, most), change = () => { faces[s].colours = most; };
      if (fewer && pictured().includes(s)) page.loosen(change, fewer); else if (fewer) change();
    }
    $('colours').innerHTML = '<option value="0">Fewest that work</option>' + Array.from({ length: Math.min(8, most) }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
    $('colours').value = face().colours;
  }
  function fillIn() {
    counts(); page.steady();
    $('boxInk').innerHTML = state.set.inks.map(f => `<option value="${f.id}"></option>`).join('');
    [...$('boxInk').options].forEach((o, i) => { o.textContent = state.set.inks[i].name; });
    $('lidInk').innerHTML = '<option value="">As the box</option>' + $('boxInk').innerHTML;
    [...$('lidInk').options].slice(1).forEach((o, i) => { o.textContent = state.set.inks[i].name; });
    $('lidFont').innerHTML = $('plateFont').innerHTML = ['sans-serif', ...FONTS].map((f, i) => `<option value="${f}">${i ? f : 'Standard'}</option>`).join('');
    if (state.set.lidFont !== 'sans-serif' && !FONTS.includes(state.set.lidFont)) state.set.lidFont = 'sans-serif';
    if (!inkOf(state.set.boxInk)) state.set.boxInk = state.set.inks[0].id;
    if (!inkOf(state.set.lidInk)) state.set.lidInk = '';
    for (const id of FIELDS) $(id).type === 'checkbox' ? $(id).checked = home(id)[id] : $(id).value = home(id)[id];
    page.named();
    page.notes(); page.inks(); page.drawBox(); page.drawGallery(); page.offers();
  }

  return { fillIn, counts };
}
