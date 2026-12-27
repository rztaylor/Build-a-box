// The checks of the rules on finger cutouts and holes in the floor, run by check-rules.mjs, which
// gives them the maker's own functions and the boxes to try.
import { deepStrictEqual as same, ok, match } from 'node:assert';

export const openingTests = ({
  faults, plain, first, fine, by, styleNeeds, lidNeeds, sides, every, cutoutBars, PRESETS, defaults, holeBars,
}) => ({
  'every way out of a cutout that leaves too little wall clears it, and only those are offered': () => {
    const seen = new Set(), ABOUT = /^(The cutout in|\d+ cutouts leave)/, find = set => faults(set).find(f => ABOUT.test(f.text));
    for (const sizeBy of ['outside', 'inside']) for (const lid of [false, true]) for (const columns of [1, 3, 5, 9]) for (const rows of [1, 4]) for (const height of [22, 60, 395]) for (const raise of [0, 30]) for (const more of [{}, { fullDividers: false, dividerHeight: 15 }, { columnWidths: [24, null] }]) for (const [cutoutWidth, cutoutDepth] of [[25, 20], [70, 5], [11, 300]]) {
      const set = plain({ dividers: true, sizeBy, lid, columns, rows, height, raise, cutoutWidth, cutoutDepth, cutouts: ['front0', 'x0,0', 'y0,0', ...lid ? [] : ['left1']], ...more });
      if (faults(set)[0]?.line?.of !== 'edges') continue;
      const [fault] = faults(set), beside = /each side/.test(fault.text), about = beside ? /each side/ : /above the floor/, clears = changes => !faults({ ...set, ...changes }).some(f => about.test(f.text)), note = JSON.stringify([sizeBy, lid, columns, rows, height, raise, more, cutoutWidth, fault]);
      const one = (id, words, less) => { const v = Number(words.exec(fault.text)?.[1]); same(v > 0, fault.ids.includes(id), note); if (v > 0) { seen.add(id); ok(clears({ [id]: v }), note); ok(!clears({ [id]: v + less }), note); } };
      one('cutoutWidth', /cutouts ([\d.]+) mm wide/, 0.2); one('cutoutDepth', /cutouts ([\d.]+) mm deep/, 0.2); one('dividerHeight', /dividers ([\d.]+) mm high/, -0.05); one('height', /a height of ([\d.]+) mm/, -0.05); one('width', /a width of ([\d.]+) mm/, -1); one('depth', /a depth of ([\d.]+) mm/, -1);
      same(/raise the front row less/.test(fault.text), fault.ids.includes('raise'), note); if (fault.ids.includes('raise')) { seen.add('raise'); ok(clears({ raise: 0 }), note); }
      for (const [id, word] of [['columns', 'column'], ['rows', 'row']]) { const use = new RegExp(` use (\\w+) ${word}`, 'i').exec(fault.text)?.[1]; same(!!use, fault.ids.includes(id), note); if (use) { seen.add(id); ok(clears({ [id]: use === 'fewer' ? set[id] - 1 : Number(use) }), note); } }
      same(fault.ids.at(-1), 'plan'); ok(clears({ cutouts: set.cutouts.filter(id => !fault.line.at.includes(id)) }), note); ok(/(^|or |\. )take (this one|these) off\.$/i.test(fault.text), note);
    }
    same([...seen].sort(), ['columns', 'cutoutDepth', 'cutoutWidth', 'depth', 'dividerHeight', 'height', 'raise', 'rows', 'width']);
  },
  'by section, a cutout or hole that is too wide points at the sizes of the columns and rows, and never at those of the box': () => {
    for (const { list: having, width: across, of, columns, rows } of [{ list: 'cutouts', width: 'cutoutWidth', of: 'edges', columns: ['front0', 'y0,0', 'front2'], rows: ['x0,0', 'x0,1'] }, { list: 'floorHoles', width: 'floorHoleWidth', of: 'sections', columns: ['s0,0', 's2,0'], rows: ['s0,0', 's0,1'] }]) {
      const seen = new Set(), LISTS = [[20], [60], [30.99], [31], [20, 67], [67, 20], [30, 20, 25], [12, 12, 12, 12], [383], [20, 370], [12, 12, 350, 12]];
      for (const wall of [3, 3.15]) for (const lid of [false, true]) for (const list of LISTS) for (const [count, sizes, at] of [['columns', 'columnWidths', columns], ['rows', 'rowDepths', rows]]) for (const mergedSections of [[], [[0, 0, 2, 1]]]) for (const width of [25, 80]) for (const dividers of [true, false]) {
        const set = plain(by({ columns: 2, rows: 2, columnWidths: [120, 120], rowDepths: [120, 120], wall, lid, mergedSections, [across]: width, dividers, [count]: list.length, [sizes]: list, [having]: dividers ? at : at.slice(0, 1), height: 60 })), [fault] = faults(set);
        if (fault?.line?.of !== of) continue;
        const { text, ids } = fault, note = JSON.stringify([wall, lid, sizes, list, mergedSections, width, dividers, fault]), changed = changes => !first({ ...set, ...changes }), offered = /under Box dimensions/.test(text);
        ok(!/the box a (width|depth)|use (\w+) (column|row)/i.test(text), note); ok(!ids.some(id => ['width', 'depth', 'columns', 'rows'].includes(id)), note); same(ids.includes('sectionSizes'), offered, note);
        const [, one, i, v, wide] = /make (column|row|the front row|the sections?) ?(\d+)? ?at least ([\d.]+) mm (wide|deep)/i.exec(text) || [];
        if (v) {
          const [name, n] = [wide === 'wide' ? 'columnWidths' : 'rowDepths', (i || 1) - 1], put = v => ({ [name]: set[name].map((old, k) => k === n ? v : old) });
          ok(changed(put(Number(v))), note); ok(!changed(put(v - 0.05)), note); seen.add(one);
        } else { const some = Array.from({ length: 80 }, (_, k) => k + 1).some(k => ['columnWidths', 'rowDepths'].some(name => changed({ [name]: set[name].map(v => Math.max(v, 12 + k)) }))); if (some) ok(offered, note); if (offered) seen.add(/make the columns wider/i.test(text) ? 'columns' : 'rows'); else seen.add('none'); }
      }
      same([...seen].sort(), ['column', 'columns', 'none', 'row', 'rows', 'the front row', 'the section', 'the sections'], having);
    }
    const low = plain(by({ floor: 1.35, height: 21, cutouts: ['front0'] })); match(first(low).text, /Make cutouts 18 mm deep or less, give the box a height of 23 mm inside, or take/); fine({ ...low, height: 23 });
    fine(plain(by({ columnWidths: [31, 31], cutouts: ['front0', 'front1'] }))); same(first(plain(by({ columnWidths: [100 / 3, 100 / 3], cutouts: ['front0'] }))), undefined);
    match(first(plain(by({ lid: true, cutouts: ['left0'] }))).text, /or do without the lid\./);
  },
  'by section, a column just wide enough for a cutout is, also beside columns that are thirds': () => {
    const fault = set => first(plain(by({ rowDepths: [82], ...set }))), third = 128 / 3; let wider = 0;
    fine(plain(by({ columns: 3, columnWidths: [42.666667, 42.666667, 31], rowDepths: [82], cutouts: ['back2'] }))); match(fault({ columns: 3, columnWidths: [42.666667, 42.666667, 30.99], cutouts: ['back2'] }).text, /^The cutout in the back wall at column 3 /);
    for (const count of [2, 3, 4, 6, 7, 9]) for (const size of [third, 100 / 7, 41 / 3, 200 / 9]) for (const at of [0, count - 1]) for (const cutoutWidth of [25, 31.3]) {
      const least = cutoutWidth + 6, columnWidths = Array(count).fill(Math.round(size * 1e6) / 1e6), put = v => ({ columns: count, columnWidths: columnWidths.map((old, i) => i === at ? v : old), cutoutWidth, cutouts: [`back${at}`] }), note = JSON.stringify([count, size, at, cutoutWidth]);
      if ([20, least].some(v => faults(plain(by({ rowDepths: [82], ...put(v), cutouts: [] }))).length)) continue; // too small or big a box without one
      same(fault(put(least)), undefined, note); const { text } = fault(put(20)); ok(text.includes(`make column ${at + 1} at least ${least} mm wide under Box dimensions`), note + text); wider++;
    }
    ok(wider > 40, `${wider}`);
  },
  'by section, one just big enough for a hole is, also beside columns or rows that are thirds': () => {
    let wider = 0;
    for (const [count, list, one, name, id] of [['columns', 'columnWidths', 'rowDepths', at => `column ${at + 1} at least 31 mm wide`, at => `s${at},0`], ['rows', 'rowDepths', 'columnWidths', at => `${at ? `row ${at + 1}` : 'the front row'} at least 31 mm deep`, at => `s0,${at}`]]) {
      for (const lines of [2, 3, 4, 6, 7, 9]) for (const size of [128 / 3, 100 / 7, 41 / 3, 200 / 9]) for (const at of [0, lines - 1]) {
        const thirds = Array(lines).fill(Math.round(size * 1e6) / 1e6), put = v => plain(by({ columns: 1, rows: 1, [one]: [82], [count]: lines, [list]: thirds.map((old, i) => i === at ? v : old), floorHoleWidth: 25, floorHoles: [id(at)] })), note = JSON.stringify([count, lines, size, at]);
        if ([20, 31].some(v => faults({ ...put(v), floorHoles: [] }).length)) continue; // too small or big a box without one
        fine(put(31)); ok(first(put(30.99)), note); const { text } = first(put(20)); ok(text.includes(`make ${name(at)} under Box dimensions`), note + text); wider++;
      }
    }
    ok(wider > 40, `${wider}`);
  },
  'a cutout that leaves just enough is allowed, and one that is not in use does not matter': () => {
    fine(plain({ width: 50, wall: 4, cutoutWidth: 36, cutouts: ['front0'] })); ok(first(plain({ width: 50, wall: 4, cutoutWidth: 36.1, cutouts: ['front0'] })));
    fine(plain({ height: 27, cutouts: ['front0', 'left0'] })); ok(first(plain({ height: 26.9, cutouts: ['front0'] })));
    const all = ['front0', 'right0', 'back0', 'left0']; fine(plain({ cutouts: all })); fine(plain({ lid: true, cutouts: ['front0'] }));
    const wide = { cutoutWidth: 300, cutoutDepth: 300 }; fine(plain({ ...wide, walls: every('plate'), cutouts: all })); fine(plain({ ...wide, cutouts: ['x0,0', 'front3', 'left1'] })); fine(plain(wide)); // under frames, not there, and none at all
    fine(plain({ lid: true, walls: every('plate'), cutouts: all })); // nor does the lid mind those
    same([lidNeeds(plain({ cutouts: ['left0'] })), styleNeeds(plain({ cutouts: ['left0'], cutoutDepth: 99 }), sides, 'dots')], ['', '']); // a clash is put right afterwards
  },
  'doing without the lid is offered for a cutout in its rim only if the box can be made then': () => {
    const seen = { true: 0, false: 0 };
    for (const sizeBy of ['outside', 'inside', 'section']) for (const height of [22, 24, 30, 60]) for (const columns of [1, 5]) for (const raise of [0, 10]) for (const cutoutWidth of [25, 60, 90]) for (const cutoutDepth of [5, 20, 55]) for (const at of [['left0'], ['back0', 'front0'], ['right1', 'x0,0']]) for (const style of ['plain', 'dots']) {
      const set = plain({ dividers: true, lid: true, sizeBy, columnWidths: sizeBy === 'section' ? Array(columns).fill(150 / columns) : [], rowDepths: sizeBy === 'section' ? [40, 40] : [], height, columns, raise, cutoutWidth, cutoutDepth, cutouts: at, walls: every(style) }), [fault] = faults(set);
      if (!/hold/.test(fault?.text)) continue;
      const without = !first({ ...set, lid: false }), note = JSON.stringify([sizeBy, height, columns, raise, cutoutWidth, cutoutDepth, at, style, fault]); seen[without]++;
      same([/do without the lid/.test(fault.text), fault.ids.includes('lid')], [without, without], note); match(fault.text, /Take (it|them) off/); same(fault.ids.at(-1), 'plan');
      ok(!faults({ ...set, cutouts: at.filter(id => !fault.line.at.includes(id)) }).some(f => /hold/.test(f.text)), note);
    }
    ok(seen.true > 50 && seen.false > 50, JSON.stringify(seen));
  },
  'an edge that can have no cutout says why': () => {
    const inside = plain({ dividers: true, lid: true, walls: { ...every('plain'), left: 'plate' } }), why = (id, set = inside) => cutoutBars(set)[id];
    same([why('front0'), why('x0,0'), why('y1,0'), why('left1', { ...inside, walls: every('dots'), lid: false })], Array(4).fill(undefined));
    match(why('left1'), /has a faceplate.*frame.*Outer walls\.$/); match(why('back2'), /^This wall holds the lid.* do without the lid\. You can have one in the front wall or any divider\.$/); match(why('back0', plain({ lid: true, walls: { ...every('plain'), front: 'plate' } })), /do without the lid\.$/);
  },
  'every way out of a hole that is too large clears it, and only those are offered': () => {
    const seen = new Set(), ABOUT = /^(The hole|\d+ holes leave)/;
    for (const sizeBy of ['outside', 'inside']) for (const columns of [1, 3, 5, 9]) for (const rows of [1, 2, 4]) for (const raise of [0, 20]) for (const more of [{}, { columnWidths: [24, null] }, { mergedSections: [[0, 0, 1, 2]] }]) for (const floorHoleWidth of [15, 25, 70, 300]) for (const floorHoles of [['s0,0'], ['s0,1'], ['s0,1', 's2,0']]) {
      const set = plain({ dividers: true, sizeBy, columns, rows, raise, floorHoleWidth, floorHoles, ...more }), [fault] = faults(set), note = JSON.stringify([sizeBy, columns, rows, raise, more, floorHoleWidth, floorHoles, fault]);
      if (!ABOUT.test(fault?.text)) continue;
      same(fault.line.of, 'sections', note); const clears = changes => !faults({ ...set, ...changes }).some(f => ABOUT.test(f.text));
      const one = (id, words, less) => { const v = Number(words.exec(fault.text)?.[1]); same(v > 0, fault.ids.includes(id), note); if (v > 0) { seen.add(id); ok(clears({ [id]: v }), note); ok(!clears({ [id]: v + less }), note); } };
      one('floorHoleWidth', /holes ([\d.]+) mm wide/, 0.2); one('width', /a width of ([\d.]+) mm/, -1); one('depth', /a depth of ([\d.]+) mm/, -1); ok(fault.ids.includes('floorHoleWidth'), note); // a smaller one always does
      for (const [id, word] of [['columns', 'column'], ['rows', 'row']]) { const use = new RegExp(` use (\\w+) ${word}`, 'i').exec(fault.text)?.[1]; same(!!use, fault.ids.includes(id), note); if (use) { seen.add(id); same(faults({ ...set, [id]: use === 'fewer' ? set[id] - 1 : Number(use) }), [], note); } }
      same(fault.ids.at(-1), 'plan'); ok(clears({ floorHoles: floorHoles.filter(id => !fault.line.at.includes(id)) }), note);
    }
    same([...seen].sort(), ['columns', 'depth', 'floorHoleWidth', 'rows', 'width']);
  },
  'a hole that leaves just enough is allowed, in any section, and one that is not in use does not matter': () => {
    fine(plain({ width: 50, wall: 4, floorHoleWidth: 36, floorHoles: ['s0,0'] })); ok(first(plain({ width: 50, wall: 4, floorHoleWidth: 36.1, floorHoles: ['s0,0'] }))); ok(first(plain({ depth: 50, wall: 4, floorHoleWidth: 36.1, floorHoles: ['s0,0'] })));
    fine(plain({ dividers: true, width: 42, depth: 42, sizeBy: 'inside', columns: 2, rows: 2, divider: 18, floorHoleWidth: 6, floorHoles: ['s0,0', 's0,1', 's1,0', 's1,1'] })); // the smallest sections there may be
    fine(plain({ dividers: true, floorHoleWidth: 300, floorHoles: ['s4,0', 's0,2'] })); fine(plain({ dividers: true, floorHoleWidth: 300 })); fine(plain({ dividers: true, raise: 20, floorHoles: ['s0,1'] })); fine(plain({ raise: 20, floorHoles: ['s0,0'] })); // not divided, so not raised
    fine(plain({ dividers: true, raise: 20, mergedSections: [[0, 0, 1, 2]], floorHoles: ['s0,0'] })); // it goes further back, so it is not raised
  },
  'a hole in a section of the Card box works at once, and is as wide as it may be': () => {
    const { set } = PRESETS.find(p => p.id === 'cards'), box = { ...defaults, ...set, floorHoles: ['s0,0', 's0,1'] }; fine(box); ok(first({ ...box, floorHoleWidth: set.floorHoleWidth + 1 }));
  },
  'a raised section says why it can have no hole': () => {
    const bars = changes => holeBars(plain({ dividers: true, ...changes })); same(bars({}), {});
    const raised = bars({ raise: 20, mergedSections: [[0, 0, 1, 2]] }); same(Object.keys(raised), ['s1,0', 's2,0', 's3,0']); match(raised['s1,0'], /raised.* do not raise the front row\.$/);
  },
});
