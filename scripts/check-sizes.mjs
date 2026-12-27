// The check of the three ways to measure a box, run by check.mjs: on the outside, on the
// inside and by section. The same box measured another way must stay the same, however
// often, and by section the outside must follow from what each section is to hold.
// It is given the maker's own functions and says what is wrong, if anything.
import { deepStrictEqual as same, ok } from 'node:assert';

export function checkSizes({ remeasured, relined, resized, joined, parted, boxFrom, insideOf, sizes, make, faults, limitsOf, SETTINGS, PRESETS, defaults }) {
  const every = style => ({ front: style, right: style, back: style, left: style }), plain = changes => ({ ...defaults, walls: every('plain'), ...changes }); // 160 × 80 × 100 mm, 4 by 2 sections
  const by = (set, sizeBy) => ({ ...set, ...remeasured(set, sizeBy, insideOf) }), outside = ({ width, depth, height }) => [width, depth, height], out = set => outside(boxFrom(set));
  const cards = changes => plain({ sizeBy: 'section', columns: 2, rows: 1, columnWidths: [67, 67], rowDepths: [93], height: 30, ...changes });
  const near = (a, b, most, note) => ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= most), `${a} is not ${b}: ${note}`), places = set => insideOf(boxFrom(set)).sections.flatMap(s => [s.x0, s.y0, s.x1, s.y1]);
  // Boxes with equal, uneven and merged sections, undivided ones and those that divide badly.
  const LAYOUTS = [
    {}, { columns: 3, rows: 1 }, { columns: 7, rows: 3 }, { width: 400, depth: 400, columns: 20, rows: 20 }, { columns: 1, rows: 1 }, { dividers: false }, { dividers: false, columnWidths: [30, null, 40] },
    { columnWidths: [67] }, { columnWidths: [null, 40.55], rowDepths: [null, 20] }, { columns: 2, columnWidths: [67, 83] }, { columns: 2, columnWidths: [67, 82.99] }, { columns: 3, columnWidths: [30, null, null, 50] },
    { mergedSections: [[0, 0, 2, 1], [2, 0, 1, 2]] }, { mergedSections: [[0, 0, 4, 2]] }, { columns: 3, rows: 3, columnWidths: [30, null, 45.5], mergedSections: [[0, 0, 2, 1], [2, 0, 1, 2], [0, 1, 1, 2], [1, 2, 2, 1]] },
  ].flatMap(layout => [{}, { lid: true }, { tray: true }, { tray: true, trayRest: 'ledge' }, { tray: true, gap: 0.55, lid: true }, { lid: true, layer: 0.32, wall: 3.4, floor: 1.35, divider: 1.25, raise: 20, width: 163.37, depth: 91.123, height: 47.7 }].map(more => plain({ ...more, ...layout, ...layout.width && more.width ? { width: 398.76, depth: 399.1 } : {} })))
    .filter(set => !faults(set).length);

  const tests = {
    'a box is the same whichever way it is measured, and does not drift': () => {
      ok(LAYOUTS.length > 38, `only ${LAYOUTS.length} of the boxes can be made`);
      for (const start of LAYOUTS) for (const route of [['inside', 'section', 'outside'], ['section', 'inside', 'outside'], ['section', 'outside']]) {
        let set = start; const note = JSON.stringify([route, start.width, start.columnWidths, start.columns, start.mergedSections]);
        for (let i = 0; i < 10; i++) for (const way of route) {
          set = by(set, way); same(set.sizeBy, way); same(faults(set), [], note);
          near(out(set), out(start), 1e-9, note); near(places(set), places(start), 0.001, note);
        }
        same(outside(set), outside(start), note);
      }
    },
    'the parts are the same too': () => {
      const box = plain({ columns: 3, height: 30, columnWidths: [30], mergedSections: [[1, 0, 2, 1]], lid: true, lidPull: 'none' }), bytes = set => Buffer.from(make(boxFrom(set)).box.positions.buffer);
      for (const sizeBy of ['inside', 'section']) ok(bytes(by(box, sizeBy)).equals(bytes(box)), sizeBy);
    },
    'every column and row has a size by section, and equal ones are automatic again afterwards': () => {
      const uneven = by(plain({ columnWidths: [67, null, 12] }), 'section'); same([uneven.columnWidths, uneven.rowDepths], [[67, 33.5, 12, 33.5], [35, 35]]);
      same([uneven.width, uneven.depth, uneven.height], [160, 80, 96]); // the first two say nothing now, so they are as they start
      const back = by(uneven, 'outside'); same([back.columnWidths, back.rowDepths, back.width], [[67, 33.5, 12, 33.5], [], 160]);
      same(by(by(plain({ columns: 3 }), 'section'), 'inside').columnWidths, []); // thirds of a mm
      same(by(plain(), 'outside'), plain()); same(by(by(plain(), 'section'), 'outside'), plain());
      const hidden = by(plain({ columns: 2, columnWidths: [null, null, 40] }), 'section'); same(hidden.columnWidths, [75, 75, 40]); same(by(hidden, 'outside').columnWidths, [null, null, 40]);
    },
    'by section and back is the design that was there, automatic columns included, as long as the box still has the same ones': () => {
      const lists = ({ columnWidths, rowDepths }) => ({ columnWidths, rowDepths }), back = (set, sizeBy, start) => ({ ...set, ...remeasured(set, sizeBy, insideOf, lists(start)) });
      const starts = [...LAYOUTS, plain({ columns: 1, columnWidths: [67, 30] }), plain({ dividers: false, rowDepths: [20, null, 40] }), plain({ width: 60, columnWidths: [67] }), plain({ width: 10 }), plain({ columnWidths: [67], wall: NaN }), plain({ columnWidths: [67], divider: NaN })];
      for (const start of [...starts, ...starts.map(set => by(set, 'inside'))]) { same(back(by(start, 'section'), start.sizeBy, start), start); same(lists(back(by(start, 'section'), start.sizeBy === 'inside' ? 'outside' : 'inside', start)), lists(start)); }
      const start = plain({ columns: 3, columnWidths: [67] }), now = by(start, 'section'); // with something changed in between
      for (const [changes, columnWidths, width] of [[{ wall: 6 }, [67], 164], [{ columns: 4, columnWidths: [...now.columnWidths, 40.5] }, [67], 202.5], [{ columns: 4, columnWidths: [...now.columnWidths, 30] }, [67, 40.5, 40.5, 30], 192], [{ columnWidths: [67, 40, 41] }, [67, 40, 41], 160], [{ columnWidths: [50, 40.5, 40.5] }, [50, 40.5, 40.5], 143], [{ columnWidths: [50, 50, 50] }, [], 162]]) {
        const other = { ...now, ...changes }, after = back(other, 'outside', start); same([after.columnWidths, after.width], [columnWidths, width], JSON.stringify(changes)); near(out(after), out(other), 1e-9, 'the same box');
      }
      same(remeasured({ ...now, wall: 6 }, 'outside', insideOf, lists(start)).columnWidths, [67]); // so the page takes a new width, which every size set would not
      same(remeasured(now, 'outside', insideOf, { rowDepths: [] }).columnWidths, now.columnWidths); // the page forgets a list once a size in it is typed
      same(faults({ ...back(now, 'outside', start), width: 200 }), []); ok(faults({ ...by(now, 'outside'), width: 200 }).length);
    },
    'a number that is half typed does not take the sizes with it': () => {
      const half = by(plain({ wall: NaN, divider: NaN, columns: 2, columnWidths: [67] }), 'section'); same([half.columnWidths, half.rowDepths, half.height, half.wall], [[67, 83], [35, 35], 96, NaN]); same(by({ ...half, wall: 4, divider: 2 }, 'outside').width, 160);
      same(by(plain({ columns: NaN }), 'section').columnWidths, [36.5, 36.5, 36.5, 36.5]);
    },
    'the outside is the sections with the dividers, walls, floor and lid': () => {
      same(out(cards()), [67 + 2 + 67 + 2 * 4, 93 + 2 * 4, 30 + 4]); same(out(cards({ lid: true })), [144, 101, 30 + 4 + 3]);
      same(out(cards({ columns: 1 })), [75, 101, 34]); same(out(cards({ dividers: false, columns: 8 })), [75, 101, 34]);
      same(out(cards({ rows: 3, rowDepths: [20, 30.5, 40], divider: 1.2, wall: 3, floor: 2 })), [67 * 2 + 1.2 + 6, 20 + 30.5 + 40 + 2 * 1.2 + 6, 32]);
      same(out(cards({ mergedSections: [[0, 0, 2, 1]] })), [144, 101, 34]); same(out(cards({ width: 1, depth: NaN })), [144, 101, 34]); // which say nothing
      same(out(cards({ dividers: false, divider: NaN })), [75, 101, 34]); // half typed, and out of sight
    },
    'a thicker wall, floor, divider or lid leaves the sections as they are': () => {
      const inner = set => insideOf(boxFrom(set)).sections.map(s => [s.x1 - s.x0, s.y1 - s.y0].map(v => Math.round(v * 1e6) / 1e6)), high = set => sizes(boxFrom(set)).sectionHeight;
      for (const [changes, more] of [[{ wall: 6 }, [4, 4, 0]], [{ floor: 1 }, [0, 0, -3]], [{ divider: 5 }, [3, 0, 0]], [{ lidThickness: 5 }, [0, 0, 2]], [{ lid: false }, [0, 0, -3]]]) {
        const before = cards({ lid: true }), after = { ...before, ...changes };
        same(inner(after), [[67, 93], [67, 93]]); near([high(after)], [30], 1e-9, 'the usable height'); near(out(after), out(before).map((v, i) => v + more[i]), 1e-9, JSON.stringify(changes)); same(faults(after), []);
      }
    },
    'a new column is as wide as the one beside it, and the box grows': () => {
      same(resized([30, 40], 4), [30, 40, 40, 40]); same(resized([30, null, 50], 3), [30, 30, 50]); same(resized([null, 40], 2), [40, 40]); same(resized([], 2), [null, null]);
      const grow = (set, columns) => { const now = { ...set, columns }; return { ...now, ...relined(now, 'columns') }; };
      same(out(grow(cards(), 3)), [144 + 2 + 67, 101, 34]); same(relined(plain({ columns: 5 }), 'columns'), {}); // the others are automatic
      // While 12 is typed there is one column, then twelve. What was there comes back, and what is only a copy goes.
      let set = cards({ columns: 3, columnWidths: [30, 40, 50] }); for (const columns of [1, 12, NaN, 3]) set = grow(set, columns); same(set.columnWidths, [30, 40, 50]);
      same(grow(grow(cards(), 20), 2).columnWidths, [67, 67]); same(grow({ ...grow(grow(cards(), 9), 2), columnWidths: [67, 25] }, 3).columnWidths, [67, 25, 25]);
    },
    'dividing a box or not keeps its size, and the sections come back': () => {
      const turn = (set, dividers) => { const now = { ...set, dividers }; return { ...now, ...relined(now, 'dividers') }; };
      const LOW = { rows: 2, rowDepths: [7.5, 7.5] }; // too small for a section, which is refused, but not made bigger
      for (const start of [cards(), cards({ columns: 4, columnWidths: [30, 40.123456, 50, 60], rows: 2, rowDepths: [20, 73] }), by(plain({ columns: 3 }), 'section'), cards({ columns: 4, columnWidths: Array(4).fill(11.5), ...LOW }), cards({ columnWidths: [40, 40, 50] })]) {
        const one = turn(start, false); same(out(one), out(start)); same(insideOf(boxFrom(one)).sections.length, 1); same(turn(one, true), start);
      }
      same(parted([152], 4, 2), [36.5, 36.5, 36.5, 36.5]); same(parted([60, 40, 40], 3, 2), [56 / 3, 56 / 3, 56 / 3].map(v => Math.round(v * 1e6) / 1e6)); // there is no longer room for what was there
      const tiny = cards({ dividers: false, columns: 4, rows: 2, columnWidths: [52], rowDepths: [17] }), parts = turn(tiny, true); // 60 × 25 mm, which leaves 11.5 × 7.5 for each of 4 by 2
      same(out(tiny), [60, 25, 34]); same(out(parts), [60, 25, 34]); same([parts.columnWidths, parts.rowDepths], [[11.5, 11.5, 11.5, 11.5], [7.5, 7.5]]); same(turn(parts, false), tiny);
      same(faults(parts).map(f => [f.text, f.ids]), [['The columns need a width of at least 12 mm each. Make them bigger under Box dimensions, which makes the box bigger too, or do not divide it.', ['sectionSizes', 'dividers']], ['The rows need a depth of at least 12 mm each. Make them bigger under Box dimensions, which makes the box bigger too, or do not divide it.', ['sectionSizes', 'dividers']]]);
      same(faults(turn(tiny, false)).length, 0); same(faults({ ...parts, columnWidths: Array(4).fill(12), rowDepths: [12, 12] }), []);
      for (const columnWidths of [[4, 5], [5, 67]]) same(faults(cards({ columnWidths })).map(f => [f.ids, f.line]), [[['sectionSizes'], { of: 'columns', at: 0 }]]); // too small undivided as well, or only one of them
      same(parted([10], 6, 2), [0, 0, 0, 0, 0, 0]); same(joined([null, null], 2, 2), [null, null]); same(turn(cards({ divider: NaN }), false).columnWidths, [136]); same(turn(turn(cards({ divider: NaN }), false), true).columnWidths, [67, 67]);
    },
    'settings in this way are complete in themselves': () => {
      const written = { ...defaults, sizeBy: 'section', dividers: false, columnWidths: [93], rowDepths: [67], height: 40, walls: every('plain') }; same([faults(written), out(written)], [[], [101, 75, 44]]);
      for (const { set, name } of PRESETS) { const start = { ...defaults, ...set, lidText: '' }; same(faults(by(start, 'section')), [], name); near(out(by(start, 'section')), out(start), 1e-9, name); }
    },
    'the limits are those of the outside': () => {
      // On the inside they are rounded to the whole mm, so one that is just past them is allowed there. It is refused with a way out once it is measured otherwise, and by section as on the outside.
      for (const [changes, id, id2, way] of [[{ width: 392, wall: 4.2 }, 'width', 'sectionSizes', /columns smaller/], [{ depth: 13, dividers: false, wall: 3.1 }, 'depth', 'sectionSizes', /Choose a depth from 13\.8/], [{ height: 396, floor: 4.2 }, 'height', 'height', /from 7\.8 to 395\.8/]]) {
        const start = plain({ sizeBy: 'inside', width: 152, depth: 72, height: 96, ...changes }); same(faults(start), []);
        const [first] = faults(by(start, 'section')); same(first.ids[0], id2); ok(way.test(first.text), first.text); same(faults(by(start, 'outside')).map(f => f.ids[0]), [id]); same(faults(by(by(start, 'section'), 'inside')), []);
      }
      const height = SETTINGS.find(s => s.name === 'height'); same(limitsOf(cards(), height), [8, 396]); same(limitsOf(cards({ lid: true }), height), [5, 393]); near(limitsOf(cards({ floor: 4.2 }), height), [7.8, 395.8], 1e-9, 'by section'); same(limitsOf(cards({ sizeBy: 'inside', floor: 4.2 }), height), [7, 396]);
    },
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
