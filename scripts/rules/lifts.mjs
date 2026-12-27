// The checks of the rules on lifting floors, run by check-rules.mjs, which gives them the maker's
// own functions and the boxes to try.
import { deepStrictEqual as same, ok, match } from 'node:assert';

export const liftTests = ({
  faults, insideOf, boxFrom, plain, first, fine, by, RULES, SETTINGS, styleNeeds, styles, lidNeeds, sides,
}) => ({
  'every way out of a lifting floor that does not fit clears it, in every way of measuring, and is offered if it would': () => {
    const seen = new Set(), ABOUT = /(lifting floors?\b.*(does|do) not fit|^The tabs of|could slip over)/, kindOf = text => /slip/.test(text) ? 'loose' : /^The tabs/.test(text) ? 'low' : 'tight', SIDES = { 'on the left': ['left'], 'on the right': ['right'], 'in front': ['front'], behind: ['back'], 'on the left and right': ['left', 'right'], 'in front and behind': ['front', 'back'] };
    const START = { outside: {}, inside: {}, section: { columnWidths: [40, 40, 40], rowDepths: [30, 45] } };
    for (const sizeBy of ['outside', 'inside', 'section']) for (const lid of [false, true]) for (const columns of [1, 2, 3]) for (const rows of [1, 2]) for (const [height, raise, dividerHeight] of [[100, 0, null], [100, 0, 4], [17, 0, null], [60, 50, null], [60, 30, 32]]) for (const more of [{}, { cutouts: ['front0'] }, { wall: 5, gap: 0.6 }, ...columns > 1 && rows > 1 ? [{ mergedSections: [[0, 0, 1, 2]] }, { mergedSections: [[0, 0, 2, 1]] }] : []]) for (const liftingFloors of [['s0,0'], ['s0,0', 's1,0'], ['s1,1']]) {
      const set = plain({ dividers: true, sizeBy, lid, width: 110, depth: 60, columns, rows, height, raise, ...dividerHeight ? { fullDividers: false, dividerHeight } : {}, liftingFloors, ...START[sizeBy], ...more }), found = faults(set), fault = found.find(f => f.line?.list === 'liftingFloors'), note = JSON.stringify([sizeBy, lid, columns, rows, height, raise, dividerHeight, more, liftingFloors, fault]);
      if (!fault) continue;
      const { text, ids } = fault, others = set => faults({ ...set, liftingFloors: [] }).length, whole = changes => clears(changes) && !faults({ ...set, ...changes }).some(f => ABOUT.test(f.text)), clears = changes => { const next = { ...set, ...changes }, left = faults(next).find(f => ABOUT.test(f.text)); return (!left || kindOf(left.text) !== kind) && !others(next); }, kind = kindOf(text);
      ok(ABOUT.test(text), note); same(ids.at(-1), 'plan', note); match(text, /take (this one|these) off\.$/i); ok(!faults({ ...set, liftingFloors: liftingFloors.filter(id => !fault.line.at.includes(id)) }).some(f => f.text === text), note); seen.add(kind);
      if (sizeBy === 'section') ok(!ids.some(id => ['width', 'depth', 'columns', 'rows'].includes(id)) && !/a (width|depth) of/.test(text), note);
      const one = (id, words, less) => { const v = Number(words.exec(text)?.[1]); same(v > 0, ids.includes(id), note); if (v > 0) { seen.add(id); ok(clears({ [id]: v }), note); ok(!clears({ [id]: v - less }), note); } };
      one('height', /a height of ([\d.]+) mm/, 0.05); one('dividerHeight', /at least ([\d.]+) mm high/, 0.05); one('width', /a width of ([\d.]+) mm/, 1); one('depth', /a depth of ([\d.]+) mm/, 1);
      for (const [id, changes, words] of [['raise', { raise: 0 }, /raise the front row less/i], ['lid', { lid: false }, /do without the lid/i]]) { same(words.test(text), ids.includes(id), note); if (ids.includes(id)) { seen.add(id); ok(clears(changes), note); } else if (kind !== 'tight' && set[id]) ok(!whole(changes), note); }
      for (const [id, word] of [['columns', 'column'], ['rows', 'row']]) { const use = new RegExp(` use (\\w+) ${word}`, 'i').exec(text)?.[1]; same(!!use, ids.includes(id), note); if (use) { seen.add(id); ok(clears({ [id]: use === 'fewer' ? set[id] - 1 : Number(use) }), note); } }
      // By section, what is typed under Box dimensions.
      for (const [, name, i, v, wide] of text.matchAll(/make (columns?|rows?|the front row|the sections?|the columns|the rows) ?(\d+)? ?at least ([\d.]+) mm (wide|deep)/gi)) {
        const list = wide === 'wide' ? 'columnWidths' : 'rowDepths', put = v => ({ [list]: set[list].map((old, k) => k === (i || 1) - 1 ? v : old) }); ok(clears(put(Number(v))), note); ok(!clears(put(v - 0.05)), note); seen.add('section');
      }
      // Cutouts, on any edge of the sides that are named. If none are, no single side would do.
      const cut = /finger cutouts? (on the left and right|in front and behind|on the left|on the right|in front|behind)/.exec(text)?.[1], { sections, edges } = insideOf(boxFrom(set)), of = (side, id) => edges.filter(e => ({ left: e.along === 'y' && e.between[1] === id, right: e.along === 'y' && e.between[0] === id, front: e.along === 'x' && e.between[1] === id, back: e.along === 'x' && e.between[0] === id })[side]).map(e => e.id);
      const tried = (sides, pick, does = clears) => does({ cutouts: [...(set.cutouts || []), ...fault.line.at.flatMap(id => sides.map(side => of(side, id).at(pick)))] });
      ok(fault.line.at.every(id => sections.some(s => s.id === id)), note);
      if (cut) { seen.add(cut.includes(' and ') ? 'two cutouts' : 'one cutout'); for (const pick of [0, -1]) ok(tried(SIDES[cut], pick), note); } else if (kind === 'tight') for (const side of ['left', 'right', 'front', 'back']) ok(!tried([side], 0, whole) || !tried([side], -1, whole), note);
    }
    same([...seen].sort(), ['columns', 'depth', 'dividerHeight', 'height', 'lid', 'loose', 'low', 'one cutout', 'raise', 'rows', 'section', 'tight', 'two cutouts', 'width']);
  },
  'a lifting floor that just fits is allowed, and one that is not in use does not matter': () => {
    const lift = changes => plain({ liftingFloors: ['s0,0'], ...changes }); fine(lift({})); fine(lift({ height: 17 })); ok(first(lift({ height: 16.9 }))); fine(lift({ height: 20, lid: true }));
    fine(lift({ width: 57.8, wall: 4, depth: 24, })); ok(first(lift({ width: 57.7, wall: 4, depth: 24 }))); ok(first(lift({ wall: 4, depth: 23.9 }))); // 2 × 15 + 12 mm, two tabs 3.4 thick and the gap, and 15 mm with the gap
    fine(lift({ dividers: true, raise: 20, floorHoles: ['s0,1'], columns: 2 })); fine(lift({ dividers: true, liftingFloors: ['s7,0', 's0,5'] })); // not there now
  },
  'by section, a lifting floor in a column just wide enough fits, also beside columns that are thirds': () => {
    let wider = 0;
    for (const count of [2, 3, 6]) for (const size of [128 / 3, 100 / 7, 200 / 9]) for (const at of [0, count - 1]) {
      const put = v => plain(by({ columns: count, columnWidths: Array(count).fill(Math.round(size * 1e6) / 1e6).map((old, i) => i === at ? v : old), rowDepths: [30], liftingFloors: [`s${at},0`] })), note = JSON.stringify([count, size, at]);
      if (faults({ ...put(20), liftingFloors: [] }).length) continue; // too small a box without one
      const { text } = first(put(20)), least = Number(new RegExp(`make column ${at + 1} at least ([\\d.]+) mm wide`, 'i').exec(text)?.[1]); ok(least > 45, note + text); fine(put(least)); ok(first(put(least - 0.01)), note); wider++;
    }
    ok(wider > 5, `${wider}`);
  },
  'the gap is there to set only if a lifting floor is there': () => {
    const shown = changes => RULES.joins(plain({ dividers: true, liftingFloors: ['s2,0'], ...changes })); same([shown({}), shown({ columns: 2 }), shown({ dividers: false }), shown({ mergedSections: [[1, 0, 2, 1]] }), shown({ dividers: false, liftingFloors: ['s0,0'] })], [true, false, false, false, true]);
    fine(plain({ dividers: true, columns: 2, liftingFloors: ['s2,0'], gap: NaN }));
  },
  'no way out of a lifting floor that does not fit spoils a removable divider, nor the other way round': () => {
    let both = 0;
    for (const looseDividers of [['x0,0'], ['x0,0', 'x1,1'], ['y0,0']]) for (const wall of [1.9, 1.2]) for (const divider of [2, 3]) for (const columns of [2, 3, 4]) for (const dividerHeight of [null, 4]) for (const spareSlots of [false, true]) {
      const set = plain({ dividers: true, wall, divider, columns, width: 120, looseDividers, spareSlots, liftingFloors: ['s0,0'], ...dividerHeight ? { fullDividers: false, dividerHeight } : {} }), [fault] = faults(set); if (!fault) continue;
      const names = { columns: / use (\w+) column/i, rows: / use (\w+) row/i, width: /a width of ([\d.]+)/, depth: /a depth of ([\d.]+)/, dividerHeight: /at least ([\d.]+) mm high/, wall: /outer walls at least ([\d.]+) mm/, divider: /the dividers at least ([\d.]+) mm thick/ }, there = faults(set).map(f => f.line?.list);
      for (const [id, words] of Object.entries(names)) { const v = words.exec(' ' + fault.text)?.[1]; if (!v || !fault.ids.includes(id)) continue; const left = faults({ ...set, [id]: v === 'fewer' ? set[id] - 1 : Number(v) }); both++; ok(left.every(f => there.includes(f.line?.list) && f.line?.list), JSON.stringify([set.looseDividers, wall, divider, columns, dividerHeight, spareSlots, id, fault, left])); }
    }
    ok(both > 40, `${both}`);
  },
  'half typed numbers with lifting floors are refused, and nothing goes on without end': () => {
    const start = Date.now(), numbers = SETTINGS.filter(s => s.type === 'number' && !s.each).map(s => s.name);
    for (const at of [['s0,0'], ['s0,0', 's1,1']]) for (const id of numbers) for (const v of [30, 1000, 1e9, 0, -5, NaN]) for (const more of [{}, { sizeBy: 'inside' }, { looseDividers: ['x0,0'], spareSlots: true }]) {
      const found = faults(plain({ dividers: true, liftingFloors: at, lid: true, fullDividers: false, dividerHeight: 30, ...more, [id]: v })); if (['gap', 'width', 'height'].includes(id)) ok(found.length, `${id} ${v}`);
    }
    ok(Date.now() - start < 3000, `it took ${Date.now() - start} ms`);
  },
  'a box with many sections says at once what is wrong, with slots and lifting floors that both do not fit': () => {
    const every = Array.from({ length: 400 }, (_, i) => `s${i % 20},${Math.floor(i / 20)}`), set = plain({ dividers: true, columns: 20, rows: 20, width: 400, depth: 400, wall: 3, divider: 1, gap: 1, lid: true, looseDividers: ['x0,0', 'x1,1'], spareSlots: true, cutouts: ['left0'], liftingFloors: every });
    const start = Date.now(), found = faults(set), took = Date.now() - start; ok(took < 1500, `it took ${took} ms`); same(found.map(f => f.line?.list).filter(Boolean), ['cutouts', 'liftingFloors', 'looseDividers']);
    const next = Date.now(); for (const style of styles) styleNeeds(set, ['front'], style); ok(Date.now() - next < 1500, `the wall styles took ${Date.now() - next} ms`); // as the page asks for each
  },
  'a lifting floor refuses no wall style, and the lid says what height it needs': () => {
    same(lidNeeds(plain({ height: 18, liftingFloors: ['s0,0'] })), 'a height of 20 mm'); same(lidNeeds(plain({ height: 20, liftingFloors: ['s0,0'] })), '');
    const small = plain({ dividers: true, liftingFloors: ['s0,0'] }); ok(first(small)); same([lidNeeds(small), styleNeeds(small, sides, 'dots')], ['', '']); // it is refused as it is
  },
});
