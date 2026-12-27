// Changes to how an inside is divided: sizes for its columns and rows, and sections
// merged into one. A layout is kept as three lists, which are all empty when every
// section is equal:
//   widths, depths   for each column, from the left, and each row, from the front:
//                    its size in mm, or null if it is automatic. Those that the list
//                    does not reach are automatic
//   merged           rectangles of cells, each [column, row, across, down] from its
//                    front left cell, counted from 0
// There may be more in them than there are columns and rows, which is kept but not
// used, so that nothing is lost while the number of them is being typed. There is one
// way to write each layout, so that the same one never counts as a change. It is the
// inside of the box for now, but nothing here depends on that. No page code here. Where
// each section comes to lie is worked out by layOut in box.js, whose sections `grown`
// takes.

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
