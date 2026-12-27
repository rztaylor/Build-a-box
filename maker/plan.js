// The plan of the inside of a box or its tray, seen from above: its sections, walls and
// dividers drawn to scale, to pick one from, and below it the controls for the one picked.
// A section has a size and can be merged with its neighbours or split again. What else a
// section, or a wall or divider, can have is in `haves`. It works on a layout and hands
// back another. It does not know the settings, nor whether a layout can be made: checks.js
// does. What a change does to a layout, and what everything is called, is in sections.js,
// and where it all lies is worked out by layOut in geometry/inside.js.
//
//   at       the element for the plan and the controls that a fault can be about, and
//            `more` the one for merging. Both are filled here. Between them is room for
//            the reason why the box cannot be made
//   name     what it is a plan of, 'inside' or 'tray', in the words on the page
//   layOut   the one from makeBoxParts
//   number   writes a size in mm
//   haves    what can be switched on for the one picked, besides its size. Each has the
//            `list` that holds the ids of those with it, `of`, which is 'edges' for walls
//            and dividers or 'sections', a `label`, and `offer`, what can be done to one
//            that is picked. `now` gives what else is known: `barred`, why some cannot have
//            it, by their ids, `about`, what there is to say about those that have it, and
//            `wide`, in mm, how much of an edge to leave open in the drawing, or how wide a
//            round hole to draw in a section. If `inner` is true,
//            only dividers can have it, not walls. `words`, if given, are for one that has
//            it and one that cannot, and `look` is a class for those with it in the drawing.
//            Without any for edges, only sections can be picked
//   changed  called with the new lists, { widths, depths, merged }, as in sections.js,
//            and those of `haves`
//
//   show     draws an inside, as layOut gives it, with the lists it was made from. `sized`
//            is false if sizes are not set here but with those of the box, to which a
//            button then leads. `taken` are areas, [x0, y0, x1, y1], that a finger hold
//            takes, which are drawn over the sections
//   mark     shows which sizes, edges or sections are at fault, as `line` of a fault in
//            checks.js, or none. The reason is in the element with the id `why`
//   forget   lets go of what is picked, for another design
function makePlan({ at, more, name = 'inside', layOut, number, haves, changed }) {
  const SIDES = { front: 'In front', back: 'Behind', left: 'Left', right: 'Right' };
  const LEAST = 24, HIGHEST = 260; // the least width and height of something to press, and how high to draw the plan unless that needs more, in pixels
  at.innerHTML = `<div class="plan"><div role="group" aria-label="Plan of the ${name}, seen from above with the front at the bottom. Arrow keys move, Enter picks."></div></div>
    <p class="small"></p>
    <div class="picked"><h3></h3><div class="sizes"></div><p class="small">Leave a size empty to share what is left.</p><button data-go="box">Change its size under Box dimensions</button>${haves.map(({ label, list }) => `<div data-have="${list}"><label class="row">${label}<input type="checkbox" role="switch"></label><p class="small" id="no-${list}"></p></div>`).join('')}</div>`;
  more.innerHTML = `<div class="merges" role="group" aria-label="Merge this section with the one"><span>Merge with</span>${Object.entries(SIDES).map(([side, text]) => `<button data-side="${side}">${text}</button>`).join('')}</div>
    <div class="bar"><button data-split></button><button data-equal>Make all equal</button></div><p class="unseen" role="status"></p>`;
  const [drawing, hint, panel, title, fields, rest, elsewhere] = ['[role=group]', '.small', '.picked', 'h3', '.sizes', '.sizes + p', '[data-go]'].map(what => at.querySelector(what)), [merges, split, equal, spoken] = ['.merges', '[data-split]', '[data-equal]', '[role=status]'].map(what => more.querySelector(what));
  let inside = null, lists = null, sizing = true, taken = [], picked = null, here = '', fault = {}; // here: the id of the one that the keyboard is on

  // ---------- in words ----------
  const nameOf = s => sectionName(inside, s), either = list => [list.slice(0, -1).join(', '), list.at(-1)].filter(Boolean).join(' or ');
  const edgeTitle = e => { const name = edgeName(inside, e); return name[0].toUpperCase() + name.slice(1); }, lengthOf = e => e[e.along + 1] - e[e.along + 0], has = ({ list }, id) => lists[list].includes(id);
  const suits = (h, of, id) => h.of === of && !(h.inner && inside.edges.some(e => e.id === id && e.between.includes(null))), atFault = (h, id) => fault.of === h.of && fault.at.includes(id) && (fault.list ?? h.list) === h.list;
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
  // What there is: each `what` with its id, where to draw it, its name, and what is
  // written on it, with a size that is set in bold. Drawing and picking work on this
  // list and nothing else. `open` is how much of its length or width is open, from 0 to 1.
  // An edge also says which way it runs, `along`, and which `wall` it is, if one.
  function things(plan) {
    const now = haves.map(h => ({ ...h, ...h.now() }));
    // What one has, in words after its `title`, and how wide the widest of it is.
    const having = (of, id, title, fits) => {
      const own = now.filter(h => suits(h, of, id)), bad = !fits || fault.of === of && fault.at.includes(id), those = own.filter(h => has(h, id) && (bad || !h.barred[id])), words = h => h.words || [`with a ${h.label.toLowerCase()}`, `cannot have a ${h.label.toLowerCase()}`];
      return { bad, looks: those.map(h => h.look), wide: Math.max(0, ...those.map(h => h.wide || 0)), name: [title, ...those.map(h => words(h)[0]), ...own.filter(h => h.barred[id] && !those.includes(h)).map(h => words(h)[1]), ...bad ? ['needs a change'] : []].join(', ') };
    };
    return [...sections(plan, having), ...(haves.some(h => h.of === 'edges') ? plan.edges : []).map((drawn, i) => {
      const e = inside.edges[i], { id, along, x0, y0, x1, y1 } = drawn, { wide, ...said } = having('edges', id, edgeTitle(e), true);
      return { id, along, x0, y0, x1, y1, what: e, ...said, wall: /^[a-z]{2,}/.exec(id)?.[0], open: Math.min(1, wide / lengthOf(drawn)), text: [] };
    })];
  }
  function sections(plan, having) {
    const among = (of, from, count) => fault.of === of && fault.at >= from && fault.at < from + count, part = (v, set) => Object.assign(document.createElement(set ? 'b' : 'span'), { textContent: number(v) });
    return plan.sections.map(({ id, x0, y0, x1, y1 }, i) => {
      const s = inside.sections[i], sized = !among('columns', s.column, s.across) && !among('rows', s.row, s.down), [wide, deep] = sizeOf(s), { wide: hole, ...said } = having('sections', id, `${nameOf(s)}, ${sizeText(s)}${taken.some(([a, c, d, e]) => a < s.x1 && c < s.y1 && d > s.x0 && e > s.y0) ? ', beside a finger hold' : ''}`, sized);
      const text = fits(s) ? [part(wide, isSet(inside.columns, s.column, s.across)), ' × ', part(deep, isSet(inside.rows, s.row, s.down))] : [];
      return { id, x0, y0, x1, y1, what: s, ...said, open: Math.min(hole, x1 - x0, y1 - y0) / (x1 - x0), text };
    });
  }
  let shown = [], drawnIds = '';
  const button = id => drawing.querySelector(`[data-id="${id}"]`);
  // An edge is easy to press however thin it is: it takes some of the room of the sections
  // on both sides of it, and a wall lies outside them. So sections need that much more.
  function draw() {
    const plan = drawn(), { width, depth, divider } = plan.space, least = (size, lines) => Math.max(LEAST / size, lines.length > 1 ? 2 * LEAST / (size + divider) : 0);
    const scale = Math.max(...plan.sections.map(s => Math.max(least(s.x1 - s.x0, plan.columns), least(s.y1 - s.y0, plan.rows)))); // the least, in pixels to a mm
    Object.assign(drawing.style, { aspectRatio: `${width} / ${depth}`, minWidth: `${Math.ceil(width * scale)}px`, maxWidth: `${Math.max(Math.ceil(width * scale), Math.round(HIGHEST * width / depth))}px` });
    shown = things(plan);
    const ids = shown.map(t => t.id).join();
    if (ids !== drawnIds) { // only then, so that the keyboard keeps its place
      const held = drawing.contains(document.activeElement);
      drawing.replaceChildren(...shown.map(t => { const b = document.createElement('button'), opening = document.createElement('i'); b.dataset.id = t.id; b.append(document.createElement('span')); if (t.along) { b.className = `edge ${t.along} ${t.wall || ''}`; b.firstChild.append(opening); } else b.append(opening); return b; }));
      if (!shown.some(t => t.id === here)) here = (shown.find(t => t.id === picked?.id) || shown[0]).id;
      if (held) button(here).focus();
      drawnIds = ids;
    }
    const part = (v, all) => `${100 * v / all}%`;
    for (const i of drawing.querySelectorAll('.hold')) i.remove();
    for (const [x0, y0, x1, y1] of taken) { // as far as they are inside its walls
      const { left, front, width: w, depth: d } = inside.space, [a, c, e, f] = [[x0 - left, w], [y0 - front, d], [x1 - left, w], [y1 - front, d]].map(([v, all]) => Math.min(1, Math.max(0, v / all)));
      const hold = Object.assign(document.createElement('i'), { className: 'hold' }); Object.assign(hold.style, { left: part(a, 1), bottom: part(c, 1), width: part(e - a, 1), height: part(f - c, 1) }); drawing.append(hold);
    }
    for (const t of shown) {
      const b = button(t.id), middle = { left: part((t.x0 + t.x1) / 2, width), bottom: part((t.y0 + t.y1) / 2, depth) }, long = { width: part(t.x1 - t.x0, width), height: part(t.y1 - t.y0, depth) };
      if (!t.along) { Object.assign(b.style, { left: part(t.x0, width), bottom: part(t.y0, depth), ...long }); b.firstChild.replaceChildren(...t.text); } else {
        Object.assign(b.style, t.along === 'x' ? { ...middle, left: part(t.x0, width), width: long.width } : { ...middle, bottom: part(t.y0, depth), height: long.height });
        b.style.setProperty('--thick', `calc(100cqw * ${(t.along === 'x' ? t.y1 - t.y0 : t.x1 - t.x0) / width})`);
      }
      b.style.setProperty('--open', `${100 * t.open}%`); b.classList.toggle('cut', t.open > 0); for (const { look } of haves) if (look) b.classList.toggle(look, t.looks.includes(look));
      b.classList.toggle('bad', t.bad); b.setAttribute('aria-label', t.name); b.setAttribute('aria-pressed', t.id === picked?.id); b.tabIndex = t.id === here ? 0 : -1;
    }
    writeSizes();
  }
  // The size of a section with a hole is written inside the disc if it fits there, or else
  // below or beside it, whichever has more room. If that is still too little, it covers
  // as little of the disc as it can, on the background of the section. The padding of a
  // section is for a frame drawn inside it, which the size keeps clear of. Beside what is
  // `taken` of the plan it is written in the middle of the widest stretch that is left, if
  // the middle of the section is not free, and not at all if it fits nowhere.
  function besideHolds(b, text, holds) {
    const area = [b.offsetLeft, b.offsetTop, b.offsetLeft + b.offsetWidth, b.offsetTop + b.offsetHeight], near = holds.filter(h => [0, 1].every(k => h[k] < area[k + 2] && h[k + 2] > area[k])), size = () => [text.offsetWidth, text.offsetHeight];
    const middle = k => (area[k] + area[k + 2]) / 2, clear = by => near.every(h => [0, 1].some(k => Math.abs((h[k] + h[k + 2]) / 2 - middle(k) - (by[k] || 0)) >= (h[k + 2] - h[k] + size()[k]) / 2));
    Object.assign(text.style, { maxWidth: '', visibility: '' }); if (clear([])) return ['', ''];
    // The widest stretch from left to right, in which the size may take two lines, or else from
    // front to back.
    const [across, down] = [0, 1].map(k => { let from = area[k]; return [...[...near].sort((p, q) => p[k] - q[k]).map(h => [h[k], h[k + 2]]), [area[k + 2]]].map(([to, next]) => { const found = { room: to - from, by: (from + to) / 2 - middle(k) }; from = next; return found; }).reduce((p, q) => q.room > p.room ? q : p); });
    text.style.maxWidth = `${Math.max(0, across.room)}px`; const [wide, high] = [text.scrollWidth, text.offsetHeight]; if (wide <= across.room && high <= b.offsetHeight) return [`${across.by}px 0`, ''];
    Object.assign(text.style, { maxWidth: '', visibility: size()[1] > down.room ? 'hidden' : '' }); return [`0 ${down.by}px`, ''];
  }
  function writeSizes() {
    const GAP = 3;
    const holds = [...drawing.querySelectorAll('.hold')].map(i => [i.offsetLeft, i.offsetTop, i.offsetLeft + i.offsetWidth, i.offsetTop + i.offsetHeight]);
    const moves = shown.filter(t => !t.along).map(t => {
      const b = button(t.id), text = b.firstChild, edge = 2 * parseFloat(getComputedStyle(b).paddingTop), [w, h, wide, high] = [b.clientWidth - edge, b.clientHeight - edge, text.offsetWidth, text.offsetHeight], disc = t.open * b.clientWidth, below = (h - disc) / 2 - high, beside = (w - disc) / 2 - wide;
      if (holds.length) return [text, ...besideHolds(b, text, holds)];
      if (!disc || Math.hypot(wide, high) < disc) return [text, '', ''];
      const to = below >= GAP || below >= beside ? [0, Math.min((disc + high) / 2 + GAP, (h - high) / 2)] : [Math.min((disc + wide) / 2 + GAP, (w - wide) / 2), 0];
      return [text, to.map(v => `${v}px`).join(' '), 'inherit'];
    });
    for (const [text, translate, background] of moves) Object.assign(text.style, { translate, background });
  }
  new ResizeObserver(writeSizes).observe(drawing); // also when it comes into sight
  // One too small to have its size written on it says what it is when it is pointed at.
  drawing.onpointerover = e => { const b = e.target.closest('[data-id]'); if (b) b.title = b.innerText.trim() ? '' : b.getAttribute('aria-label'); };
  // The nearest one that way, before all others one that lies straight ahead. A wall has no
  // thickness here, so along it the next one is straight ahead if it is in line.
  function next(from, key) {
    const { x0, y0, x1, y1 } = from, sideways = /Left|Right/.test(key), [low, high] = sideways ? ['y0', 'y1'] : ['x0', 'x1'], middle = (t, a, b) => (t[a] + t[b]) / 2;
    const far = t => ({ ArrowRight: t.x0 - x1, ArrowLeft: x0 - t.x1, ArrowUp: t.y0 - y1, ArrowDown: y0 - t.y1 })[key], on = t => sideways ? middle(t, 'x0', 'x1') : middle(t, 'y0', 'y1'), moves = t => Math.abs(on(t) - on(from)) > 1e-3;
    const ahead = t => t[low] < from[high] && t[high] > from[low] || t[low] === from[low] && t[high] === from[high];
    const rank = t => [ahead(t) ? 0 : 1, Math.round(far(t) * 100), Math.abs(middle(t, low, high) - middle(from, low, high))];
    return shown.filter(t => moves(t) && far(t) > -1e-3).sort((a, b) => { const [p, q] = [rank(a), rank(b)], i = p.findIndex((v, i) => v !== q[i]); return i < 0 ? 0 : p[i] - q[i]; })[0];
  }
  drawing.onkeydown = e => {
    const from = shown.find(t => t.id === here), row = shown.filter(t => !t.along === !from.along && t.y0 <= from.y1 && t.y1 >= from.y0).sort((a, b) => a.x0 - b.x0);
    const to = e.key.startsWith('Arrow') ? next(from, e.key) || from : { Home: row[0], End: row.at(-1) }[e.key];
    if (to) { e.preventDefault(); button(here).tabIndex = -1; here = to.id; button(here).tabIndex = 0; button(here).focus(); }
  };
  drawing.onclick = e => {
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (!id) return;
    picked = id === picked?.id ? null : shown.find(t => t.id === id).what; here = id; // pressed again, it lets go
    draw(); controls();
  };

  // ---------- what is picked ----------
  // Its columns and rows, each with the field for its size. The only one there is has no
  // size of its own.
  const linesOf = ({ column, row, across, down }) => [
    ...inside.columns.length > 1 ? Array.from({ length: across }, (_, i) => ({ of: 'columns', list: 'widths', i: column + i, line: inside.columns[column + i], label: `Width of column ${column + i + 1} (mm)` })) : [],
    ...inside.rows.length > 1 ? Array.from({ length: down }, (_, i) => ({ of: 'rows', list: 'depths', i: row + i, line: inside.rows[row + i], label: `Depth of ${rowName(row + i)} (mm)` })) : [],
  ];
  const small = text => Object.assign(document.createElement('span'), { className: 'small', textContent: text });
  let filled = null;
  function controls() {
    const divided = inside.columns.length * inside.rows.length > 1, edge = !!picked?.along, dividers = inside.edges.some(e => !e.between.includes(null)), edges = dividers ? 'a wall or divider' : 'a wall', offers = (of, inner = false) => haves.filter(h => h.of === of && !!h.inner === inner).map(h => h.offer);
    hint.hidden = !!picked; const own = [...divided ? ['change its size', 'merge it'] : [], ...offers('sections')]; hint.textContent = `The ${name} from above, front at the bottom.${own.length ? ` Pick a section to ${either(own)}${offers('edges').length ? `, or ${edges} to ${either(offers('edges'))}` : ''}.` : ''}${dividers && offers('edges', true).length ? ` A divider can also ${either(offers('edges', true))}.` : ''}`;
    panel.hidden = !picked; merges.hidden = !picked || edge || !divided; fields.hidden = rest.hidden = !sizing || edge || !divided; elsewhere.hidden = sizing || edge; equal.hidden = !sizing || !(inside.sections.length < inside.columns.length * inside.rows.length || [...inside.columns, ...inside.rows].some(line => !line.auto));
    if (!picked) { filled = null; split.hidden = true; return; }
    for (const h of haves) {
      const row = panel.querySelector(`[data-have="${h.list}"]`), field = row.querySelector('input'), why = row.querySelector('p'), on = has(h, picked.id), { barred, about } = h.now(), no = barred[picked.id], said = no || on && about?.[picked.id], bad = atFault(h, picked.id);
      row.hidden = !suits(h, edge ? 'edges' : 'sections', picked.id); if (row.hidden) continue;
      field.checked = on; field.setAttribute('aria-disabled', !!no && !on); why.hidden = !said; why.textContent = said || ''; // one that is on can always be taken off
      markField(field, bad); if (said) field.setAttribute('aria-describedby', bad ? `${why.id} why` : why.id);
      field.onclick = e => { if (field.getAttribute('aria-disabled') === 'true') e.preventDefault(); }; // which leaves it off
      field.oninput = () => change({ [h.list]: withId(lists[h.list], picked.id, field.checked) });
    }
    if (edge) { title.replaceChildren(edgeTitle(picked), small(lengthOf(picked) > 0 ? `${number(lengthOf(picked))} mm long` : 'no room')); fields.replaceChildren(); filled = null; split.hidden = true; return; }
    title.replaceChildren(nameOf(picked), small(sizeText(picked)));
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
    if (done) spoken.textContent = `${done}${picked ? ` ${picked.along ? edgeTitle(picked) : `${nameOf(picked)}, ${sizeText(picked)}`}.` : ''}`;
  }
  merges.onclick = e => {
    const side = e.target.closest('[data-side]')?.dataset.side, cells = side && grown(inside.sections, picked, side);
    if (cells) change({ merged: withMerge(lists.merged, cells) }, 'Merged.');
  };
  split.onclick = () => { change({ merged: withoutMerge(lists.merged, picked) }, 'Split.'); button(picked.id).focus(); };
  equal.onclick = () => { change({ widths: [], depths: [], merged: [] }, 'All sections are equal.'); button(here).focus(); };

  return {
    show(now, from, sized, holds = []) {
      inside = now; lists = from; sizing = sized; taken = holds;
      if (picked?.along) picked = inside.edges.find(e => e.id === picked.id) || null;
      else if (picked) { // the section that has its first cell now
        const { column, row } = picked; picked = inside.sections.find(s => column >= s.column && column < s.column + s.across && row >= s.row && row < s.row + s.down) || null;
        if (picked) here = picked.id;
      }
      draw(); controls();
    },
    mark(line = {}) { fault = line; draw(); controls(); },
    forget() { picked = null; here = ''; shown = []; drawnIds = ''; spoken.textContent = ''; },
  };
}
