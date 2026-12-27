// Changes to how an inside is divided: sizes for its columns and rows, and sections
// merged into one. Also which of its edges or sections have something, such as a cutout,
// a hole or a lifting floor, and what each is called. A layout is kept as three lists, which are all empty
// when every section is equal:
//   widths, depths   for each column, from the left, and each row, from the front:
//                    its size in mm, or null if it is automatic. Those that the list
//                    does not reach are automatic
//   merged           rectangles of cells, each [column, row, across, down] from its
//                    front left cell, counted from 0
// There may be more in them than there are columns and rows, which is kept but not
// used, so that nothing is lost while the number of them is being typed. There is one
// way to write each layout, so that the same one never counts as a change. It is the
// inside of the box for now, but nothing here depends on that. No page code here. Where
// each section comes to lie is worked out by layOut in geometry/inside.js, whose sections and edges
// have the ids, and are what `grown`, `sectionName` and `edgeName` take.
//
// In a box measured by section, every column and row has a size, and its outside follows
// from them. The functions for that are under “sizes for all”.

// What a column or row is called in a sentence. The front row is spoken of by name.
const columnName = i => `column ${i + 1}`, rowName = i => i ? `row ${i + 1}` : 'the front row';

// The most columns or rows there may be is MOST_LINES, in settings.js.
const trimmed = sizes => sizes.slice(0, sizes.findLastIndex(v => v !== null) + 1);
const withSize = (sizes, i, size) => trimmed(Array.from({ length: Math.max(sizes.length, i + 1) }, (_, k) => k === i ? size : sizes[k] ?? null));

const touching = ([c, r, across, down], [c2, r2, across2, down2]) => c < c2 + across2 && c2 < c + across && r < r2 + down2 && r2 < r + down;
const inOrder = merged => [...merged].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
// A new one takes the place of any it touches, with what those had beyond the edge.
const withMerge = (merged, cells) => inOrder([...merged.filter(m => !touching(m, cells)), cells]);
const withoutMerge = (merged, { column, row }) => merged.filter(([c, r]) => c !== column || r !== row);
// The cells of a section merged with what lies on one side of it: the smallest
// rectangle with both. Sections that would be cut are taken in whole, which may bring
// in others. Null at the edge, where there is nothing to merge with.
function grown(sections, { column, row, across, down }, side) {
  const cellsOf = s => [s.column, s.row, s.across, s.down], [x, y] = { left: [-1, 0], right: [1, 0], front: [0, -1], back: [0, 1] }[side];
  const from = (list, k) => Math.min(...list.map(c => c[k])), to = (list, k) => Math.max(...list.map(c => c[k] + c[k + 2])), taken = sections.map(cellsOf);
  let cells = [column + Math.min(x, 0), row + Math.min(y, 0), across + Math.abs(x), down + Math.abs(y)];
  if (cells[0] < 0 || cells[1] < 0 || [0, 1].some(k => to([cells], k) > to(taken, k))) return null;
  for (let before = ''; before !== cells.join();) {
    before = cells.join();
    const all = [cells, ...taken.filter(c => touching(c, cells))], [left, front] = [from(all, 0), from(all, 1)];
    cells = [left, front, to(all, 0) - left, to(all, 1) - front];
  }
  return cells;
}

// What only some edges or sections have is kept as the list of their ids, in order. One
// that is not there for now stays in it.
const withId = (ids, id, on) => [...ids.filter(other => other !== id), ...on ? [id] : []].sort();
// Whether there is a divider with this id in a layout, as layOut takes it: one with another
// section on each side, which are not the same two as in the column or row before.
function dividerThere({ columns, rows, merged }, id) {
  const [c, r] = id.slice(1).split(',').map(Number), beside = id[0] === 'x' ? [1, 0] : [0, 1], [x, y] = beside, last = id[0] === 'x' ? r : c;
  const at = (c, r) => { const i = merged.findIndex(m => c >= m[0] && c < m[0] + m[2] && r >= m[1] && r < m[1] + m[3]); return i < 0 ? `${c},${r}` : i; }, pair = (c, r) => [at(c, r), at(c + x, r + y)];
  if (c + x >= columns.length || r + y >= rows.length) return false;
  const [one, other] = pair(c, r), before = last ? pair(c - y, r - x) : [];
  return one !== other && !(before[0] === one && before[1] === other);
}
// The same for a section: one that is not merged into another, whose id names its first
// column and row.
function sectionThere({ columns, rows, merged }, id) {
  const [c, r] = id.slice(1).split(',').map(Number), one = merged.find(m => c >= m[0] && c < m[0] + m[2] && r >= m[1] && r < m[1] + m[3]);
  return c < columns.length && r < rows.length && (!one || one[0] === c && one[1] === r);
}
// The columns or rows that an edge runs along: the first and the last that the sections on
// both sides of it have.
function linesAlong({ sections }, { along, between }) {
  const beside = sections.filter(s => between.includes(s.id)), [from, count] = along === 'x' ? ['column', 'across'] : ['row', 'down'];
  return [Math.max(...beside.map(s => s[from])), Math.min(...beside.map(s => s[from] + s[count])) - 1];
}
// What a section is called: its columns and rows, or an open space if it is all there is.
function sectionName({ columns, rows }, { column, row, across, down }) {
  if (columns.length * rows.length === 1) return 'One open space';
  return `${across > 1 ? `Columns ${column + 1} to ${column + across}` : `Column ${column + 1}`}, ${down > 1 ? `rows ${row + 1} to ${row + down}` : row ? rowName(row) : 'front row'}`;
}
// What an edge is called, to go after "the": its wall, or what a divider lies between,
// and which part of that it is, if there is more than one.
function edgeName(inside, edge) {
  const { id, along } = edge, { columns, rows, edges } = inside, [one, called, all] = along === 'x' ? ['column', columnName, columns] : ['row', rowName, rows];
  const wall = /^[a-z]{2,}/.exec(id)?.[0], line = Number(id.match(/\d+/g)[along === 'x' ? 1 : 0]); // for a divider, the one before it
  const [first, last] = linesAlong(inside, edge), part = first < last ? `${one}s ${first + 1} to ${last + 1}` : called(first);
  if (wall) return `${wall} wall${edges.filter(e => e.id.startsWith(wall)).length > 1 ? ` at ${part}` : ''}`;
  return `divider between ${along === 'y' ? `columns ${line + 1} and ${line + 2}` : line ? `rows ${line + 1} and ${line + 2}` : `${rowName(0)} and ${rowName(1)}`}${all.length > 1 ? ` at ${part}` : ''}`;
}

