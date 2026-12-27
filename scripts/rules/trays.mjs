// The checks of the rules on the trays, run by check-rules.mjs, which gives them the maker's own
// functions and the boxes to try.
import { deepStrictEqual as same, ok } from 'node:assert';

export const trayTests = ({ faults, plain, styleNeeds, lidNeeds, sides }) => ({
  'every way out of what is wrong with the trays clears it, in every way of measuring': () => {
    const seen = new Set(), START = { outside: {}, inside: {}, section: { columnWidths: [40, 40, 40], rowDepths: [30, 45] } }, OWN = [{}, { trayRest: 'ledge' }, { gap: 0.6, trayDepth: 40 }, { trayRest: 'ledge', trayColumns: 7, trayRows: 5 }, { trayColumns: 7 }, { trayColumns: 3, trayColumnWidths: [15, null, 15] }, { trayColumns: 4, trayColumnWidths: [70, 70], trayMergedSections: [[0, 0, 1, 1]] }, { fullDividers: false, dividerHeight: 20 }, { cutouts: ['front0', 'left0'], liftingFloors: ['s0,0'] }, { stack: [{}, {}, {}, {}] }, { trayRest: 'ledge', stack: [{ trayDepth: 10 }, { trayColumns: 7, trayDepth: 30 }] }, { fullDividers: false, dividerHeight: 40, stack: [{}, { trayDepth: 60 }, { trayDepth: 10 }] }, ...['below', 'ledge'].map(trayRest => ({ trayRest, trayDepth: 100, stack: [{}, { trayDepth: 60 }, {}, {}, {}] }))];
    for (const sizeBy of ['outside', 'inside', 'section']) for (const lid of [false, true]) for (const [columns, rows] of [[1, 1], [2, 1], [3, 2]]) for (const [height, raise] of [[100, 0], [25, 0], [33, 0], [45, 20]]) for (const [width, depth] of [[110, 60], [60, 130], [110, 25]]) for (const more of OWN) {
      if (lid && depth < 30) continue;
      const set = plain({ tray: true, dividers: true, sizeBy, lid, width, depth, columns, rows, height, raise, ...START[sizeBy], ...more }), found = faults(set), fault = found.find(f => f.tray), note = JSON.stringify([sizeBy, lid, columns, rows, height, raise, width, depth, more, fault]);
      if (!fault) continue;
      const { text, ids, at = 0 } = fault, reason = text => text.split('. ')[0].replace(/[\d.-]+/g, ''), others = all => all.filter(f => !f.tray).length;
      const clears = changes => { const now = faults({ ...set, ...changes }); return !now.some(f => f.tray && reason(f.text) === reason(text)) && others(now) <= others(found); };
      const own = changes => ({ trays: set.trays.map((t, i) => i === at ? { ...t, ...changes } : t) }), works = (id, changes, slot = id) => { seen.add(id); ok(ids.includes(slot) && clears(changes), `${id} ${note}`); };
      // To do without them is only offered if the box can be made then, or if nothing else is left.
      const without = /do without the trays?\b/i.test(text), bare = faults({ ...set, tray: false }), then = /Then there is more to change: (.*)/.exec(text)?.[1]; same(ids.includes('tray'), without, note);
      if (without) seen.add('tray'); if (then) same(bare[0].text, then, note); else same(!bare.length, without, note);
      if (sizeBy === 'section') ok(!/a (width|depth) of/.test(text), note);
      const size = words => Number(words.exec(text)?.[1]) || 0;
      for (const [id, less] of [['height', 0.1], ['width', 1], ['depth', 1]]) { const v = size(new RegExp(`a ${id} of ([\\d.]+) mm`)); if (v) { works(id, { [id]: v }); ok(!clears({ [id]: v - less }), `${id}, less ${note}`); } }
      const deep = size(/the tray ([\d.]+) mm deep or less/); if (deep) { works('trayDepth', own({ trayDepth: deep })); ok(!clears(own({ trayDepth: deep + 0.2 })), note); }
      const all = size(/them ([\d.]+) mm lower in all/); if (all) { // however it is shared out
        const lower = by => order => { let left = by; const trays = [...set.trays]; for (const i of order) { const less = Math.min(left, trays[i].trayDepth - 10); trays[i] = { ...trays[i], trayDepth: trays[i].trayDepth - less }; left -= less; } return { trays }; }, order = set.trays.map((_, i) => i);
        works('lower', lower(all)(order), 'trayList'); works('lower', lower(all)(order.reverse()), 'trayList'); ok(!clears(lower(all - 0.2)(order)), note);
      }
      const few = / use (\w+) trays?\b/i.exec(text)?.[1]; if (few) { const n = few === 'fewer' ? set.trays.length - 1 : Number(few); works('fewer', { trays: set.trays.slice(0, n) }, 'trayList'); works('fewer', { trays: set.trays.slice(-n) }, 'trayList'); if (few !== 'fewer') ok(!clears({ trays: [...set.trays].sort((a, b) => b.trayDepth - a.trayDepth).slice(0, n + 1) }), note); }
      const low = size(/the dividers ([\d.]+) mm high or less/); if (low) { works('dividerHeight', { dividerHeight: low }); ok(!clears({ dividerHeight: low + 0.2 }), note); }
      for (const [id, value, words] of [['trayRest', 'ledge', /rest (it|them) on a ledge/i], ['fullDividers', true, /as tall as the box/], ['raise', 0, /raise the front row less/i], ['lid', false, /without the lid/]]) if (words.test(text)) works(id, { [id]: value });
      for (const [id, word] of [['trayColumns', 'column'], ['trayRows', 'row']]) { const use = new RegExp(` ?use (\\w+) ${word}`, 'i').exec(text)?.[1]; if (use) works(id, own({ [id]: use === 'fewer' ? set.trays[at][id] - 1 : Number(use) })); }
    }
    same([...seen].sort(), ['depth', 'dividerHeight', 'fewer', 'height', 'lid', 'lower', 'raise', 'tray', 'trayColumns', 'trayDepth', 'trayRest', 'trayRows', 'width']);
  },
  'with a tray, whether a lid or a style fits is about the box and not about what is wrong with the tray': () => {
    same(lidNeeds(plain({ tray: true, trayRest: 'ledge', height: 32 })), 'a height of 34.6 mm'); same(lidNeeds(plain({ tray: true, trayRest: 'ledge', height: 35 })), ''); same(styleNeeds(plain({ tray: true, trayRest: 'ledge', stack: [{}, { trayColumns: 40 }] }), sides, 'dots'), '');
    same(lidNeeds(plain({ tray: true, height: 49, stack: [{}, {}] })), 'a height of 51.2 mm'); same(lidNeeds(plain({ tray: true, height: 53, stack: [{}, {}] })), '');
  },
});
