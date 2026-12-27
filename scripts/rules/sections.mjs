// The checks of the rules on the sizes of columns and rows, run by check-rules.mjs, which gives
// them the maker's own functions and the boxes to try.
import { deepStrictEqual as same, ok, match } from 'node:assert';

export const sectionTests = ({ plain, first, fine, faults, resized, boxFrom, by, every, worded, CASES, styleNeeds, lidNeeds }) => ({
  'sizes of sections that fit are allowed, and those that are not used do not matter': () => {
    const inside = changes => plain({ dividers: true, ...changes });
    for (const changes of [{ columnWidths: [67, null, 12, null] }, { columns: 2, columnWidths: [67, 83] }, { columns: 2, columnWidths: [67, 82.99] }, { columnWidths: [61, 61] }, { columns: 2, columnWidths: [67, null, 5] }, { columns: 1, columnWidths: [5] }, { dividers: false, columnWidths: [5, 5, 5, 5] }]) fine(inside(changes));
    ok(first(inside({ columns: 2, columnWidths: [67, 82.9] }))); ok(first(inside({ columnWidths: [61.1, 61.1] })));
    const merged = { mergedSections: [[0, 0, 4, 1]] }; fine(inside(merged)); ok(first(inside({ ...merged, rowDepths: [5] })));
    match(first(inside({ columns: 1e12, columnWidths: Array(20).fill(30) })).text, /number from 1 to 20/); // while it is typed
  },
  'every way out of sizes that do not fit clears it by itself, and only those are offered': () => {
    const seen = new Set(), LISTS = [[8], [62, 62], [50, 50, 50], [80, 80], [67, 70], [139, 12], [12, 12, 12], [140], [null, 136, 5], [300, 90], [null, null, 118], [12, 12, 12, 12], [60, 60, 60], [130, 12, 12], [12, 12, 130]];
    for (const sizeBy of ['outside', 'inside']) for (const divider of [0.8, 2, 14]) for (const columns of [2, 3, 4, 9]) for (const [sizes, count, size] of [['columnWidths', 'columns', 'width'], ['rowDepths', 'rows', 'depth']]) for (const list of LISTS) {
      const set = plain({ dividers: true, sizeBy, divider, columns: 1, rows: 1, width: 160, depth: 160, [count]: columns, [sizes]: list }), about = f => f.ids[0] === 'plan', [fault] = faults(set).filter(about), note = JSON.stringify([sizeBy, divider, columns, list, fault]);
      if (!fault) continue;
      const clears = changes => !faults({ ...set, ...changes }).some(f => f.ids.includes(size)) && !faults({ ...set, ...changes }).some(about), range = Array.from({ length: 20 }, (_, i) => i + 1);
      const small = fault.line.at !== undefined; ok(clears({ [sizes]: [] }), note); same(fault.ids.includes(count), range.some(n => clears({ [count]: n })), note); same(fault.line.of, count, note); same(fault.ids.includes('divider'), !small && clears({ divider: 0.8 }), note);
      const [, use] = / use (\w+) (?:column|row)/i.exec(fault.text) || [], [, one] = /leave (.+?) empty/i.exec(fault.text) || [], fit = / a (?:width|depth) of ([\d.]+) mm/.exec(fault.text), none = i => clears({ [sizes]: list.map((v, k) => k === i ? null : v) });
      // Taken at its word: the number it names, or the next one down or up.
      const nearest = /, but the inside/.test(fault.text) && !/smaller/i.test(fault.text) ? range.find(n => n > columns && clears({ [count]: n })) : range.findLast(n => n < columns && clears({ [count]: n }));
      same(use, small || !nearest ? undefined : nearest === columns - 1 ? 'fewer' : nearest === columns + 1 ? 'more' : String(nearest), note);
      const works = range.slice(0, columns).map(n => n - 1).filter(none), names = i => count === 'columns' ? `column ${i + 1}` : i ? `row ${i + 1}` : 'the front row';
      same(one, small || range.slice(0, columns).some((_, i) => list[i] == null) || !works.length ? undefined : works.length === columns ? 'one' : names(works[0]), note);
      same(/or none at all/.test(fault.text), small && none(fault.line.at), note);
      if (fit && !small) { ok(clears({ [size]: Number(fit[1]) }), note); ok(!clears({ [size]: Number(fit[1]) - 0.05 }), note); } same(!!fit && !small, fault.ids.includes(size), note);
      for (const [what, is] of Object.entries({ fewer: use === 'fewer', more: use === 'more', number: use > 0, fit, any: one === 'one', one: one && one !== 'one', small })) if (is) seen.add(what);
    }
    same(seen.size, 7, [...seen].join());
    const wide = first(plain({ dividers: true, width: 400, columnWidths: [200, 200, 200] })); ok(!/width/.test(wide.text) && !wide.ids.includes('width'), wide.text); // wider than a box may be
  },
  'by section, a box that comes out just as big or small as it may be is allowed, and one that is not has ways out that work': () => {
    for (const changes of [{ columnWidths: [20, 20] }, { columnWidths: [195, 195] }, { dividers: false, columnWidths: [42] }, { dividers: false, rowDepths: [12] }, { columns: 1, columnWidths: [392, 5] }, { dividers: false, wall: 3.2, columnWidths: [393.6], rowDepths: [13.6], floor: 4.2, height: 395.8 }, { dividers: false, floor: 1.355, height: 10.645 }]) fine(plain(by(changes)));
    const LISTS = [[12, 12], [19.9, 20], [195, 195.1], [100, 300], [200, 200, 200], [390, 12], [12, 390], [395, 395], Array(20).fill(12), Array(20).fill(40)], seen = new Set();
    for (const lid of [false, true]) for (const wall of [3, 3.1, 3.2, 4, 20]) for (const divider of [0.8, 2, 20]) for (const list of [...LISTS, [30], [399], [13], [394], [393.6], [20, 21.5]]) for (const [count, sizes, size, limit] of [['columns', 'columnWidths', 'width', 50], ['rows', 'rowDepths', 'depth', 20]]) {
      const set = plain(by({ lid, wall, divider, [count]: list.length, [sizes]: list })), note = JSON.stringify([lid, wall, divider, count, list]), about = tried => faults(tried).find(f => f.ids[0] === 'sectionSizes' && f.line.of === count), fault = about(set), outer = boxFrom(set)[size];
      same(!!fault, outer > 400.0001 || outer < limit - 0.0001, note);
      if (!fault) continue;
      const clears = changes => !about({ ...set, ...changes }), number = n => clears({ [count]: n, [sizes]: resized(list, n) }), big = outer > 400, { text, ids } = fault, scaled = [...Array(400).keys()].some(v => clears({ [sizes]: list.map(() => 12 + v) }));
      const [, use] = /[uU]se (\w+) (?:column|row)/.exec(text) || [], n = { fewer: list.length - 1, more: list.length + 1 }[use] ?? Number(use);
      if (use) { ok(number(n) && (big ? n < list.length : n > list.length), note + text); seen.add(big ? 'fewer' : 'more'); } else ok(/ and use fewer/.test(text) || !Array.from({ length: 20 }, (_, i) => i + 1).some(number), note + text);
      same(ids.includes(count), !!use, note); same(/smaller|bigger|Choose a/.test(text), scaled || / and use fewer/.test(text), note + text);
      same(/walls thinner/.test(text), big && clears({ wall: lid ? 3 : 0.8 }), note + text); same(/walls thicker/.test(text), !big && clears({ wall: 20 }), note + text); same(ids.includes('wall'), /make the walls|Make the walls/.test(text), note);
      same(ids.includes('divider'), list.length > 1 && clears({ divider: big ? 0.8 : 20 }), note); same(ids[0], 'sectionSizes');
      for (const word of ['smaller', 'bigger', 'Choose', 'thinner', 'thicker']) if (text.includes(word)) seen.add(word);
    }
    same(seen.size, 7, [...seen].join());
  },
  'by section, a wall style or a lid that needs a wider or deeper box points at the columns or the rows': () => {
    const line = (changes, id, letters, faces) => faults(plain(by(changes)), letters, faces).find(f => f.ids[0] === id)?.line, walls = side => ({ ...every('plain'), [side]: 'plate' });
    same(line({ rowDepths: [12], walls: walls('left') }, 'gallery'), { of: 'rows' }); same(line({ columnWidths: [20, 20], frame: 20, walls: walls('front') }, 'gallery'), { of: 'columns' });
    same(line({ rowDepths: [20], lid: true }, 'lid'), { of: 'rows' }); same(line({ height: 10, walls: walls('left') }, 'gallery'), undefined); same(line({ walls: { ...every('ribs') }, columnWidths: [20, 20], ribWidth: 45 }, 'ribWidth'), { of: 'columns' });
    same(line({ lid: true, lidText: 'TOO LONG' }, 'lidText', { width: 200, height: 8 }), { of: 'columns' }); same(line({ lid: true, lidText: 'TALL' }, 'lidText', { width: 20, height: 90 }), { of: 'rows' });
    same(line({ walls: walls('left') }, 'plateText', undefined, { left: worded(95, 8).front }), { of: 'rows' });
    for (const sizeBy of ['inside', 'outside']) same(faults(plain({ sizeBy, depth: 20, walls: walls('left') })).map(f => [f.line, f.ids.includes('depth')]), [[undefined, true]]);
    for (const [changes, , , letters, faces] of CASES.filter(([c]) => c.sizeBy === 'section')) for (const f of faults(plain(changes), letters, faces)) if (f.ids.includes('sectionSizes') && !f.line?.list) ok(['columns', 'rows'].includes(f.line?.of), f.text); // what has a list says which sections
  },
  'by section, what a style or a lid needs is given so that it can be entered': () => {
    const low = plain(by({ height: 10, floor: 2 })), needs = styleNeeds(low, ['front'], 'plate'); same(needs, 'a height of 32.6 mm inside for a 7 mm frame'); same(styleNeeds({ ...low, height: 32.6 }, ['front'], 'plate'), '');
    const thin = plain(by({ rows: 2, rowDepths: [12, 12], wall: 1, floor: 2 })); same(lidNeeds(thin), 'outer walls 3 mm thick (under Box dimensions, Fine-tune)'); fine({ ...thin, wall: 3, lid: true }); // with the walls it is deep enough
    same(lidNeeds(plain(by({ dividers: false, rowDepths: [12], wall: 4 }))), 'a depth of 22 mm inside'); same(lidNeeds(plain(by({ height: 5, floor: 8 }))), '');
    same(styleNeeds(plain(by({ columnWidths: [20, 20], frame: 20 })), ['front'], 'plate'), 'a width of 60.6 mm on the outside for a 20 mm frame');
  },
});