// ---------- sizes for all ----------
// So fine that thirds of a mm still add up to the whole.
const fine = v => Math.round(v * 1e6) / 1e6;
// Every size that is in use as it is now, given the columns or rows from layOut.
const allSet = (sizes, lines) => trimmed([...lines.map(({ size }) => Number.isFinite(size) ? fine(size) : null), ...sizes.slice(lines.length)]);
// The reverse if they are all equal: automatic, which comes to the same.
const equalFreed = (sizes, count) => sizes.slice(0, count).every(v => v !== null && Math.abs(v - sizes[0]) < 1e-5) ? trimmed(sizes.map((v, i) => i < count ? null : v)) : sizes;
// Another number of columns or rows. A new one has the size it had before, if it was there,
// or else that of its neighbour. One that is out of use and only a copy of its neighbour
// goes, as it would come back the same. So typing 12 over 4 and then 4 again changes nothing.
function resized(sizes, count) {
  const list = [...sizes];
  for (let i = 0; i < count; i++) list[i] ??= list[i - 1] ?? list.find(v => v != null) ?? null;
  while (list.length > count && list.at(-1) === list.at(-2)) list.pop();
  return list;
}
// All of them made into one space, whose size is the first in the list, and divided again.
// The rest are kept meanwhile, unless they would come back anyway, and the first gets what
// they leave. If that is too little, or there was nothing before, all are equal. They may
// then be too small for a section, which the rules refuse: the box itself never changes.
function joined(sizes, count, divider) {
  const all = resized(sizes, count), whole = all.slice(0, count).reduce((sum, v) => sum + divider + (v ?? NaN), -divider), alone = [Math.round(whole * 1000) / 1000];
  if (!Number.isFinite(whole)) return sizes;
  return parted(alone, count, divider).join() === all.join() ? alone : [fine(whole), ...all.slice(1)];
}
function parted(sizes, count, divider) {
  const [whole = null] = sizes, rest = sizes.slice(1, count), first = rest.reduce((left, v) => left - divider - (v ?? NaN), whole);
  if (whole === null) return sizes;
  if (rest.length === count - 1 && first >= LEAST_LINE) return [fine(first), ...sizes.slice(1)];
  return resized([...Array(count).fill(fine((whole - (count - 1) * divider) / count)), ...sizes.slice(count)], count);
}

// The same lists from a file, with only what makes sense in them. A size that is only
// too small or too big is kept, as the rules give the reason. `lost` says whether
// anything had to go.
function soundSizes(given) {
  const list = Array.isArray(given) ? given : [], good = list.slice(0, MOST_LINES).map(v => Number.isFinite(v) ? v : null);
  return { value: trimmed(good), lost: !Array.isArray(given) || list.length > MOST_LINES || good.some((v, i) => v !== list[i]) };
}
function soundMerges(given) {
  const list = Array.isArray(given) ? given : [], good = [];
  for (const m of list.slice(0, MOST_LINES ** 2)) {
    if (!Array.isArray(m) || m.length !== 4 || !m.every(Number.isInteger)) continue;
    const [column, row, across, down] = m;
    if (column >= 0 && row >= 0 && across > 0 && down > 0 && across * down > 1 && column + across <= MOST_LINES && row + down <= MOST_LINES && !good.some(other => touching(other, m))) good.push(m);
  }
  return { value: inOrder(good), lost: !Array.isArray(given) || good.length < list.length };
}
const soundIds = form => given => {
  const list = Array.isArray(given) ? given : [], good = new Set(list.slice(0, 4 * MOST_LINES ** 2).filter(id => typeof id === 'string' && form.test(id) && id.match(/\d+/g).every(n => n < MOST_LINES && n === String(Number(n)))));
  return { value: [...good].sort(), lost: !Array.isArray(given) || good.size < list.length };
};
const soundEdges = soundIds(/^(front|back|left|right|[xy]\d{1,2},)\d{1,2}$/), soundSections = soundIds(/^s\d{1,2},\d{1,2}$/), soundDividers = soundIds(/^[xy]\d{1,2},\d{1,2}$/);
