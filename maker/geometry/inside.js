// How the inside of a box is divided, and how high everything in it reaches: its sections, the
// edges between them, their floors, the dividers, and where the lowest tray rests. Numbers only,
// no shapes.
function makeInside({ SIDES }) {
  const { abs, min } = Math;
  // ---------- how an inside is divided ----------
  // Columns or rows laid side by side from `start`, with a divider between two. `sizes`
  // has the size of each, or null for those that share what the others leave. If none
  // does, `spare` is how much is left over, below zero if there is too little room, and
  // a difference that cannot be measured goes to the last one.
  function lineUp(start, room, sizes, divider) {
    const autos = sizes.filter(v => v === null).length, left = room - (sizes.length - 1) * divider - sizes.reduce((sum, v) => sum + (v ?? 0), 0);
    const each = autos ? left / autos : 0, exact = !autos && abs(left) <= 0.02, last = sizes.length - 1;
    let set = 0, before = 0; // the sizes that are set so far, with their dividers, and how many automatic ones
    const lines = sizes.map((v, i) => {
      const from = start + set + before * (each + divider), size = (v ?? each) + (exact && i === last ? left : 0);
      if (v === null) before++; else set += v + divider;
      return { from, to: from + size, size, auto: v === null };
    });
    return { lines, spare: autos || exact ? 0 : left };
  }
  // Divides a space into sections: that inside the box, or inside anything else. The
  // space is { left, front, width, depth, divider } in mm, and the layout has the sizes
  // of its columns and rows for lineUp, and `merged`, rectangles of cells as
  // [column, row, across, down], counted from the front left. What of these is beyond
  // the last column or row is not used. Gives, besides the space:
  //   columns, rows   { from, to, size, auto } for each, and `spare` for both
  //   sections        { id, column, row, across, down } and their place, x0 to x1 and
  //                   y0 to y1, those in front first
  //   edges           what is between them: each stretch of a divider, or of the inner
  //                   face of an outside wall, with the same section all along on each
  //                   side. `along` is 'x' if it runs from left to right, or 'y', and
  //                   `between` the ids of the sections before and after it, null for
  //                   outside. The posts where dividers meet belong to none
  // Ids come from the front left cell, so that adding columns or rows changes none:
  // s1,0 is the section that starts in column 1 of row 0, x1,0 the divider to the right
  // of that cell, y1,0 the one behind it, and front1, back1, left0 and right0 the walls.
  function layOut(space, layout) {
    const { left, front, width, depth, divider } = space, across = lineUp(left, width, layout.columns, divider), along = lineUp(front, depth, layout.rows, divider);
    const columns = across.lines, rows = along.lines, C = columns.length, R = rows.length, sections = [], cells = new Array(C * R);
    const at = (c, r) => c < 0 || r < 0 || c >= C || r >= R ? null : cells[r * C + c];
    const place = (column, row, wide, deep) => {
      const s = { id: `s${column},${row}`, column, row, across: wide, down: deep, x0: columns[column].from, y0: rows[row].from, x1: columns[column + wide - 1].to, y1: rows[row + deep - 1].to };
      for (let r = row; r < row + deep; r++) cells.fill(s, r * C + column, r * C + column + wide);
    };
    for (const [c, r, wide, deep] of layout.merged) if (c < C && r < R) place(c, r, min(wide, C - c), min(deep, R - r));
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      if (!at(c, r)) place(c, r, 1, 1);
      const s = at(c, r); if (s.column === c && s.row === r) sections.push(s);
    }
    // The dividers after each of `lines`, and the wall on either side of them. `pair`
    // gives the sections on each side of line i at step j along it.
    const edges = (lines, steps, space0, space1, pair, id, shape) => Array.from({ length: lines.length + 1 }, (_, i) => {
      const found = [], from = i ? lines[i - 1].to : space0, to = i < lines.length ? lines[i].from : space1;
      for (let j = 0, was = []; j < steps.length; j++) {
        const now = pair(i, j);
        if (now[0] !== now[1]) {
          if (now[0] === was[0] && now[1] === was[1]) found.at(-1).end = steps[j].to;
          else found.push({ id: id(i, j), between: now.map(s => s && s.id), start: steps[j].from, end: steps[j].to });
        }
        was = now;
      }
      return found.map(({ start, end, ...e }) => ({ ...e, ...shape(from, start, to, end) }));
    }).flat();
    return {
      space, columns, rows, spare: { columns: across.spare, rows: along.spare }, sections,
      edges: [
        ...edges(columns, rows, left, left + width, (i, j) => [at(i - 1, j), at(i, j)], (i, j) => i === 0 ? `left${j}` : i === C ? `right${j}` : `x${i - 1},${j}`, (x0, y0, x1, y1) => ({ along: 'y', x0, y0, x1, y1 })),
        ...edges(rows, columns, front, front + depth, (i, j) => [at(j, i - 1), at(j, i)], (i, j) => i === 0 ? `front${j}` : i === R ? `back${j}` : `y${j},${i - 1}`, (y0, x0, y1, x1) => ({ along: 'x', x0, y0, x1, y1 })),
      ],
    };
  }
  // The ledges that a tray rests on, if it does, take some of the width.
  const spaceIn = b => ({ left: b.wall + ledgeOf(b), front: b.wall, width: b.width - 2 * b.wall - 2 * ledgeOf(b), depth: b.depth - 2 * b.wall, divider: b.divider });
  const insideOf = b => layOut(spaceIn(b), b.layout);
  // A section wholly in the front row can be raised. One that goes further back has one
  // level floor, down where the rest is.
  const floorOf = (b, { row, down }) => b.floor + (row === 0 && down === 1 ? b.raise : 0);
  const isRaised = (b, section) => floorOf(b, section) > b.floor;
  const raisedBy = b => b.raise && b.layout && insideOf(b).sections.some(s => isRaised(b, s)) ? b.raise : 0; // how far, or 0 if no section is
  // ---------- what trays take of it ----------
  // Shallow trays with sections of their own, one on the other, each as wide and deep as the
  // box. `b.trays` has everything they share that is a number, as TRAY in settings.js
  // describes it, and `list`, the depth inside and the `layout` of each, the top one first.
  // Or it is null. The lowest rests `on` a 'ledge', on the 'dividers' or on the 'floor'. The
  // ledge is a step along the whole of the left and the right wall, `ledge` wide. As parts
  // have one height at each point, it goes all the way down to the floor. So the sections
  // lie between the two, and everything about them follows. No divider reaches higher than
  // the lowest tray, whatever that rests on.
  const ledgeOf = b => b.trays?.on === 'ledge' ? b.trays.ledge : 0, ledgeAt = (b, side) => side === 'left' || side === 'right' ? ledgeOf(b) : 0;
  const stackOf = ({ trays: { list, floor } }) => list.reduce((sum, t) => sum + floor + t.depth, 0); // how high they are together
  // How high the underside of the lowest is. They stand on the floor, or on dividers whose
  // height is given, and otherwise the top one is just below the lid or the rim.
  function restOf(b) {
    const { on, below } = b.trays;
    return on === 'floor' ? b.floor + raisedBy(b) : on === 'dividers' && b.dividerHeight !== null ? b.floor + b.dividerHeight : b.height - b.lid - below - stackOf(b);
  }
  const ceilingOf = b => b.trays ? restOf(b) : b.height - b.lid; // what is above the sections: the lowest tray, the lid or the rim
  // ---------- the dividers and the walls ----------
  const sideOf = edge => SIDES.find(s => edge.id.startsWith(s)); // none for a divider
  const dividerTop = b => min(b.lid ? b.height - b.lid - 0.4 : b.height, b.floor + (b.dividerHeight ?? Infinity), b.trays ? restOf(b) : Infinity);
  const plateTop = b => b.trays ? min(dividerTop(b), restOf(b) - 0.4) : dividerTop(b); // of one that can be taken out, which must not lift the trays off what they rest on

  return {
    lineUp, layOut, spaceIn, insideOf, floorOf, isRaised, raisedBy, ledgeAt, ledgeOf, stackOf,
    restOf, ceilingOf, sideOf, dividerTop, plateTop,
  };
}
