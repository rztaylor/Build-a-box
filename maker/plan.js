// The plan of an inside, seen from above: its sections drawn to scale, to pick one
// from, and below it the controls for the one picked, to set its size and to merge it
// with its neighbours or split it again. It works on a layout and hands back another.
// It does not know the settings, nor whether a layout can be made: checks.js does. What
// a change does to a layout is in sections.js, and where everything lies is worked out
// by layOut in box.js.
//
//   at       the element for the plan and the sizes of the section picked, and `more`
//            the one for what else can be done with it. Both are filled here. Between
//            them is room for the reason why the box cannot be made
//   layOut   the one from makeBoxParts
//   number   writes a size in mm
//   changed  called with the new lists, { widths, depths, merged }, as in sections.js
//
//   show     draws an inside, as layOut gives it, with the lists it was made from. `sized`
//            is false if sizes are not set here but with those of the box, to which a
//            button then leads
//   mark     shows which sizes are at fault, as `line` of a fault in checks.js, or none.
//            The reason is in the element with the id `why`
//   forget   lets go of the section picked, for another design
function makePlan({ at, more, layOut, number, changed }) {
  const SIDES = { front: 'In front', back: 'Behind', left: 'Left', right: 'Right' };
  const LEAST = 24, HIGHEST = 260; // the least width and height of something to press, and how high to draw the plan unless that needs more, in pixels
  at.innerHTML = `<div class="plan"><div role="group" aria-label="Plan of the inside, seen from above with the front at the bottom. Arrow keys move, Enter picks."></div></div>
    <p class="small">The inside from above, front at the bottom. Pick a section to change its size or merge it.</p>
    <div class="picked"><h3></h3><div class="sizes"></div><p class="small">Leave a size empty to share what is left.</p><button data-go="box">Change its size under Box dimensions</button></div>`;
  more.innerHTML = `<div class="merges" role="group" aria-label="Merge this section with the one"><span>Merge with</span>${Object.entries(SIDES).map(([side, text]) => `<button data-side="${side}">${text}</button>`).join('')}</div>
    <div class="bar"><button data-split></button><button data-equal>Make all equal</button></div><p class="unseen" role="status"></p>`;
  const [drawing, hint, panel, title, fields, rest, elsewhere] = ['[role=group]', '.small', '.picked', 'h3', '.sizes', '.sizes + p', '[data-go]'].map(what => at.querySelector(what)), [merges, split, equal, spoken] = ['.merges', '[data-split]', '[data-equal]', '[role=status]'].map(what => more.querySelector(what));
  let inside = null, lists = null, sizing = true, picked = null, here = '', fault = {}; // here: the id of the one that the keyboard is on

  // ---------- in words ----------
  const nameOf = ({ column, row, across, down }) => `${across > 1 ? `Columns ${column + 1} to ${column + across}` : `Column ${column + 1}`}, ${down > 1 ? `rows ${row + 1} to ${row + down}` : row ? rowName(row) : 'front row'}`;
  const sizeOf = s => [s.x1 - s.x0, s.y1 - s.y0], fits = s => sizeOf(s).every(v => v > 0);
  const sizeText = s => fits(s) ? `${sizeOf(s).map(number).join(' × ')} mm` : 'no room';
  const isSet = (lines, from, count) => lines.slice(from, from + count).every(line => !line.auto);

  // ---------- the drawing ----------
  // The same inside with every size as it is, but none less than a section needs or more
  // than a box can be. So sizes that do not fit the box, or are half typed, can still be
  // seen, picked and put right.
  function drawn() {
    const { space, columns, rows } = inside, sizes = lines => lines.map(({ size }) => size >= LEAST_LINE ? Math.min(size, MOST_SIZE) : LEAST_LINE), across = sizes(columns), along = sizes(rows);
    const room = (list, all) => Math.max(all || 0, list.reduce((sum, v) => sum + v, (list.length - 1) * space.divider));
    return layOut({ left: 0, front: 0, width: room(across, space.width), depth: room(along, space.depth), divider: space.divider }, { columns: across, rows: along, merged: lists.merged });
  }
  // What can be picked: each `what` with its id, where to draw it, its name, and what is
  // written on it, with a size that is set in bold. Drawing and picking work on this
  // list and nothing else, so it could as well be one of dividers.
  function things(plan) {
    const among = (of, from, count) => fault.of === of && fault.at >= from && fault.at < from + count, part = (v, set) => Object.assign(document.createElement(set ? 'b' : 'span'), { textContent: number(v) });
    return plan.sections.map(({ id, x0, y0, x1, y1 }, i) => {
      const s = inside.sections[i], bad = among('columns', s.column, s.across) || among('rows', s.row, s.down), [wide, deep] = sizeOf(s);
      const text = fits(s) ? [part(wide, isSet(inside.columns, s.column, s.across)), ' × ', part(deep, isSet(inside.rows, s.row, s.down))] : [];
      return { id, x0, y0, x1, y1, what: s, bad, name: `${nameOf(s)}, ${sizeText(s)}${bad ? ', needs a change' : ''}`, text };
    });
  }
  let shown = [];
  const button = id => drawing.querySelector(`[data-id="${id}"]`);
  function draw() {
    const plan = drawn(), { width, depth } = plan.space, list = things(plan), scale = Math.max(...list.map(t => LEAST / Math.min(t.x1 - t.x0, t.y1 - t.y0))); // the least, in pixels to a mm
    Object.assign(drawing.style, { aspectRatio: `${width} / ${depth}`, minWidth: `${Math.ceil(width * scale)}px`, maxWidth: `${Math.max(Math.ceil(width * scale), Math.round(HIGHEST * width / depth))}px` });
    if (list.map(t => t.id).join() !== shown.map(t => t.id).join()) { // only then, so that the keyboard keeps its place
      const held = drawing.contains(document.activeElement);
      drawing.replaceChildren(...list.map(t => { const b = document.createElement('button'); b.dataset.id = t.id; b.append(document.createElement('span')); return b; }));
      if (!list.some(t => t.id === here)) here = picked?.id || list[0].id;
      if (held) button(here).focus();
    }
    shown = list;
    const part = (v, all) => `${100 * v / all}%`;
    for (const t of list) {
      const b = button(t.id);
      Object.assign(b.style, { left: part(t.x0, width), bottom: part(t.y0, depth), width: part(t.x1 - t.x0, width), height: part(t.y1 - t.y0, depth) });
      b.firstChild.replaceChildren(...t.text); b.classList.toggle('bad', t.bad); b.setAttribute('aria-label', t.name); b.setAttribute('aria-pressed', t.id === picked?.id); b.tabIndex = t.id === here ? 0 : -1;
    }
  }
  // One too small to have its size written on it says what it is when it is pointed at.
  drawing.onpointerover = e => { const b = e.target.closest('[data-id]'); if (b) b.title = b.innerText.trim() ? '' : b.getAttribute('aria-label'); };
  // The nearest one that way, before all others one that lies straight ahead.
  function next(from, key) {
    const { x0, y0, x1, y1 } = from, [low, high] = /Left|Right/.test(key) ? ['y0', 'y1'] : ['x0', 'x1'], middle = t => (t[low] + t[high]) / 2;
    const far = t => ({ ArrowRight: t.x0 - x1, ArrowLeft: x0 - t.x1, ArrowUp: t.y0 - y1, ArrowDown: y0 - t.y1 })[key];
    const rank = t => [t[low] < from[high] && t[high] > from[low] ? 0 : 1, Math.round(far(t) * 100), Math.abs(middle(t) - middle(from))];
    return shown.filter(t => far(t) > -1e-3).sort((a, b) => { const [p, q] = [rank(a), rank(b)], i = p.findIndex((v, i) => v !== q[i]); return i < 0 ? 0 : p[i] - q[i]; })[0];
  }
  drawing.onkeydown = e => {
    const from = shown.find(t => t.id === here), row = shown.filter(t => t.y0 < from.y1 && t.y1 > from.y0).sort((a, b) => a.x0 - b.x0);
    const to = e.key.startsWith('Arrow') ? next(from, e.key) || from : { Home: row[0], End: row.at(-1) }[e.key];
    if (to) { e.preventDefault(); button(here).tabIndex = -1; here = to.id; button(here).tabIndex = 0; button(here).focus(); }
  };
  drawing.onclick = e => {
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (!id) return;
    picked = id === picked?.id ? null : shown.find(t => t.id === id).what; here = id; // pressed again, it lets go
    draw(); controls();
  };

  // ---------- the section picked ----------
  // Its columns and rows, each with the field for its size. The only one there is has no
  // size of its own.
  const linesOf = ({ column, row, across, down }) => [
    ...inside.columns.length > 1 ? Array.from({ length: across }, (_, i) => ({ of: 'columns', list: 'widths', i: column + i, line: inside.columns[column + i], label: `Width of column ${column + i + 1} (mm)` })) : [],
    ...inside.rows.length > 1 ? Array.from({ length: down }, (_, i) => ({ of: 'rows', list: 'depths', i: row + i, line: inside.rows[row + i], label: `Depth of ${rowName(row + i)} (mm)` })) : [],
  ];
  let filled = '';
  function controls() {
    hint.hidden = !!picked; panel.hidden = merges.hidden = !picked; fields.hidden = rest.hidden = !sizing; elsewhere.hidden = sizing; equal.hidden = !sizing || !(inside.sections.length < inside.columns.length * inside.rows.length || [...inside.columns, ...inside.rows].some(line => !line.auto));
    if (!picked) { filled = ''; split.hidden = true; return; }
    title.replaceChildren(nameOf(picked), Object.assign(document.createElement('span'), { className: 'small', textContent: sizeText(picked) }));
    const lines = linesOf(picked), key = lines.map(l => l.label).join();
    if (key !== filled) {
      filled = key;
      fields.innerHTML = lines.map(({ label }) => `<div><label>${label}<input type="number" min="${LEAST_LINE}" step="1" placeholder="Automatic"></label><button class="plain" title="Make automatic" aria-label="${label.replace(' (mm)', '')}: make it automatic">×</button></div>`).join('');
    }
    lines.forEach(({ of, list, i, line }, n) => {
      const row = fields.children[n], field = row.querySelector('input'), back = row.querySelector('button'), size = lists[list][i] ?? null;
      const put = v => change({ [list]: withSize(lists[list], i, v) });
      if (document.activeElement !== field) field.value = size ?? '';
      field.oninput = () => put(field.value === '' && !field.validity.badInput ? null : field.valueAsNumber);
      markField(field, fault.of === of && (fault.at ?? i) === i && !line.auto);
      back.hidden = line.auto; back.onclick = () => { field.focus(); field.value = ''; put(null); };
    });
    for (const b of merges.querySelectorAll('[data-side]')) b.setAttribute('aria-disabled', !grown(inside.sections, picked, b.dataset.side));
    const cells = picked.across * picked.down;
    split.hidden = cells === 1; split.textContent = `Split into ${cells}`;
  }
  // Hands the new lists over, which has the plan drawn again, and says what was done.
  function change(some, done) {
    changed({ ...lists, ...some });
    if (done) spoken.textContent = `${done}${picked ? ` ${nameOf(picked)}, ${sizeText(picked)}.` : ''}`;
  }
  merges.onclick = e => {
    const side = e.target.closest('[data-side]')?.dataset.side, cells = side && grown(inside.sections, picked, side);
    if (cells) change({ merged: withMerge(lists.merged, cells) }, 'Merged.');
  };
  split.onclick = () => { change({ merged: withoutMerge(lists.merged, picked) }, 'Split.'); button(picked.id).focus(); };
  equal.onclick = () => { change({ widths: [], depths: [], merged: [] }, 'All sections are equal.'); button(here).focus(); };

  return {
    show(now, from, sized) {
      inside = now; lists = from; sizing = sized;
      if (picked) { // the section that has its first cell now
        const { column, row } = picked; picked = inside.sections.find(s => column >= s.column && column < s.column + s.across && row >= s.row && row < s.row + s.down) || null;
        if (picked) here = picked.id;
      }
      draw(); controls();
    },
    mark(line = {}) { fault = line; draw(); controls(); },
    forget() { picked = null; here = ''; shown = []; spoken.textContent = ''; },
  };
}
