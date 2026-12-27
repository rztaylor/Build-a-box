// The fields for a box that is measured by section: how wide each column is and how deep
// each row. With one of each there are two plain fields, like those for the whole box. It
// hands back the sizes that are typed. Whether they will do is decided in checks.js.
//
//   at       the element for the fields, in the grid that also has the height
//   number   writes a size in mm
//   changed  called with the new lists, { widths, depths }, as in sections.js
//
//   show     fills the fields, given how many columns and rows there are and their lists
//   mark     shows which sizes are at fault, as `line` of a fault in checks.js, or none.
//            The reason is in the element with the id `why`
//   groupOf  the element with all the fields that `line` is about, to put the reason
//            after, or nothing if that is one plain field
function makeSectionSizes({ at, number, changed }) {
  const WAYS = [
    { of: 'columns', list: 'widths', size: 'Width', one: 'column', from: 'left', short: i => i + 1, name: columnName },
    { of: 'rows', list: 'depths', size: 'Depth', one: 'row', from: 'front', short: i => i ? i + 1 : 'Front', name: rowName },
  ];
  let built = '', lists = null;
  // A size is kept as null while its field is empty or half typed, which the rules refuse.
  function put({ list }, i, v) { changed({ ...lists, [list]: withSize(lists[list], i, Number.isFinite(v) ? v : null) }); }
  function build(counts) {
    at.innerHTML = WAYS.map(({ of, size, one, from, short, name }) => {
      const field = `<input type="number" min="${LEAST_LINE}" step="1" data-of="${of}"`;
      if (counts[of] === 1) return `<label>${size} (mm)${field}></label>`;
      return `<div class="lines" role="group" aria-labelledby="${of}Sizes"><p id="${of}Sizes">${size} of each ${one} (mm) <span class="small">from the ${from}</span></p>${Array.from({ length: counts[of] }, (_, i) => `<label>${short(i)}${field} aria-label="${size} of ${name(i)} (mm)"></label>`).join('')}</div>`;
    }).join('');
    for (const way of WAYS) fieldsOf(way).forEach((field, i) => { field.oninput = () => put(way, i, field.valueAsNumber); });
  }
  const fieldsOf = ({ of }) => at.querySelectorAll(`[data-of=${of}]`);
  return {
    groupOf: (line = {}) => at.querySelector(`[aria-labelledby=${line.of}Sizes]`),
    show(counts, now) {
      lists = now;
      const key = JSON.stringify(counts);
      if (key !== built) { build(counts); built = key; }
      for (const way of WAYS) fieldsOf(way).forEach((field, i) => { const v = now[way.list][i] ?? null; if (document.activeElement !== field) field.value = v === null ? '' : number(v); });
    },
    mark(line = {}) {
      for (const way of WAYS) fieldsOf(way).forEach((field, i) => markField(field, line.of === way.of && (line.at ?? i) === i));
    },
  };
}
// Marks a field as at fault or not, with the reason that explain() in page/faults.js puts on the
// page, for the fields here and in plan.js.
function markField(field, wrong) {
  if (wrong) { field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', 'why'); } else { field.removeAttribute('aria-invalid'); field.removeAttribute('aria-describedby'); }
}
