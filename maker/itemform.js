// The form on the start screen to begin from an item: the list of items, how many there
// are, what is assumed of them and the size of box that comes of it. The items, and the
// settings that each comes to, are in items.js.
//
//   at        the elements that are filled here: `list`, `count` for how many, `assumes`,
//             `result`, with nothing else beside it, and the `form` they are all in, whose
//             button starts the box
//   describe  gives the box that some settings come to, in words
//   begin     called with the item and how many of it, to start the box
function makeItemForm({ at, describe, begin }) {
  at.list.innerHTML = ITEMS.map(({ id, name }) => `<label><input type="radio" name="item" value="${id}">${name}</label>`).join('');
  at.count.innerHTML = '<label class="row"><span></span><input type="number" step="1"></label><button class="main">Make this box</button>';
  const [label, field] = ['span', 'input'].map(what => at.count.querySelector(what)), reason = Object.assign(document.createElement('p'), { className: 'wrong', id: 'whyItem' });
  reason.setAttribute('role', 'alert');
  let item = null;
  const count = () => Number(field.value), sound = () => Number.isInteger(count()) && count() >= item.least && count() <= item.most;
  // `asked` is true once the number is meant to be finished. Until then a wrong one is not
  // yet refused, as typing 12 passes through 1. The reason goes where the result was, which
  // keeps its room, so that nothing moves away from under the mouse.
  function show(asked) {
    const good = sound(), wrong = !good && (asked || reason.isConnected);
    if (good) at.result.textContent = describe(itemSettings(item, count()));
    at.result.style.visibility = good ? '' : 'hidden';
    if (!wrong) reason.remove(); else if (!reason.isConnected) at.result.after(reason); // once, so it is read out once
    if (wrong) { field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', reason.id); } else { field.removeAttribute('aria-invalid'); field.removeAttribute('aria-describedby'); }
    return good;
  }
  at.list.onchange = e => {
    item = ITEMS.find(({ id }) => id === e.target.value);
    const { many, least, most, first, assumes, holds } = item, range = `from ${least} to ${most}`;
    label.textContent = `How many ${many}, ${range}`; reason.textContent = `Choose a whole number ${range}.`;
    Object.assign(field, { min: least, max: most, value: first }); at.count.hidden = false; at.assumes.textContent = `${assumes} ${holds}`;
    reason.remove(); show();
  };
  field.oninput = () => show(false); field.onchange = () => show(true);
  at.form.onsubmit = e => { e.preventDefault(); if (item && show(true)) begin(item, count()); else if (item) field.focus(); };
}
