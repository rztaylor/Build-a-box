// The list of saved designs in the Load design section: a row for each, with its
// buttons, and the form that gives one a new name. Which rows there are, and what
// happens when a button is pressed, belong to library.js.
//
//   list     the element that the rows go in
//   open, remove   called with the row whose button was pressed
//   rename   called with a row and its new name, without spaces around it. Has the rows
//            shown again, or gives the name that is in the way if it is taken, or null if
//            the name could not be changed
function makeShelfList({ list, open, remove, rename }) {
  let rows = [], shown = '';
  const button = (text, name, onclick) => { const b = Object.assign(document.createElement('button'), { textContent: text, onclick }); b.setAttribute('aria-label', `${text} ${name}`); return b; };
  function show(row) {
    const li = document.createElement('li');
    li.append(Object.assign(document.createElement('b'), { textContent: row.name }), button('Open', row.name, () => open(row)));
    if (row.id) li.append(button('Rename', row.name, () => form(row, li)));
    if (row.id || row.other) li.append(button('Delete', row.name, () => remove(row)));
    return li;
  }
  function form(row, li) {
    const form = document.createElement('form'), field = Object.assign(document.createElement('input'), { type: 'text', maxLength: 60, value: row.name }), why = Object.assign(document.createElement('p'), { className: 'wrong', id: 'whyName', hidden: true });
    const back = () => { const as = show(row); form.parentNode.replaceWith(as); as.children[2].focus(); };
    field.setAttribute('aria-label', `New name for ${row.name}`); why.setAttribute('role', 'alert');
    form.append(field, Object.assign(document.createElement('button'), { textContent: 'Rename', className: 'main' }), Object.assign(document.createElement('button'), { type: 'button', textContent: 'Cancel', onclick: back }), why);
    form.onkeydown = e => { if (e.key === 'Escape') back(); };
    form.onsubmit = async e => {
      e.preventDefault();
      const name = field.value.trim(), other = name && await rename(row, name);
      if (other === null) return;
      if (!name || other) { why.textContent = name ? `There is already a design called “${other}”.` : 'Give it a name.'; why.hidden = false; field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', why.id); field.focus(); return; }
      list.children[rows.findIndex(r => r.id === row.id)]?.children[2].focus();
    };
    li.replaceChildren(form); field.select();
  }
  // Shows these rows: `name`, `id` if it can be renamed and deleted, and `other` if it can only
  // be deleted. Unless it is to
  // be done `always`, only if something has changed, so that the keyboard keeps its place.
  function draw(next, always) {
    const now = JSON.stringify(next.map(({ id, name, old, before, other }) => [id, name, !!old, !!before, other]));
    rows = next;
    if (now !== shown || always) list.replaceChildren(...rows.map(show));
    shown = now;
  }
  return { draw, naming: () => !!list.querySelector('form') };
}
