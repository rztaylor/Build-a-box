// The check of the boxes that start from an item, run by check.mjs: that each section has
// the size worked out by hand below, that what it should hold gets in and out again, and
// that the settings can be made, saved and changed. That the parts are closed solids is
// checked with the other samples.
// It is given the maker's own functions and says what is wrong, if anything.
import { deepStrictEqual as same, ok, match } from 'node:assert';

// Every count of every item.
export const countsOf = ({ least, most }) => Array.from({ length: most - least + 1 }, (_, i) => least + i);

export function checkItems({ ITEMS, itemSettings, itemNote, boxFrom, insideOf, sizes, faults, remeasured, relined, cutoutOn, holesOf, designs, SETTINGS, defaults, OTHER }) {
  const start = (item, count) => ({ ...defaults, ...itemSettings(item, count) }), byId = id => ITEMS.find(item => item.id === id), spaces = set => insideOf(boxFrom(set)).sections.map(s => [s.x1 - s.x0, s.y1 - s.y0].map(v => Math.round(v * 1e6) / 1e6));
  const outside = set => { const { width, depth, height } = boxFrom(set); return [width, depth, height]; }, grid = set => [set.columns, set.rows], each = test => { for (const item of ITEMS) for (const count of countsOf(item)) test(start(item, count), `${count} of ${item.id}`, item, count); };

  // The size of a section: the item and the room it gets, added up here by hand.
  const SECTIONS = {
    cards: [63.5 + 3, 89 + 3, 20], // 54 × 0.3 = 16.2 mm high, and 3 mm, to the whole mm
    sleeved: [66 + 3, 91 + 3, 39], // 60 × 0.6 = 36
    index: [127 + 4, 20 + 10, 50], // 76 high, of which 26 stands out
    pens: [30, 30, 100], // five of 12 mm, one in the middle, take 12 × (1 + √2) = 28.97
    small: [40, 40, 25],
  };
  // How many across and to the back, for every count of the item from its least up.
  const GRIDS = {
    cards: ['1×1', '2×1', '3×1', '2×2', '3×2', '3×2'], sleeved: ['1×1', '2×1', '3×1', '2×2', '3×2', '3×2'],
    sticky: ['1×1', ...Array(11).fill('2×1')], index: ['1×1', '1×2', '1×3', '1×4', '1×5', '1×6'],
    pens: countsOf({ least: 5, most: 60 }).map(n => n <= 20 ? '2×2' : n <= 30 ? '3×2' : n <= 40 ? '4×2' : n <= 45 ? '3×3' : '4×3'),
    small: ['2×1', '3×1', '2×2', '3×2', '3×2', '4×2', '4×2', '3×3', '5×2', '4×3', '4×3', '5×3', '5×3', '5×3', '4×4', '5×4', '5×4', '5×4', '5×4'],
  };

  const tests = {
    'every section is as big as what it holds, with the room it needs': () => {
      each((set, note, item, count) => {
        const [width, depth, height] = item.id === 'sticky' ? [76 + 4, 76 + 4, 10 * (count < 3 ? 1 : Math.ceil(count / 2)) + 3] : SECTIONS[item.id];
        for (const [w, d] of spaces(set)) ok(w === width && d === depth || item.id === 'small' && w === 2 * width + 2 && d === depth, `${note}: ${w} × ${d}`);
        same([sizes(boxFrom(set)).sectionHeight, set.height], [height, height], note);
      });
    },
    'there are as many sections as are needed, laid out as they should be': () => {
      same(Object.keys(GRIDS).sort(), ITEMS.map(item => item.id).sort());
      for (const item of ITEMS) same(countsOf(item).map(n => grid(start(item, n)).join('×')), GRIDS[item.id], item.id);
      const small = byId('small'); for (const n of countsOf(small)) same(spaces(start(small, n)).length, n); // one that is over is merged with its neighbour
      same(start(small, 17).mergedSections, [[3, 0, 2, 1], [3, 1, 2, 1], [3, 2, 2, 1]]);
      const pens = byId('pens'); for (const n of countsOf(pens)) ok(spaces(start(pens, n)).length * 5 >= n, `${n} pens`);
    },
    'the outside is what the sections, dividers, walls and floor come to': () => {
      for (const [id, count, size] of [['cards', 1, [74.5, 100, 24]], ['cards', 2, [66.5 * 2 + 2 + 8, 100, 24]], ['cards', 6, [66.5 * 3 + 4 + 8, 92 * 2 + 2 + 8, 24]], ['sleeved', 6, [219, 198, 43]], ['sticky', 1, [88, 88, 17]], ['sticky', 12, [170, 88, 67]], ['index', 1, [139, 38, 54]], ['index', 6, [139, 198, 54]], ['pens', 20, [70, 70, 104]], ['pens', 60, [134, 102, 104]], ['small', 20, [40 * 5 + 2 * 4 + 8, 40 * 4 + 2 * 3 + 8, 29]]]) same(outside(start(byId(id), count)), size, `${count} of ${id}`);
    },
    'each can be made, fits a bed of 220 mm and does not fall over': () => {
      each((set, note) => {
        same(faults(set), [], note);
        ok(outside(set).every(v => v <= 220), `${note}: ${outside(set)}`); ok(outside(set)[2] <= 1.5 * Math.min(...outside(set).slice(0, 2)), `${note} would fall over`);
      });
    },
    'recesses for feet can be added as they come, clear of every hole': () => {
      each((set, note) => { const fitted = { ...set, recesses: true }; same(faults(fitted), [], note); same(outside(fitted), outside(set), note); });
    },
    'a lid can be added, and it is said if it would not close over the item': () => {
      const least = { index: 76 + 1, pens: 190 + 1 };
      each((set, note, item) => {
        for (const lidDecor of ['none', 'pattern']) same(faults({ ...set, lid: true, lidDecor }), [], note);
        const said = itemNote(item); same(!!said, item.id in least, item.id); if (!said) return;
        ok(said.includes(`the usable height at least ${least[item.id]} mm`), said); const higher = { ...set, lid: true, height: least[item.id] }; same(faults(higher), [], `${note}, higher`); ok(sizes(boxFrom(higher)).sectionHeight >= item.size[2], note); // measured on the outside that height would not do, so the note says which it is
        match(said, /from the floor to the underside of the lid/);
      });
    },
    'a whole deck can be pushed up, and gripped in front': () => {
      for (const id of ['cards', 'sleeved']) for (const count of countsOf(byId(id))) {
        const set = start(byId(id), count), b = boxFrom(set), { sections, edges } = insideOf(b), holes = holesOf(b), cut = edges.map(e => cutoutOn(b, e)).filter(Boolean);
        same(holes.length, sections.length); for (const [, , radius] of holes) ok(radius >= 10 && radius <= 15, 'a finger goes through'); // and the deck still stands on the floor round it
        same(cut.map(c => c.id), ['front0', 'front1', 'front2'].slice(0, set.columns).concat(set.rows > 1 ? ['y0,0', 'y1,0', 'y2,0'].slice(0, set.columns) : []), `${count} of ${id}`); for (const c of cut) ok(c.bottom - b.floor <= 4 && c.width >= 20);
      }
    },
    'the last pad of sticky notes can be reached from the front, whichever pile it is in': () => {
      const item = byId('sticky');
      for (const count of countsOf(item)) { const b = boxFrom(start(item, count)), { sections, edges } = insideOf(b), cut = edges.map(e => cutoutOn(b, e)).filter(Boolean); ok(sections.every(s => s.row === 0)); same(cut.length, sections.length); for (const c of cut) ok(c.side === 'front' && c.bottom < b.floor + 10 && c.width >= 40); }
    },
    'pens stand, index cards stick out, and nothing small gets away': () => {
      each((set, note, { id }) => { if (!['pens', 'index', 'small'].includes(id)) return; same([set.cutouts, set.floorHoles], [[], []], note); });
      ok(start(byId('pens'), 60).height > 190 / 2); const high = start(byId('index'), 1).height; ok(high < 76 - 20 && high > 76 / 2);
    },
    'only the settings of sections, cutouts and holes are set, and plain walls': () => {
      const ALLOWED = ['sizeBy', 'height', 'columns', 'rows', 'columnWidths', 'rowDepths', 'mergedSections', 'cutouts', 'cutoutWidth', 'cutoutDepth', 'floorHoles', 'floorHoleWidth', 'walls'], names = [...SETTINGS.map(s => s.name), ...Object.keys(OTHER)];
      each((set, note, item, count) => { for (const name of Object.keys(itemSettings(item, count))) ok(ALLOWED.includes(name) && names.includes(name), `${note} sets ${name}`); });
    },
    'a design has them as they are, and everything can be changed': () => {
      each((set, note, item, count) => {
        const given = itemSettings(item, count), read = designs.read({ version: 1, name: item.name, set: { ...defaults, ...given } }, OTHER.inks);
        same([read.error, read.notes, read.less], [undefined, [], false], note); for (const name in given) same(read.design.set[name], given[name], `${note}: ${name}`);
        const outer = { ...set, ...remeasured(set, 'outside', insideOf) }; same([faults(outer), outside(outer)], [[], outside(set)], `${note}, measured on the outside`);
        const more = { ...set, columns: set.columns + 1 }; same(faults({ ...more, ...relined(more, 'columns') }), [], `${note}, with another column`);
      });
    },
    'each says what it assumes, and the numbers are those it uses': () => {
      for (const { id, name, assumes, holds, many, first, least, most, size } of ITEMS) {
        for (const text of [name, assumes, holds, many]) ok(text && text === text.trim(), id); ok(first >= least && first <= most && least < most, id); match(assumes, / mm/);
        const said = `${assumes} ${holds}`.match(/\d+(\.\d+)?/g).map(Number); for (const v of { cards: [63.5, 89, 0.3, 54, 3], sleeved: [66, 91, 0.6, 60, 3], sticky: [76, 100, 10, 4], index: [127, 76, 0.2, 4, 10, 100, 26], pens: [10, 190, 2, 30, 90], small: [30, 40, 25] }[id]) ok(said.includes(v), `${id} does not say ${v}`); ok(size.length === 3);
      }
    },
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
