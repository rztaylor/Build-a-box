// The check of how an inside is divided, run by check.mjs: where the sections, the
// dividers and the stretches of wall beside them come to lie, that their ids stay when
// columns are added, and what setting a size, merging and splitting do.
// It is given the maker's own functions and says what is wrong, if anything.
import { deepStrictEqual as same, ok } from 'node:assert';

export function checkLayout({ layOut, insideOf, floorOf, withSize, withMerge, withoutMerge, grown, soundSizes, soundMerges, withId, edgeName, soundEdges, sectionName, soundSections, dividerThere, sectionThere, boxFrom, defaults }) {
  const autos = n => Array(n).fill(null), near = (a, b) => ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6), `${a} is not ${b}`);
  const SPACE = { left: 4, front: 4, width: 152, depth: 72, divider: 2 }, lay = (columns, rows, merged = [], space = SPACE) => layOut(space, { columns, rows, merged });
  const at = ({ x0, y0, x1, y1 }) => [x0, y0, x1, y1], ids = list => list.map(t => t.id).join(' '), one = (list, id) => list.find(t => t.id === id);
  // A wide section in front of two, and one from front to back beside them.
  const mixed = lay(autos(3), autos(2), [[0, 0, 2, 1], [2, 0, 1, 2]]);
  // Sections that go round one in the middle, so that every divider ends at another.
  const PINWHEEL = [[0, 0, 2, 1], [2, 0, 1, 2], [0, 1, 1, 2], [1, 2, 2, 1]];

  const tests = {
    'a divider or section is known to be there by its id alone': () => {
      let seed = 7; const pick = n => (seed = seed * 48271 % 2147483647) % n;
      for (let k = 0; k < 400; k++) {
        const C = 1 + pick(5), R = 1 + pick(5), merged = []; for (let i = 0; i < 4; i++) { const m = [pick(5), pick(5), 1 + pick(3), 1 + pick(3)]; if (m[2] * m[3] > 1 && !merged.some(o => m[0] < o[0] + o[2] && o[0] < m[0] + m[2] && m[1] < o[1] + o[3] && o[1] < m[1] + m[3])) merged.push(m); }
        const layout = { columns: Array(C).fill(null), rows: Array(R).fill(null), merged }, found = layOut({ left: 0, front: 0, width: 300, depth: 300, divider: 2 }, layout), ids = found.sections.map(s => s.id);
        for (const way of 'xy') for (let c = 0; c < 6; c++) for (let r = 0; r < 6; r++) same(dividerThere(layout, `${way}${c},${r}`), found.edges.some(e => e.id === `${way}${c},${r}`), JSON.stringify([layout, way, c, r]));
        for (let c = 0; c < 6; c++) for (let r = 0; r < 6; r++) same(sectionThere(layout, `s${c},${r}`), ids.includes(`s${c},${r}`), JSON.stringify([layout, c, r]));
      }
    },
    'equal sections share the space, less the dividers': () => {
      const { sections, columns, rows, spare } = lay(autos(4), autos(2));
      same(ids(sections), 's0,0 s1,0 s2,0 s3,0 s0,1 s1,1 s2,1 s3,1');
      near(at(sections[1]), [42.5, 4, 79, 39]); near(at(sections[7]), [119.5, 41, 156, 76]);
      near(columns.map(c => c.size), [36.5, 36.5, 36.5, 36.5]); near(rows.map(r => r.size), [35, 35]); ok(columns.every(c => c.auto)); same(spare, { columns: 0, rows: 0 });
    },
    'a size that is set is kept, and the others share the rest': () => {
      const { columns } = lay([null, 67, null], [null]);
      near(columns.map(c => c.from), [4, 46.5, 115.5]); near(columns.map(c => c.to), [44.5, 113.5, 156]); same(columns.map(c => c.auto), [true, false, true]);
    },
    'what is left over is known when nothing is automatic, unless it is too little to matter': () => {
      const spare = (columns, width = 152) => lay(columns, [null], [], { ...SPACE, width });
      near([spare([70, 67]).spare.columns, spare([90, 67]).spare.columns, spare([70, null]).spare.columns], [13, -7, 0]);
      const close = spare([70, 67], 139.01); same(close.spare.columns, 0); near([close.columns[1].to], [143.01]); // the last one takes it
    },
    'merged sections take in the dividers between them': () => {
      same(ids(mixed.sections), 's0,0 s2,0 s0,1 s1,1');
      near(at(mixed.sections[0]), [4, 4, 104 + 2 / 3, 39]); near(at(mixed.sections[1]), [106 + 2 / 3, 4, 156, 76]);
      same([mixed.sections[1].across, mixed.sections[1].down], [1, 2]);
      const [all] = lay(autos(4), autos(2), [[0, 0, 4, 2]]).sections; near(at(all), [4, 4, 156, 76]);
    },
    'a divider goes as far as it has the same section on each side': () => {
      const inner = ({ edges }) => edges.filter(e => /^[xy]/.test(e.id));
      same(inner(mixed).map(e => [e.id, ...e.between]), [['x0,1', 's0,1', 's1,1'], ['x1,0', 's0,0', 's2,0'], ['x1,1', 's1,1', 's2,0'], ['y0,0', 's0,0', 's0,1'], ['y1,0', 's0,0', 's1,1']]);
      near(at(one(mixed.edges, 'x0,1')), [53 + 1 / 3, 41, 55 + 1 / 3, 76]); near(at(one(mixed.edges, 'y1,0')), [55 + 1 / 3, 39, 104 + 2 / 3, 41]);
      same(ids(inner(lay(autos(2), autos(2), [[0, 0, 2, 1], [0, 1, 2, 1]]))), 'y0,0'); // one, not two
      same(ids(inner(lay(autos(3), autos(3), PINWHEEL))), 'x0,1 x0,2 x1,0 x1,1 y0,0 y1,0 y1,1 y2,1');
      same(inner(lay(autos(4), autos(2), [[0, 0, 4, 2]])), []);
    },
    'each stretch of an outside wall lies on its inner face, beside one section': () => {
      const outer = mixed.edges.filter(e => !/^[xy]/.test(e.id));
      same(outer.map(e => e.id).sort(), ['back0', 'back1', 'back2', 'front0', 'front2', 'left0', 'left1', 'right0']);
      near(at(one(outer, 'front0')), [4, 4, 104 + 2 / 3, 4]); near(at(one(outer, 'right0')), [156, 4, 156, 76]); near(at(one(outer, 'back1')), [55 + 1 / 3, 76, 104 + 2 / 3, 76]);
      same([one(outer, 'front0').between, one(outer, 'back1').between], [[null, 's0,0'], ['s1,1', null]]);
    },
    'ids stay when columns and rows are added': () => {
      const all = l => [...l.sections, ...l.edges].map(t => t.id), more = all(lay(autos(5), autos(3), [[0, 0, 2, 1]]));
      for (const id of all(lay(autos(3), autos(2), [[0, 0, 2, 1]]))) ok(more.includes(id), id);
      const { sections, edges } = lay(autos(20), autos(20)); same(new Set([...sections, ...edges].map(t => t.id)).size, 400 + 2 * 20 * 21);
    },
    'the inside need not be that of the box': () => {
      const tray = lay([20, null], [null], [], { left: 1.2, front: 0, width: 61.2, depth: 30, divider: 1.2 });
      near(at(tray.sections[1]), [22.4, 0, 62.4, 30]); near(at(one(tray.edges, 'back1')), [22.4, 30, 62.4, 30]);
    },
    'only a section wholly in the front row is raised': () => {
      const b = boxFrom({ ...defaults, raise: 30, columns: 3, mergedSections: [[0, 0, 2, 1], [2, 0, 1, 2]] });
      same(insideOf(b).sections.map(s => floorOf(b, s)), [34, 4, 4, 4]);
      const flat = boxFrom({ ...defaults, raise: 30, rows: 1 }); ok(insideOf(flat).sections.every(s => floorOf(flat, s) === 34));
    },
    'the settings give one entry for each column and row, whatever is typed': () => {
      const layout = changes => boxFrom({ ...defaults, ...changes }).layout;
      same(layout({ columnWidths: [null, 50] }), { columns: [null, 50, null, null], rows: [null, null], merged: [] });
      same(layout({ columns: 2, columnWidths: [30, null, 50], mergedSections: [[1, 0, 2, 2]] }).columns, [30, null]);
      same(layout({ columns: 1, columnWidths: [30] }).columns, [null]); // the only one there is has all the space
      same(layout({ dividers: false, columnWidths: [30], mergedSections: [[0, 0, 2, 1]] }), { columns: [null], rows: [null], merged: [] });
      same([NaN, 0, -3, 2.5, 1e12].map(columns => layout({ columns }).columns.length), [1, 1, 1, 2, 20]);
    },
    'fewer columns hide sizes and cut merges, and more bring them back': () => {
      const inside = columns => insideOf(boxFrom({ ...defaults, columns, columnWidths: [null, null, 40], mergedSections: [[1, 0, 3, 1]] }));
      same(ids(inside(4).sections), 's0,0 s1,0 s0,1 s1,1 s2,1 s3,1'); same(inside(3).sections[1].across, 2); same(inside(2).sections[1].across, 1);
      same(ids(inside(1).sections), 's0,0 s0,1'); same(inside(4).columns[2].size, 40); ok(inside(2).columns.every(c => c.auto));
    },
    'there is one way to write each layout': () => {
      same(withSize([], 2, 40), [null, null, 40]); same(withSize([null, null, 40], 2, null), []); same(withSize([30, null, 40], 2, null), [30]); same(withSize([30], 0, 31), [31]);
      const a = [0, 0, 2, 1], b = [2, 0, 1, 2]; same(withMerge(withMerge([], a), b), withMerge(withMerge([], b), a)); same(withoutMerge([a, b], { column: 0, row: 0 }), [b]);
    },
    'merging takes in whole sections, and stops at the edge': () => {
      const { sections } = mixed, grow = (id, side, list = sections) => grown(list, one(list, id), side);
      same(grow('s0,1', 'right'), [0, 1, 2, 1]); same(grow('s0,1', 'front'), [0, 0, 2, 2]); same(grow('s1,1', 'right'), [0, 0, 3, 2]); // which pulls in the rest
      same([grow('s0,0', 'front'), grow('s0,0', 'left'), grow('s2,0', 'right'), grow('s2,0', 'back')], [null, null, null, null]);
      const plain = lay(autos(3), autos(3)).sections; same(['left', 'right', 'front', 'back'].map(side => grow('s1,1', side, plain)), [[0, 1, 2, 1], [1, 1, 2, 1], [1, 0, 1, 2], [1, 1, 1, 2]]);
      same(withMerge([[0, 0, 2, 1], [2, 0, 1, 2], [0, 5, 2, 1]], [0, 0, 3, 2]), [[0, 0, 3, 2], [0, 5, 2, 1]]); // in place of those it touches
      same(withMerge([[1, 0, 3, 1]], [0, 0, 2, 1]), [[0, 0, 2, 1]]); // also of the part that is hidden
    },
    'an edge is called what people see, and by no name twice': () => {
      const names = l => Object.fromEntries(l.edges.map(e => [e.id, edgeName(l, e)])), called = names(mixed);
      same([called.front0, called.front2, called.back1, called.left0, called.left1, called.right0], ['front wall at columns 1 to 2', 'front wall at column 3', 'back wall at column 2', 'left wall at the front row', 'left wall at row 2', 'right wall']);
      same([called['x1,0'], called['x0,1'], called['y1,0']], ['divider between columns 2 and 3 at the front row', 'divider between columns 1 and 2 at row 2', 'divider between the front row and row 2 at column 2']);
      same(names(lay([null], [null])), { left0: 'left wall', right0: 'right wall', front0: 'front wall', back0: 'back wall' });
      const one = names(lay(autos(1), autos(3))); same([one['y0,0'], one['y0,1'], one.left2], ['divider between the front row and row 2', 'divider between rows 2 and 3', 'left wall at row 3']); same(names(lay(autos(3), autos(1)))['x1,0'], 'divider between columns 2 and 3');
      for (const l of [mixed, lay(autos(20), autos(20)), lay(autos(3), autos(3), PINWHEEL), lay([30, null, 200], [null, 5])]) same(new Set(Object.values(names(l))).size, l.edges.length);
    },
    'a section is called by its columns and rows, unless it is the only one there can be': () => {
      const names = l => l.sections.map(s => sectionName(l, s));
      same(names(mixed), ['Columns 1 to 2, front row', 'Column 3, rows 1 to 2', 'Column 1, row 2', 'Column 2, row 2']);
      same([names(lay([null], [null])), names(lay(autos(2), [null], [[0, 0, 2, 1]]))], [['One open space'], ['Columns 1 to 2, front row']]);
    },
    'the ids of edges are kept in one order': () => {
      same(withId(withId([], 'x0,1', true), 'front0', true), withId(withId([], 'front0', true), 'x0,1', true)); same(withId(['front0', 'x0,1'], 'front0', false), ['x0,1']); same(withId(['front0'], 'front0', true), ['front0']);
    },
    'from a file, only the ids that an edge can have are kept': () => {
      const { edges } = lay(autos(20), autos(20)), all = edges.map(e => e.id); same(soundEdges(all), { value: all.sort(), lost: false });
      const sound = (given, value, lost) => same(soundEdges(given), { value, lost }); sound([], [], false); sound(['y1,0', 'back3'], ['back3', 'y1,0'], false);
      for (const bad of ['front20', 'x0,20', 'x20,0', 's0,0', 'front', 'front-1', 'front00', 'x0', 'x0,0 ', '<b>', '', 3, null, ['front0'], {}, 'front0']) sound(['front0', bad], ['front0'], true);
      sound('front0', [], true); sound(null, [], true); sound(Array(1e5).fill('front0'), ['front0'], true);
    },
    'so are those of sections': () => {
      const all = lay(autos(20), autos(20)).sections.map(s => s.id); same(soundSections(all), { value: all.sort(), lost: false }); same(soundSections([]), { value: [], lost: false });
      for (const bad of ['s20,0', 's0,20', 's00,0', 's0', 'x0,0', 'front0', 's0,0,0', 's0,0 ', '', 3, null, ['s0,0'], {}, 's0,0']) same(soundSections(['s0,0', bad]), { value: ['s0,0'], lost: true });
      same(soundSections('s0,0'), { value: [], lost: true });
    },
    'from a file, only what makes sense is kept': () => {
      const sizes = (given, value, lost) => same(soundSizes(given), { value, lost }), merges = (given, value, lost) => same(soundMerges(given), { value, lost });
      sizes([], [], false); sizes([null, 67], [null, 67], false); sizes([5, -3, 1e9], [5, -3, 1e9], false); sizes([null, null], [], false);
      sizes([40, '50', 60], [40, null, 60], true); sizes([NaN, Infinity, {}], [], true); sizes('x', [], true); sizes(null, [], true); sizes({ length: 3 }, [], true); sizes(Array(21).fill(15), Array(20).fill(15), true);
      const a = [0, 0, 2, 1], b = [2, 0, 1, 2]; merges([], [], false); merges([b, a], [a, b], false); merges([[18, 19, 2, 1]], [[18, 19, 2, 1]], false);
      for (const bad of [[1, 0, 1, 2], [0, 0, 1, 1], [19, 0, 2, 1], [0, 19, 1, 2], [-1, 0, 2, 1], [5, 5, 0, 2], [5, 5, -2, -1], [5, 5, 1.5, 2], [5, 5, 2], [5, 5, 2, 1, 1], ['5', 5, 2, 1], null, 'abcd', {}]) merges([a, bad], [a], true);
      merges('x', [], true); merges({}, [], true); merges(Array(1e5).fill(a), [a], true);
    },
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
