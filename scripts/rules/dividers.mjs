// The checks of the rules on removable dividers, run by check-rules.mjs, which gives them the
// maker's own functions and the boxes to try.
import { deepStrictEqual as same, ok, match } from 'node:assert';

export const dividerTests = ({ faults, plain, every, first, fine, RULES, lidNeeds, looseBars }) => ({
  'every way out of removable dividers that cannot be held clears it, and only those are offered': () => {
    const seen = new Set(), MERGES = [[], [[1, 0, 1, 2]], [[0, 0, 1, 2], [2, 0, 1, 2]]], AT = ['x0,0', 'x0,1', 'x0,0 x0,1', 'x0,0 x2,1', 'y0,0', 'y0,0 y2,0', 'y1,0', 'x0,0 y1,0', 'x0,0 x0,1 y0,0', 'x0,0 x0,1 x1,0 x1,1', 'x0,0 x0,1 x1,0'];
    const DEFAULT = { gap: 0.3, wall: 4, divider: 2 }, THIN = [{}, { wall: 1 }, { divider: 1 }, { wall: 3 }, { wall: 1, divider: 1 }, { gap: 1 }, { gap: 0.6, divider: 3 }, { gap: 1, wall: 20, divider: 20 }];
    for (const mergedSections of MERGES) for (const at of AT) for (const thin of THIN) for (const lid of [false, true]) for (const spareSlots of [false, true]) for (const more of [{}, { raise: 10, fullDividers: false, dividerHeight: 12 }, { sizeBy: 'section', columnWidths: [50, 50, 50], rowDepths: [38, 38] }, { width: 60, cutoutWidth: 10, cutouts: ['front0'] }]) {
      const set = plain({ dividers: true, columns: 3, rows: 2, mergedSections, looseDividers: at.split(' '), lid, spareSlots, slotSpacing: 7, ...DEFAULT, ...thin, ...more }), found = faults(set), fault = found.find(f => f.line?.list === 'looseDividers' || f.ids.includes('slotSpacing')), note = JSON.stringify([mergedSections, at, thin, lid, spareSlots, more, fault]);
      if (!fault || found[0] !== fault) continue;
      const { text, ids } = fault, after = changes => faults({ ...set, ...changes }), other = /outer walls must/.test(text) ? /The dividers must/ : /The dividers must/.test(text) ? /outer walls must/ : /cannot|by itself|by themselves/.test(text) ? /must be at least [\d.]+ mm thick|would stand only|run into each other/ : /must be at least [\d.]+ mm thick/, clears = changes => !after(changes).some(f => !other.test(f.text)); // it may leave what is said later: slots in what is too thin, or in the other of the two
      const way = (id, words, value, less) => {
        const v = value ?? Number(words.exec(text)?.[1]), said = words.test(text); same(ids.includes(id), said, note);
        if (said) { seen.add(id); ok(clears({ [id]: v }), `${id} does not help: ${note}`); if (less) ok(!clears({ [id]: v + less }), `less of ${id} would do: ${note}`); }
      };
      way('wall', /Make the outer walls at least ([\d.]+) mm thick/, undefined, -0.11); way('divider', /Make the dividers at least ([\d.]+) mm thick/, undefined, -0.11); way('gap', /gap around moving parts ([\d.]+) mm or less/i, undefined, 0.05);
      way('lid', /do without the lid/i, false); way('spareSlots', /do without the extra slots/i, false); way('slotSpacing', /at least ([\d.]+) mm apart/, undefined, -0.05); way('dividerHeight', /dividers at least ([\d.]+) mm high/, undefined, -0.05); way('raise', /raise the front row less/, 0);
      if (/must be at least/.test(text)) { if (lid && !/without the lid/i.test(text)) ok(!clears({ lid: false }), note); if (spareSlots && !/extra slots/.test(text)) ok(!clears({ spareSlots: false }), note); if (!ids.includes('gap')) ok(!clears({ gap: 0.1 }) || set.gap === 0.1, note); }
      if (!fault.line) continue; // the spacing
      const keep = test => ({ looseDividers: set.looseDividers.filter(id => !test(id)) }), about = fault.line.at, ends = id => clears(keep(one => one === id)); same(ids.at(-1), 'plan', note); ok(about.length > 0, note);
      if (/cross or meet/.test(text)) { seen.add('meeting'); for (const [along, words] of [['y', /those from left to right fixed/], ['x', /those from front to back fixed/]]) { const helps = !after(keep(id => id[0] === along && about.includes(id))).some(f => /cross or meet|be held|by itself|by themselves/.test(f.text)); same(words.test(text), helps, note); } if (/them all fixed/.test(text)) ok(clears(keep(id => about.includes(id))), note); }
      else if (/one of those fixed/.test(text)) { seen.add('alone'); ok(about.some(ends) || !after(keep(id => id.startsWith('x0'))).some(f => /by itself/.test(f.text)), note); }
      else ok(clears(keep(id => about.includes(id))), note);
      if (/removable too/.test(text)) { seen.add('half'); const lines = about.map(id => id.slice(0, 2)); ok(!after({ looseDividers: [...new Set([...set.looseDividers, ...['x0,0', 'x0,1', 'x1,0', 'x1,1', 'y0,0', 'y1,0', 'y2,0'].filter(id => lines.includes(id.slice(0, 2)))])] }).some(f => /be held/.test(f.text)), note); }
    }
    same([...seen].sort(), ['alone', 'divider', 'dividerHeight', 'gap', 'half', 'lid', 'meeting', 'raise', 'slotSpacing', 'spareSlots', 'wall']);
  },
  'a way out of too thin a slot is offered only if it brings no other reason': () => {
    const said = changes => first(plain({ dividers: true, divider: 3, wall: 3, lid: true, looseDividers: ['x0,1'], ...changes })), offers = changes => /without the lid/.test(said(changes).text);
    same(offers({}), true); same(offers({ sizeBy: 'inside', width: 152, depth: 72, height: 7 }), false); // the box would be too low
    const low = { sizeBy: 'inside', height: 30, walls: { ...every('plain'), left: 'plate' } }; same(offers(low), false); same(offers({ ...low, height: 31 }), true); // its faceplate needs 30.6 mm
  },
  'dividers that would still leave the slots of others are not all there is to keep fixed': () => {
    const set = plain({ dividers: true, spareSlots: true, looseDividers: ['x0,0', 'x1,1', 'x2,0', 'x2,1'] }), { text, line } = first(set); match(text, /or keep all the removable dividers fixed\.$/); same([...line.at].sort(), set.looseDividers); fine({ ...set, looseDividers: [] });
    match(first({ ...set, spareSlots: false }).text, /or keep those dividers fixed\.$/);
  },
  'half typed sizes with removable dividers are refused, and nothing goes on without end': () => {
    const six = [0, 1, 2].flatMap(c => [0, 1].map(r => `x${c},${r}`)), merged = { dividers: true, mergedSections: [[1, 0, 1, 2]] };
    ok(faults(plain({ ...merged, columns: 3, looseDividers: ['x0,0', 'x0,1'], rowDepths: [72] })).length); ok(faults(plain({ ...merged, depth: 44, wall: 0.8, divider: 0.8, lid: true, columns: 4, rowDepths: [36], looseDividers: six })).length);
    const start = Date.now(); for (const size of [{ width: 1e9 }, { columnWidths: [1e9] }, { columnWidths: [null, 1e9, 1e9] }]) ok(faults(plain({ dividers: true, ...size, spareSlots: true, slotSpacing: 4, looseDividers: ['x0,0', 'x1,0', 'y3,0'] })).length); ok(Date.now() - start < 1000);
    const wide = Date.now(); for (const gap of [30, 1000, 30000]) ok(faults(plain({ dividers: true, gap, looseDividers: ['x0,0', 'x2,1'] })).length); ok(Date.now() - wide < 500); // a gap far over its limit
    const below = Date.now(); for (const name of ['wall', 'divider', 'gap']) for (const v of [-4000, -1e9]) for (const more of [{}, { width: 400, depth: 400, columns: 20, rows: 20 }]) ok(faults(plain({ dividers: true, columns: 4, ...more, spareSlots: true, looseDividers: ['x1,0'], [name]: v })).length); ok(Date.now() - below < 1000); // less than nothing between places leaves room without end
  },
  'the gap is there to set only if something in the box needs it': () => {
    const shown = changes => RULES.joins(plain({ dividers: true, looseDividers: ['x2,0'], ...changes })); same([shown({}), shown({ columns: 3 }), shown({ columns: 2 }), shown({ dividers: false }), shown({ mergedSections: [[2, 0, 2, 1]] }), shown({ columns: 2, lid: true })], [true, false, false, false, false, true]);
    fine(plain({ dividers: true, columns: 2, looseDividers: ['x2,0'], gap: NaN }));
  },
  'removable dividers that are just held are allowed, and those not in use do not matter': () => {
    const loose = (at, changes) => plain({ dividers: true, looseDividers: at.split(' '), ...changes }); fine(loose('x0,0 x1,1')); fine(loose('y0,0 y2,0')); fine(loose('x0,0', { divider: 1.9, wall: 1.9 })); fine(loose('x0,0 x0,1', { divider: 3 })); fine(loose('x0,1', { lid: true, wall: 3.95 }));
    fine(loose('x0,0', { lid: true, rows: 1, wall: 4 })); fine(loose('x0,0', { lid: true, wall: 3 })); // that one ends at the front wall, where no rim is in its way
    fine(loose('x7,0 y0,5', { wall: 0.8, divider: 0.8 })); fine(plain({ looseDividers: ['x0,0'], wall: 0.8 })); fine(loose('x0,0', { spareSlots: false, slotSpacing: 4, divider: 4 }));
  },
  'a lid that needs thicker walls for removable dividers says so before it is chosen': () => {
    same(lidNeeds(plain({ dividers: true, looseDividers: ['x0,1'], wall: 3 })), 'outer walls 4 mm thick (under Box dimensions, Fine-tune)'); same(lidNeeds(plain({ dividers: true, looseDividers: ['x0,1'], wall: 4 })), '');
  },
  'a divider that would meet a removable one says why it cannot be removable': () => {
    const bars = changes => looseBars(plain({ dividers: true, columns: 3, ...changes })); same(bars({}), {}); same(Object.keys(bars({ looseDividers: ['x0,0'] })).sort(), ['y0,0', 'y1,0']); same(Object.keys(bars({ looseDividers: ['x0,0', 'x1,1'] })).sort(), ['y0,0', 'y1,0', 'y2,0']);
    same(Object.keys(bars({ looseDividers: ['y1,0'] })).sort(), ['x0,0', 'x0,1', 'x1,0', 'x1,1']); match(bars({ looseDividers: ['x0,0'] })['y0,0'], /must be fixed to hold the other/); same(bars({ looseDividers: ['x0,0', 'y0,0'] })['x0,0'], undefined);
  },
});
