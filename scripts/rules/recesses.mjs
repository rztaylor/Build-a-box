// The checks of the rules on the recesses under the base, run by check-rules.mjs, which gives them
// the maker's own functions and the boxes to try.
import { deepStrictEqual as same, ok, match } from 'node:assert';

export const recessTests = ({
  faults, PRESETS, defaults, plain, first, fine, words, by, limitsOf, SETTINGS, styleNeeds, lidNeeds, sides,
  styles,
}) => ({
  'recesses fit up to the last tenth of a millimetre, on every ready-made box, and are not checked when off': () => {
    const on = changes => plain({ recesses: true, ...changes });
    for (const { name, set } of PRESETS) same(faults({ ...defaults, ...set, recesses: true }, words), [], name);
    fine(on({ recessDepth: 3.1 })); fine(on({ recessInset: 5.95 })); fine(on({ recessInset: 34.45 })); fine(on({ depth: 23, recessInset: 5.95 })); fine(on({ width: 400, depth: 400, floor: 20, recessWidth: 25, recessDepth: 10, recessInset: 100 }));
    fine(on({ height: 12, floor: 2, raise: 3, dividers: true, recessDepth: 1.1 })); ok(first(on({ height: 12, floor: 2, raise: 3, dividers: true, recessDepth: 1.2 }))); // what is raised above the floor does not count
    fine(plain({ recessDepth: 9, recessInset: 100, recessWidth: NaN }));
  },
  'every way out of recesses that do not fit clears it by itself, adds no other fault, and is just enough': () => {
    const about = f => /^The recesses/.test(f.text), seen = new Set(), wide = [{}, { depth: 20, wall: 1 }, { depth: 27 }, { width: 50, depth: 50 }, { dividers: true, depth: 30, columns: 1, rows: 2, rowDepths: [12, 8] }, { dividers: true, depth: 30, wall: 1, columns: 1, rows: 2, rowDepths: [13, 13] }], high = [{}, { height: 12 }, { height: 400, floor: 0.6 }, { height: 14, floor: 6, lid: true }];
    for (const sizeBy of ['outside', 'inside']) for (const [boxes, sizes] of [[wide, [3, 10, 25].flatMap(recessWidth => [3, 6, 8, 12, 45, 100].map(recessInset => ({ recessWidth, recessInset })))], [high, [0.2, 1, 3.5, 10].map(recessDepth => ({ recessDepth }))]]) for (const box of boxes) for (const size of sizes) {
      const set = plain({ recesses: true, sizeBy, ...box, ...size }), all = faults(set), fault = all.find(about), note = JSON.stringify([sizeBy, box, size, fault]);
      if (!fault) continue;
      const left = changes => faults({ ...set, ...changes }), number = pattern => Number(pattern.exec(fault.text)?.[1]);
      const offers = [
        ['recessDepth', number(/at most ([\d.]+) mm deep/), 0.1], ['floor', number(/floor at least ([\d.]+) mm/), -0.1], ['recessWidth', number(/at most ([\d.]+) mm wide/), 0.1],
        ['recessInset', number(/centres at most ([\d.]+) mm/), 0.1], ['recessInset', number(/centres at least ([\d.]+) mm/), -0.1],
      ].filter(([, v]) => v), bigger = Object.fromEntries([...fault.text.matchAll(/a (width|depth) of ([\d.]+) mm/g)].map(([, k, v]) => [k, Number(v)]));
      for (const [id, v, further] of offers) { ok(!left({ [id]: v }).some(about) && left({ [id]: v }).length < all.length, note); ok(left({ [id]: v + further }).some(about), note); seen.add(id + further); }
      for (const k in bigger) { ok(!left(bigger).some(about) && left(bigger).length < all.length, note); ok(left({ ...bigger, [k]: bigger[k] - 0.05 }).some(about), note); seen.add(k); }
      same(fault.ids.at(-1), 'recesses', note); same([...fault.ids].sort(), [...offers.map(([id]) => id), ...Object.keys(bigger), 'recesses'].sort(), note); same(/off\.$/.test(fault.text), fault.ids.length === 1, note);
      if (fault.ids.length === 1) seen.add('off');
    }
    same(seen.size, 8, [...seen].join());
  },
  'every way out of a hole too near a recess clears it by itself, adds no other fault, and is just enough': () => {
    const ABOUT = /^(The hole.*|\d+ holes) would come within 0\.8 mm of a recess/, seen = new Set();
    for (const [name, box] of [['one', { width: 60, depth: 50 }], ['one inside', { sizeBy: 'inside', width: 60.5, depth: 40, wall: 2.4 }], ['many', { dividers: true }], ['many, raised', { dividers: true, raise: 5 }], ['by section', by({ rows: 2, columnWidths: [100 / 3, 30], rowDepths: [30, 24.5] })], ['one by section', by({ dividers: false, columnWidths: [50], rowDepths: [40] })]])
      for (const floorHoleWidth of [5, 18, 28]) for (const recessWidth of [3, 10, 25]) for (const recessInset of [8, 14, 24]) for (const floorHoles of [['s0,0'], ['s0,0', 's1,0', 's0,1']]) {
        const set = plain({ recesses: true, recessWidth, recessInset, floorHoles, floorHoleWidth, ...box }), [fault] = faults(set), note = JSON.stringify([name, floorHoleWidth, recessWidth, recessInset, floorHoles, fault]);
        if (!ABOUT.test(fault?.text)) continue;
        const { text, ids, line } = fault, whole = changes => !faults({ ...set, ...changes }).length, left = floorHoles.filter(id => !line.at.includes(id)), number = words => Number(words.exec(text)?.[1]);
        same([line.of, line.list, ids.at(-2), ids.at(-1)], ['sections', 'floorHoles', 'plan', 'recesses'], note); match(text, /(or t|\. T)ake (that hole|those holes) off\.$/); ok(whole({ floorHoles: left }) && whole({ recesses: false }), note); for (const id of line.at) ok(!whole({ floorHoles: [...left, id] }), note);
        ok(!/ a (width|depth) of|under Box dimensions/.test(text) && !ids.some(id => ['width', 'depth', 'sectionSizes'].includes(id)), note);
        const one = (id, v, least) => { same(v > 0, ids.includes(id), note); if (v > 0) { seen.add(id); ok(whole({ [id]: v }) && !whole({ [id]: v + 0.105 }), note); } else ok(!whole({ [id]: least }), note); };
        one('recessWidth', number(/recesses at most ([\d.]+) mm wide/), 3); one('floorHoleWidth', number(/holes ([\d.]+) mm wide or less/), 5);
        const inset = number(/recesses ([\d.]+) mm from the edges/); same(inset > 0, ids.includes('recessInset'), note); if (inset > 0) { seen.add('recessInset'); ok(whole({ recessInset: inset }), note); }
        const nearer = inset > 0 ? Array.from({ length: Math.round(10 * Math.abs(inset - recessInset)) - 1 }, (_, i) => [recessInset - (i + 1) / 10, recessInset + (i + 1) / 10]).flat() : Array.from({ length: 35 }, (_, i) => 3 + i);
        ok(!nearer.some(v => whole({ recessInset: v })), note);
      }
    same([...seen].sort(), ['floorHoleWidth', 'recessInset', 'recessWidth']);
  },
  'recesses keep clear of a hole just as far as they must, wherever it is, and of none that is not there': () => {
    const near = changes => plain({ recesses: true, width: 60, depth: 50, floorHoles: ['s0,0'], floorHoleWidth: 25, ...changes }), apart = (r, x, y) => Math.hypot(30 - x, 25 - y) - 5.15 - r;
    const just = 2 * (apart(0, 12, 12) - 0.8); fine(near({ recessInset: 12, floorHoleWidth: just - 0.001 })); ok(first(near({ recessInset: 12, floorHoleWidth: just + 0.01 })));
    fine(near({ recessInset: 15, floorHoles: ['s1,0'] })); fine(near({ recessInset: 15, recesses: false }));
    fine(plain({ recesses: true, recessInset: 14, dividers: true, raise: 5, floorHoles: ['s0,1', 's1,1'].slice(1) })); match(first(plain({ recesses: true, recessInset: 14, dividers: true, floorHoleWidth: 25, floorHoles: ['s0,0', 's1,1'] })).text, /^The hole in column 1, front row, would/);
  },
  'the ways out of a hole that is too large do not bring it too near a recess': () => {
    const set = plain({ recesses: true, recessInset: 20, width: 120, depth: 60, dividers: true, columns: 3, rows: 1, floorHoles: ['s1,0'], floorHoleWidth: 34 }), without = first({ ...set, recesses: false });
    match(without.text, /use fewer columns/); ok(!/fewer columns/.test(first(set).text) && first(set).ids.join() !== without.ids.join(), first(set).text);
  },
  'by section, recesses too near each other ask for bigger columns or rows, and never for a size of the box': () => {
    const seen = new Set();
    for (const wall of [0.8, 3.15]) for (const [columnWidths, rowDepths] of [[[100], [16]], [[100 / 3, 100 / 3], [12]], [[60, 60], [12, 12]], [[60, 20.333], [14, 13]], [[48], [18.4]], [[20, 28], [60]]]) for (const recessWidth of [3, 10, 25]) for (const recessInset of [6, 9, 14, 23]) for (const mergedSections of [[], [[0, 0, 2, 1]]]) {
      const set = plain(by({ recesses: true, recessWidth, recessInset, wall, mergedSections, dividers: columnWidths.length * rowDepths.length > 1, columns: columnWidths.length, rows: rowDepths.length, columnWidths, rowDepths })), all = faults(set), fault = all.find(f => /each other/.test(f.text)), note = JSON.stringify([wall, columnWidths, rowDepths, recessWidth, recessInset, fault]);
      if (!fault || all[0] !== fault) continue;
      const { text, ids, line } = fault, [, v, way] = /the sections? at least ([\d.]+) mm (wide|deep) under Box dimensions/.exec(text) || [], more = /the (columns|rows) (wider|deeper) under Box dimensions/.exec(text)?.[1];
      ok(!/ a (width|depth) of/.test(text) && !ids.includes('width') && !ids.includes('depth'), note); same(ids.includes('sectionSizes'), !!(v || more), note); same(line?.of, more || { wide: 'columns', deep: 'rows' }[way], note);
      const list = line?.of === 'columns' ? 'columnWidths' : 'rowDepths', grown = by => faults({ ...set, [list]: set[list].map((size, i) => i ? size : by) }).length === 0;
      if (v) { seen.add(way); ok(grown(Number(v)) && !grown(v - 0.05), note); } if (more) { seen.add(more); ok(grown(60) || grown(100), note); }
      if (!v && !more) seen.add('none');
    }
    ok(['deep', 'rows', 'columns', 'none'].every(k => seen.has(k)), [...seen].join());
  },
  'a thicker floor for the recesses is only offered if lifting floors and removable dividers still fit': () => {
    const deep = changes => first(plain({ recesses: true, floor: 3, recessDepth: 4, ...changes })), both = /4\.9 mm thick/;
    match(deep({ height: 19 }).text, both); match(deep({ height: 19, liftingFloors: ['s0,0'] }).text, both); // 19 less 1, the floor, 2 of plate and 10 of tab leaves 1.1 mm
    const low = deep({ height: 17, liftingFloors: ['s0,0'] }); same(low.text, 'The recesses would leave less than 0.8 mm of floor above them. Make them at most 2.1 mm deep.'); same(low.ids, ['recessDepth', 'recesses']);
    match(deep({ height: 40, dividers: true, looseDividers: ['x0,0'] }).text, both);
  },
  'a thicker floor for the recesses is only offered if the trays still fit, or did not before': () => {
    const deep = changes => first(plain({ recesses: true, floor: 3, recessDepth: 4, tray: true, ...changes })).text, both = /at most 2\.1 mm deep or make the floor at least 4\.9 mm thick/, one = /at most 2\.1 mm deep\.$/;
    match(deep({ height: 27.5 }), both); match(deep({ height: 27.4 }), one); match(deep({ height: 20 }), both); // 4.9 of floor, 21.6 of tray and 1 above it
    match(deep({ height: 45, dividers: true, fullDividers: false, dividerHeight: 17.5, trayRest: 'ledge' }), both); match(deep({ height: 44.9, dividers: true, fullDividers: false, dividerHeight: 17.5, trayRest: 'ledge' }), one);
    const high = plain(by({ recesses: true, floor: 3, recessDepth: 4, tray: true, trayRest: 'ledge', trayDepth: 100, stack: [{}, {}, {}], columnWidths: [60], rowDepths: [60], dividers: false })), [, most] = limitsOf(high, SETTINGS.find(s => s.name === 'height'));
    match(first({ ...high, height: most - 2 }).text, both); match(first({ ...high, height: most - 1.8 }).text, one);
  },
  'no way out for a tray brings a hole too near a recess, and the tray is named if it did': () => {
    const near = changes => plain({ recesses: true, recessInset: 48, depth: 110, dividers: true, columns: 2, rows: 1, floorHoles: ['s0,0'], floorHoleWidth: 6, tray: true, ...changes }); // a ledge moves the hole 1.5 mm
    match(first(near({ recesses: false })).text, /Rest it on a ledge or do without the tray\.$/); match(first(near()).text, /towards every corner\. Do without the tray\.$/); fine(near({ tray: false }));
    match(first(near({ trayRest: 'ledge' })).text, /^The hole in column 1, front row, would .* or take that hole off\. The tray takes some of the room, so you could also do without it \(under Lift-out trays\)\.$/);
  },
  'what a wall style or a lid needs is the same with recesses that do not fit': () => {
    const small = plain({ height: 24, width: 60, depth: 28 }), bad = { recesses: true, recessDepth: 9, recessInset: 27 };
    ok(lidNeeds(small)); same(lidNeeds({ ...small, ...bad }), lidNeeds(small)); for (const style of styles) same(styleNeeds({ ...small, ...bad }, sides, style), styleNeeds(small, sides, style), style);
  },
});
