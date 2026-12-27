// The checks of the rules on the lid: its pull, its text, and the pattern or picture on it, run by
// check-rules.mjs, which gives them the maker's own functions and the boxes to try.
import { deepStrictEqual as same, ok, match } from 'node:assert';

export const lidTests = ({
  faults, plain, lidNeeds, first, fine, insideOf, remeasured, by, words, styleNeeds, sides, styles, every,
  boxFrom,
}) => ({
  'another pull is offered for text that is too big only if the text would then fit': () => {
    const NAMES = { ridge: /the rounded ridge/, scoop: /scoop/, notch: /notch/, none: /no pull/ };
    for (const lidPull in NAMES) for (const depth of [30, 38, 50, 60]) for (const [width, height] of [[30, 3], [30, 8], [30, 13], [30, 23], [30, 26], [30, 60], [200, 8]]) {
      const set = plain({ lid: true, depth, lidText: 'HI', lidPull }), [fault] = faults(set, { width, height });
      if (!fault) continue;
      const fitting = Object.keys(NAMES).filter(pull => !faults({ ...set, lidPull: pull }, { width, height }).length);
      same(Object.keys(NAMES).filter(pull => NAMES[pull].test(fault.text)), fitting, fault.text); same(fault.ids.includes('lidPull'), fitting.length > 0, fault.text);
    }
  },
  'a pull is only checked with a lid, and a lid as thick as it is said to need will do': () => {
    fine(plain({ lidPull: 'scoop', lidThickness: 2 }));
    for (const lidPull of ['scoop', 'notch']) for (const layer of [0.05, 0.12, 0.2, 0.32, 0.45, 0.6]) {
      const set = plain({ lid: true, lidPull, layer, lidThickness: 2 }), thick = Number(/at least ([\d.]+) mm/.exec(faults(set)[0]?.text)?.[1] || 2.4);
      fine({ ...set, lidThickness: thick }); if (faults(set).length) ok(first({ ...set, lidThickness: thick - layer }));
    }
    for (const lidPull of ['ridge', 'none']) fine(plain({ lid: true, lidPull, lidThickness: 2 }));
    fine(plain({ lid: true, lidPull: 'scoop', width: 50, depth: 30, height: 12, gap: 1, floor: 0.6 })); // the smallest lid has room for any
    same(lidNeeds(plain({ lidPull: 'scoop', lidThickness: 2 })), ''); // the lid's own settings put it right
  },
  'what is offered for a pattern the lid has no room for helps on its own, and no less will do': () => {
    const about = f => /one whole repeat/.test(f.text), names = { ridge: /the rounded ridge/, none: /no pull/ }, seen = new Set();
    for (const sizeBy of ['outside', 'inside', 'section']) for (const rows of [1, 2]) for (const lidPull of ['ridge', 'scoop', 'notch', 'none']) for (const gap of [0.1, 0.3, 1]) for (const width of [50, 70, 160]) for (const depth of [32, 34, 41]) for (const lidPatternSize of [4, 7.5, 12, 24, 80]) {
      const typed = plain({ lid: true, lidDecor: 'pattern', lidPatternLine: 0.8, wall: 3, dividers: rows > 1, columns: 1, rows, lidPull, gap, width, depth, lidPatternSize }), set = { ...typed, ...remeasured(typed, sizeBy, insideOf) };
      const found = faults(set).filter(about), clears = changes => !faults({ ...set, ...changes }).some(about), helps = changes => clears(changes) && !faults({ ...set, ...changes }).length;
      if (!found.length) { fine(set); continue; }
      const [{ ids, text, lid, line }] = found, note = `${text} ${JSON.stringify([sizeBy, rows, lidPull, gap, width, depth, lidPatternSize])}`, size = Number(/repeat ([\d.]+) mm or less/.exec(text)[1]), bySection = sizeBy === 'section';
      ok(size >= 4 && helps({ lidPatternSize: size }) && !clears({ lidPatternSize: size + 0.5 }) && lid, note);
      const deep = bySection ? /section at least ([\d.]+) mm deep under Box dimensions/.exec(text)?.[1] : /depth of ([\d.]+) mm/.exec(text)[1], deeper = more => bySection ? { rowDepths: set.rowDepths.map((v, k) => k ? v : rows > 1 ? v + more : deep - 0 + more) } : { depth: deep - 0 + more };
      if (rows > 1 && bySection) ok(/make the rows deeper under Box dimensions/.test(text) && helps(deeper(24)), note); else ok(helps(deeper(0)) && !clears(deeper(-0.02)), note);
      ok(!bySection || !/ box |depth of|width/.test(text.replace('Box dimensions', '')), note); same(line, bySection ? { of: 'rows' } : undefined, note);
      const pulls = Object.keys(names).filter(pull => pull !== lidPull && clears({ lidPull: pull }));
      same(Object.keys(names).filter(pull => names[pull].test(text)), pulls, text); same(ids, ['lidPatternSize', bySection ? 'sectionSizes' : 'depth', ...pulls.length ? ['lidPull'] : []]);
      seen.add(sizeBy + rows + lidPull + pulls);
    }
    ok(seen.size > 30, [...seen].join(' '));
    for (const depth of [30, 160]) same(lidNeeds(plain({ depth, lidDecor: 'pattern', lidPatternSize: 80 })), ''); // the lid's own settings put it right
  },
  'by section, a lid just deep enough for its pattern is, also with rows that are thirds': () => {
    let tried = 0;
    for (const lidPatternSize of [7, 12, 16.5, 80]) for (const lidPull of ['ridge', 'none']) {
      const set = by({ lid: true, lidDecor: 'pattern', lidPatternSize, lidPull, wall: 3, divider: 0.8, columns: 1, columnWidths: [44], rows: 1, rowDepths: [24] }), said = /at least ([\d.]+) mm deep/.exec(first(plain(set))?.text); if (!said) continue;
      const each = Math.floor((said[1] - 1.6) / 3 * 1e6) / 1e6; // to a millionth, as the page keeps them
      same(faults(plain({ ...set, rows: 3, rowDepths: [each, each, each] })).filter(f => /repeat/.test(f.text)), [], `three of ${each} mm`); tried++;
    }
    ok(tried > 3, `only ${tried} were too shallow`);
  },
  'a deeper box for the pattern on the lid is only offered if the trays still fit, or did not before': () => {
    const lid = changes => first(plain({ width: 70, depth: 38, height: 60, wall: 3, lid: true, lidDecor: 'pattern', lidPatternSize: 24, lidPull: 'scoop', tray: true, ...changes })), rows = trayRowDepths => ({ stack: [{}, { trayColumns: 1, trayRows: 2, trayRowDepths }] });
    const room = /^The lid has no room for one whole repeat of its pattern\. /, deeper = { ids: ['lidPatternSize', 'depth', 'lidPull'], end: / 12\.5 mm or less, give the box a depth of 49\.1 mm, or choose no pull\.$/ }, not = { ids: ['lidPatternSize', 'lidPull'], end: / 12\.5 mm or less, or choose no pull\.$/ };
    for (const [sizes, { ids, end }] of [[[13.3, null], deeper], [[13.3, 13.3], not], [[13, 13], deeper]]) { const fault = lid(rows(sizes)); match(fault.text, room); match(fault.text, end); same(fault.ids, ids); } // the last do not fill the tray now, and have a reason of their own
    for (const [sizes, offered] of [[[13.3, null], true], [[13.3, 13.3], false]]) { // the same by section
      const { text, ids } = first(plain(by({ lid: true, lidDecor: 'pattern', lidPatternSize: 24, lidPull: 'scoop', wall: 3, columns: 1, columnWidths: [64], rows: 1, rowDepths: [32], tray: true, ...rows(sizes) }))); match(text, room); same([/section at least 43\.1 mm deep/.test(text), ids.includes('sectionSizes')], [offered, offered], text);
    }
  },
  'no way out for a tray leaves too little room for the pattern on the lid': () => {
    const short = changes => first(plain({ width: 90, depth: 50, height: 60, wall: 3, lid: true, lidPatternSize: 24, lidPull: 'scoop', tray: true, stack: [{ trayColumns: 1, trayRows: 2, trayRowDepths: [15, 15] }], ...changes }));
    const plainLid = short({}), patterned = short({ lidDecor: 'pattern' }); match(plainLid.text, /^The rows of the tray .* give the box a depth of 41\.4 mm/); ok(plainLid.ids.includes('depth')); // where the lid would have too little
    match(patterned.text, /^The rows of the tray .* Leave one empty to take the rest or do without the tray\.$/); ok(!patterned.ids.includes('depth')); match(short({ lidDecor: 'pattern', lidPull: 'none' }).text, /a depth of 41\.4 mm/);
  },
  'by section, text that a pull leaves no room for asks for deeper rows, and never for a deeper box': () => {
    for (const [rowDepths, what] of [[[30], 'section'], [[14, 14], 'rows']]) {
      const set = plain(by({ lid: true, lidPull: 'notch', lidText: 'HI', columns: 1, columnWidths: [92], rows: rowDepths.length, rowDepths })), { text, ids, line } = first(set, words);
      same(text, `With this pull, there is no room for text on the lid. Make the ${what} deeper under Box dimensions, or choose the rounded ridge or no pull.`); same([ids.includes('sectionSizes'), ids.includes('depth'), line], [true, false, { of: 'rows' }]);
    }
  },
  'no way out of a pattern on the lid that does not fit brings another reason': () => {
    const wide = changes => first(plain({ lid: true, lidDecor: 'pattern', ...changes })), small = { width: 50, depth: 30, wall: 3 };
    const lines = wide({ ...small, lidPatternLine: 8.5, lidPull: 'none' }); same([lines.text, lines.ids], ['The lines of the lid’s pattern are too wide for its size. Make them thinner or the pattern bigger.', ['lidPatternLine', 'lidPatternSize']]);
    const thin = wide({ ...small, lidPatternLine: 12 }); same([thin.text, thin.ids], ['The lines of the lid’s pattern are too wide for its size. Make them thinner.', ['lidPatternLine']]); // a bigger pattern has no room
    const both = wide({ ...small, depth: 32, lidPatternLine: 8.4, lidPatternSize: 12, lidPull: 'scoop' }); same([/repeat/.test(both.text.split('. ')[1]), both.ids.includes('depth')], [false, true]); // lines of 8.4 mm need no less than 12 mm
    const nowhere = faults(plain({ ...small, lid: true, lidDecor: 'pattern', gap: 1e9 })).find(f => /repeat/.test(f.text)); same([nowhere.text.split('. ')[1], nowhere.ids], ['Take the pattern off.', ['lidDecor']]); // when nothing else helps
    // Neither is offered a deeper box: it would not be what two set rows come to, or its hole would come too near a recess.
    const rows = wide({ width: 90, depth: 38, wall: 3, dividers: true, columns: 1, rows: 2, rowDepths: [15, 15], lidPull: 'scoop', lidPatternSize: 24 });
    const hole = wide({ width: 50, depth: 35, height: 40, wall: 3, floor: 4, dividers: true, columns: 2, rows: 2, lidPatternSize: 20, recesses: true, recessWidth: 3, recessInset: 15, floorHoles: ['s0,0'], floorHoleWidth: 5 });
    for (const { text, ids } of [rows, hole]) { match(text, /^The lid has no room for one whole repeat of its pattern\. Make the size of one repeat [\d.]+ mm or less, or choose no pull\.$/); same(ids, ['lidPatternSize', 'lidPull']); }
    // Nor if something is wrong already and a deeper box would put another reason in its place:
    // recesses too near each other, then a hole too near one, or set rows that take too much, then too little.
    const swapped = changes => faults(plain({ width: 50, depth: 32, wall: 3, dividers: true, columns: 2, rows: 2, lid: true, lidDecor: 'pattern', lidPatternSize: 24, lidPull: 'scoop', ...changes })).find(f => /^The lid has no room for one whole repeat/.test(f.text));
    const recesses = { height: 60, recesses: true, recessWidth: 3, recessDepth: 1, recessInset: 15 }, near = { ...recesses, floorHoles: ['s0,0'], floorHoleWidth: 5 }, set = { height: 12, wall: 4, columns: 1, rowDepths: [15, 15] };
    for (const [changes, deeper] of [[recesses, true], [near, false], [{ ...set, rowDepths: [15, null] }, true], [set, false]]) { const { text, ids } = swapped(changes); same([/ 6\.5 mm or less/.test(text), /a depth of 49\.1 mm/.test(text), ids.includes('depth')], [true, deeper, deeper], text); }
  },
  'senseless numbers with a pattern or a picture on the lid are refused, and nothing goes on without end': () => {
    const from = Date.now(), ODD = [NaN, -1e9, -5, 0, 1e-9, 1e9, Infinity];
    for (const name of ['lidPatternSize', 'lidPatternLine', 'depth', 'gap', 'wall', 'layer']) for (const v of ODD) for (const more of [{}, { sizeBy: 'section', columnWidths: [40], rowDepths: [12] }, { sizeBy: 'section', columnWidths: [40], rowDepths: [v] }]) for (const [lidDecor, lidPatternSize] of [['pattern', 12], ['pattern', 80], ['picture', 12]]) ok(Array.isArray(faults(plain({ width: 50, depth: 30, lid: true, lidDecor, lidPatternSize, ...more, [name]: v }))));
    ok(Date.now() - from < 5000, `it took ${Date.now() - from} ms`);
  },
  'what a wall style or a lid needs is the same with a pattern or a picture on the lid that does not fit': () => {
    const small = plain({ height: 14, width: 60, depth: 28, lid: true }), all = [{ lidDecor: 'pattern', lidPatternSize: 80, lidPatternLine: 80 }, { lidDecor: 'picture', lidText: 'HI', lidTextStyle: 'inset', lidTextDepth: 2.8 }];
    ok(lidNeeds(small)); for (const bad of all) same(lidNeeds({ ...small, ...bad }), lidNeeds(small)); for (const bad of all) for (const style of styles) same(styleNeeds({ ...small, ...bad }, sides, style), styleNeeds(small, sides, style), style);
  },
  'what is offered for a lid too small for its picture helps on its own, and no less will do': () => {
    const names = { ridge: /the rounded ridge/, none: /no pull/ }, clears = set => !faults(set).length;
    for (const sizeBy of ['outside', 'inside']) for (const lidPull of ['ridge', 'scoop', 'notch', 'none']) for (const gap of [0.1, 1]) for (const front of ['plain', 'plate']) for (const depth of [30, 33, 49, 68]) {
      const set = plain({ lid: true, lidDecor: 'picture', wall: 3, sizeBy, lidPull, gap, width: 50, frame: 9, walls: { ...every('plain'), front }, depth: depth - (sizeBy === 'inside' ? 6 : 0) }), [fault] = faults(set);
      if (!fault) continue;
      const { ids, text, lid } = fault, deep = Number(/depth of ([\d.]+) mm/.exec(text)[1]), pulls = Object.keys(names).filter(pull => pull !== lidPull && clears({ ...set, lidPull: pull }));
      ok(clears({ ...set, depth: deep }) && !clears({ ...set, depth: deep - 0.02 }) && clears({ ...set, lidDecor: 'none' }) && lid, text);
      same(Object.keys(names).filter(pull => names[pull].test(text)), pulls, text); same(ids, ['lidDecor', 'depth', ...pulls.length ? ['lidPull'] : []]);
    }
    same(lidNeeds(plain({ depth: 30, lidDecor: 'picture' })), ''); // the lid's own settings put it right
  },
  'by section, a lid too small for its picture asks for deeper rows, never for a deeper box, and no less will do': () => {
    const what = { 1: 'the section', 2: 'the rows' }, clears = set => !faults(set).length; let tried = 0;
    for (const rowDepths of [[24], [40], [12, 12], [20, 21]]) for (const lidPull of ['ridge', 'scoop', 'none']) {
      const set = plain(by({ lid: true, lidDecor: 'picture', lidPull, wall: 3, columns: 1, columnWidths: [60], rows: rowDepths.length, rowDepths })), [fault] = faults(set); if (!fault) continue;
      const { ids, text, line } = fault, said = /at least ([\d.]+) mm deep/.exec(text), pull = lidPull !== 'none' && clears({ ...set, lidPull: 'none' }), about = `${rowDepths} ${lidPull}: ${text}`; tried++;
      match(text, new RegExp(`20 mm\\. Make ${what[rowDepths.length]} .*under Box dimensions, .*or take the picture off\\.$`)); same([line, ids.slice(0, 2), ids.includes('depth'), /no pull/.test(text)], [{ of: 'rows' }, ['lidDecor', 'sectionSizes'], false, pull], about);
      if (said) ok(clears({ ...set, rowDepths: [Number(said[1])] }) && !clears({ ...set, rowDepths: [said[1] - 0.02] }), about);
      else ok(clears({ ...set, rowDepths: rowDepths.map(v => v + 30) }), about);
    }
    ok(tried > 6, `only ${tried} were too shallow`);
  },
  'to take the picture off the lid is not offered while text would come back, unless nothing else helps': () => {
    const small = { lid: true, lidDecor: 'picture', depth: 30, wall: 3, width: 50 }, [kept] = faults(plain({ ...small, lidText: 'HI' })); match(kept.text, /Give the box a depth of 47\.1 mm\.$/); same(kept.ids, ['depth']);
    const nowhere = faults(plain({ ...small, lidText: 'HI', gap: 1e9 })).find(f => /for a picture/.test(f.text)); same([nowhere.text.split('mm. ')[1], nowhere.ids], ['Take the picture off.', ['lidDecor']]);
  },
  'no way out of a lid too small for its picture brings another reason': () => {
    // A recess that is 5 mm from a hole in the floor would come too near it in a deeper box, or the box is as deep as it can be measured.
    const tries = [{ recesses: true, floorHoles: ['s0,0'] }, { recesses: true, rows: 2, dividers: true, columns: 2, floorHoles: ['s0,0', 's1,1'] }, { dividers: true, columns: 2, rows: 1, looseDividers: ['x1,0'] }, { dividers: true, rows: 2, columns: 1, rowDepths: [12, null] }, { dividers: true, columns: 1, rows: 2, rowDepths: [12, 10] }, { liftingFloors: ['s0,0'], cutouts: ['front0'] }];
    let offered = 0;
    for (const more of tries) for (const depth of [30, 32, 36, 44]) for (const lidPull of ['ridge', 'notch', 'none']) for (const wall of [3, 4]) {
      const set = plain({ lid: true, lidDecor: 'picture', width: 60, height: 60, wall, lidPull, depth, ...more }), before = faults(set).map(f => f.text.split('. ')[0].replace(/[\d.]+/g, '')), fault = faults(set).find(f => /for a picture/.test(f.text)); if (!fault) continue;
      const deep = /depth of ([\d.]+) mm/.exec(fault.text), ways = [deep && { depth: Number(deep[1]) }, /no pull/.test(fault.text) && { lidPull: 'none' }, /rounded ridge/.test(fault.text) && { lidPull: 'ridge' }, { lidDecor: 'none' }].filter(Boolean);
      for (const way of ways) { offered++; const after = faults({ ...set, ...way }).map(f => f.text.split('. ')[0].replace(/[\d.]+/g, '')); same(after.filter(why => !before.includes(why) || /for a picture/.test(why)), [], `${JSON.stringify([more, depth, lidPull, wall, way])}`); }
    }
    ok(offered > 60, `only ${offered} ways out`);
    // Recesses that are too near each other now, and in a deeper box one that is too near a hole.
    const swapped = changes => faults(plain({ width: 50, depth: 32, height: 60, wall: 3, dividers: true, columns: 2, rows: 2, lid: true, lidDecor: 'picture', recesses: true, recessWidth: 3, recessDepth: 1, recessInset: 15, ...changes })), pictured = list => list.find(f => /for a picture/.test(f.text));
    for (const [changes, deeper] of [[{}, true], [{ floorHoles: ['s0,0'], floorHoleWidth: 5 }, false]]) { const all = swapped(changes), { text, ids } = pictured(all); same([all.some(f => /of each other/.test(f.text)), /a depth of 47\.1 mm/.test(text), ids.includes('depth')], [true, deeper, deeper], text); }
  },
  'a deeper box for the picture on the lid is only offered if the trays still fit, or did not before': () => {
    const set = { lid: true, lidDecor: 'picture', lidPull: 'scoop', wall: 3, tray: true }, rows = trayRowDepths => ({ stack: [{}, { trayColumns: 1, trayRows: 2, trayRowDepths }] }), found = changes => first(plain({ ...set, ...changes }));
    const say = way => `From front to back, the lid has 4.9 mm for a picture, which needs 20 mm. ${way ? `${way}, choose` : 'Choose'} no pull, or take the picture off.`, deeper = 'Give the box a depth of 53.1 mm';
    for (const [sizes, way] of [[[13.3, null], deeper], [[13.3, 13.3], ''], [[13, 13], deeper]]) { const { text, ids } = found({ width: 70, depth: 38, height: 60, ...rows(sizes) }); same([text, ids], [say(way), ['lidDecor', way && 'depth', 'lidPull'].filter(Boolean)]); } // the last do not fill the tray now, and have a reason of their own
    for (const [sizes, way] of [[[13.3, null], 'Make the section at least 47.1 mm deep under Box dimensions'], [[13.3, 13.3], '']]) { const { text, ids } = found(by({ columns: 1, columnWidths: [64], rowDepths: [32], ...rows(sizes) })); same([text, ids], [say(way), ['lidDecor', way && 'sectionSizes', 'lidPull'].filter(Boolean)]); }
  },
  'no way out for a tray leaves too little room for the picture on the lid': () => {
    const short = changes => first(plain({ width: 90, depth: 55, height: 60, wall: 3, lid: true, lidPull: 'scoop', tray: true, stack: [{ trayColumns: 1, trayRows: 2, trayRowDepths: [15, 15] }], ...changes }));
    const [bare, pictured, open] = [{}, { lidDecor: 'picture' }, { lidDecor: 'picture', lidPull: 'none' }].map(short); for (const { text } of [bare, pictured, open]) match(text, /^The rows of the tray /);
    same([bare, pictured, open].map(({ text, ids }) => [/a depth of 41\.4 mm/.test(text), ids.includes('depth')]), [[true, true], [false, false], [true, true]]); // the scoop leaves too little of a lid that deep
  },
  'a lid with a picture has no text or colour of its own, and those do not count': () => {
    const text = { lidText: 'FAR TOO LONG', lidTextStyle: 'inset', lidTextDepth: 2.8, lidTextSize: 1 }, lid = { lid: true, lidDecor: 'picture' }, long = { width: 300, height: 90 }, box = changes => boxFrom(plain({ ...text, ...lid, ...changes }));
    same(faults(plain({ ...text, ...lid }), long), []); ok(first(plain({ ...text, lid: true }), long));
    same([box().text, box().lidPattern, box({ step: 0.5 }).lidPicture, box({ layer: 0.3 }).lidPicture], [null, null, { step: 0.6 }, { step: 0.9 }]); same([box({ lidDecor: 'none' }).lidPicture, box({ lid: false }).lidPicture], [null, null]);
    fine(plain({ ...lid, thickness: 0 })); // which is only for faceplates
  },
  'the settings of the pattern on the lid are its own, and count only when it has one': () => {
    const odd = { lidPatternLine: 8.5, lidPatternSize: 4 }, lid = { lid: true, lidDecor: 'pattern' };
    for (const changes of [{ lid: true, ...odd }, { lidDecor: 'pattern', ...odd }, { ...lid, lidPattern: 'dots', ...odd }, { ...lid, walls: every('dots'), patternLine: 0.8, patternSize: 4 }]) fine(plain(changes)); // dots have no lines
    const text = { lidText: 'HI', lidThickness: 2, lidTextDepth: 1.4 }, box = changes => boxFrom(plain({ ...text, ...lid, lidPatternDepth: 0.8, ...changes }));
    for (const lidTextStyle of ['raised', 'inset']) { fine(plain({ ...text, ...lid, lidTextStyle })); same([box({ lidTextStyle }).lidPattern.depth, box({ lidTextStyle }).text.depth], [0.8, lidTextStyle === 'inset' ? -0.8 : 0.8]); } // it is not sunk into the lid
    same([box({ lidDecor: 'none' }).lidPattern, box({ lid: false }).lidPattern, box({ layer: 0.3 }).lidPattern.depth], [null, null, 0.9]);
  },
});
