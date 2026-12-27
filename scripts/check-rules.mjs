// The check of the rules that say whether a box can be made, run by check.mjs: that
// what the page starts with can be made, that each rule gives its reason beside the
// right controls, and that a wall style or a lid is refused only when the box is too
// small for it, with the size that would do.
// It is given the maker's own functions and says what is wrong, if anything.
import { deepStrictEqual as same, ok, match } from 'node:assert';

export function checkRules({ faults, styleNeeds, lidNeeds, limitsOf, boxFrom, SETTINGS, PRESETS, defaults, sides, styles }) {
  const every = style => ({ front: style, right: style, back: style, left: style });
  const plain = changes => ({ ...defaults, walls: every('plain'), dividers: false, ...changes }); // 160 × 80 × 100 mm
  const first = (set, letters) => faults(set, letters)[0], fine = set => same(faults(set), []);
  const patterns = styles.filter(s => !['plain', 'ribs', 'plate'].includes(s)), words = { width: 30, height: 8 };
  // A front faceplate with text that is as wide and high as said, in the starting size.
  const { width: W, height: H } = { width: 143.4, height: 83.4 }; // the room there is on the front of the starting box
  const worded = (width, height, more) => ({ front: { ...Object.fromEntries(SETTINGS.filter(s => s.each).map(s => [s.name, s.initial])), plateFrom: 'text', plateText: 'HI', letters: { width, height }, ...more } });
  const plated = changes => plain({ walls: { ...every('plain'), front: 'plate' }, ...changes });
  const heightIn = needs => Number(/height of ([\d.]+) mm/.exec(needs)?.[1]);

  // A case for each rule: the settings, the control its reason goes beside when
  // nothing better is known, some of its words, the text on the lid and the faceplates.
  const CASES = [
    [{ width: NaN }, 'width', /number from 50 to 400/],
    [{ height: 11 }, 'height', /number from 12 to 400/],
    [{ sizeBy: 'inside', height: 7 }, 'height', /number from 8 to 396/],
    [{ inks: [] }, 'inks', /filament/],
    [{ dividers: true, columns: 2.5 }, 'columns', /whole/],
    [{ dividers: true, columns: 20 }, 'columns', /sections would be less than 12 mm/],
    // The inside is 152 mm wide and 72 mm deep.
    ...[8, -4, NaN].map(v => [{ dividers: true, columnWidths: [null, v] }, 'plan', /^Column 2 needs a width of at least 12 mm, or none at all to be automatic\.$/]),
    [{ dividers: true, rowDepths: [5] }, 'plan', /^The front row needs a depth of at least 12 mm/],
    [{ dividers: true, rowDepths: [null, 5] }, 'plan', /^Row 2 needs/],
    [{ dividers: true, columnWidths: [62, 62] }, 'plan', /^The sizes you set leave 11 mm for each automatic column, which needs 12 mm\. Set smaller sizes, use fewer columns or give the box a width of 162 mm\.$/],
    [{ dividers: true, columnWidths: [50, 50, 50] }, 'plan', /^The sizes you set leave no room for the automatic column\. .* a width of 176 mm\.$/],
    [{ dividers: true, columns: 2, columnWidths: [80, 80] }, 'plan', /^The columns and the dividers between them take 162 mm, but the inside is 152 mm wide\. Make the columns smaller, leave one empty to be automatic, use fewer columns or give the box a width of 170 mm\.$/],
    // What works is named, unless the next one down or up, or any one that is set, will do.
    [{ dividers: true, columns: 3, columnWidths: [60, 60, 60] }, 'plan', /Make the columns smaller, leave one empty to be automatic, use 1 column or give/],
    [{ dividers: true, columns: 3, columnWidths: [130, 12, 12] }, 'plan', /, leave column 1 empty to be automatic, use 1 column or give/],
    [{ dividers: true, rows: 3, rowDepths: [50, 12, 12] }, 'plan', /, leave the front row empty to be automatic, /],
    [{ dividers: true, columns: 2, columnWidths: [67, 70] }, 'plan', /take 139 mm, but the inside is 152 mm wide\. Leave one empty to take the rest or give the box a width of 147 mm\.$/],
    [{ dividers: true, sizeBy: 'inside', columns: 2, columnWidths: [67, 70] }, 'plan', /the inside is 160 mm wide\. .* a width of 139 mm inside\.$/],
    [{ dividers: true, rowDepths: [40, 40] }, 'plan', /^The rows and the dividers between them take 82 mm, but the inside is 72 mm deep\. .* a depth of 90 mm\.$/],
    [{ depth: 20, wall: 5 }, 'depth', /less than 12 mm of room.*thinner/],
    [{ sizeBy: 'inside', depth: 10, wall: 5 }, 'depth', /less than 12 mm of room inside. Make the box bigger.$/], // thinner walls would not help
    [{ dividers: true, columns: 1, rows: 7 }, 'rows', /sections would be less than 12 mm/],
    [{ height: 12, floor: 8 }, 'floor', /height of 13 mm, to leave 5 mm/],
    [{ height: 12, floor: 5, lid: true }, 'lid', /height of 13 mm, to leave 5 mm/],
    ...[{}, { lid: true }].map(more => [{ sizeBy: 'inside', height: 4, floor: 8, ...more }, 'height', /^The box needs a height of 5 mm inside, to leave 5 mm of room\.$/]),
    [{ sizeBy: 'inside', height: 14, floor: 8, dividers: true, raise: 10 }, 'raise', /Raise it less, or give the box a height of 15 mm inside/],
    [{ height: 12, dividers: true, raise: 4 }, 'raise', /height of 13 mm, to leave 5 mm/],
    [{ dividers: true, fullDividers: false, dividerHeight: 20, raise: 20 }, 'dividerHeight', /above the raised/],
    [{ lid: true, wall: 2 }, 'lid', /walls at least 3 mm/],
    [{ lid: true, depth: 29 }, 'lid', /30 mm deep/],
    [{ lid: true, lidThickness: 6, walls: { ...every('plain'), front: 'plate' } }, 'lid', /2 mm wider/],
    [{ lid: true, lidText: 'TOO LONG' }, 'lidText', /room for 145.8 × 53.9 mm/, { width: 200, height: 8 }],
    [{ lid: true, depth: 30, lidText: 'HI' }, 'lidText', /room for/, words],
    [{ lid: true, lidThickness: 2, lidText: 'HI', lidTextStyle: 'inset', lidTextDepth: 1.4 }, 'lidTextStyle', /0.8 mm of lid/, words],
    ...[['scoop', /^The thumb scoop needs a lid at least 2.4 mm thick/], ['notch', /^The front notch needs a lid at least 2.4 mm/]].map(([lidPull, reason]) => [{ lid: true, lidThickness: 2.2, lidPull }, 'lidPull', reason]),
    [{ lid: true, lidThickness: 2.4, layer: 0.45, lidPull: 'scoop' }, 'lidPull', /at least 2.7 mm thick/], // in whole layers
    [{ lid: true, lidPull: 'scoop', depth: 50, lidText: 'HI' }, 'lidText', /room for 145.8 × 11.9 mm. Make the text smaller, or choose the rounded ridge or no pull\.$/, { width: 30, height: 12 }],
    [{ lid: true, lidPull: 'notch', depth: 38, lidText: 'HI' }, 'lidText', /^With this pull, there is no room for text on the lid. Make the box deeper, or choose the rounded ridge or no pull\.$/, words],
    [{ height: 30, walls: { ...every('plain'), left: 'plate' } }, 'gallery', /left faceplate needs a height of 34.6 mm/],
    [{ depth: 30, walls: { ...every('plain'), left: 'plate' } }, 'gallery', /left faceplate needs a depth of 34.6 mm/],
    [{ walls: every('ribs'), ribPitch: 3 }, 'ribPitch', /run into each other/],
    [{ walls: every('ribs'), ribWidth: 50, ribPitch: 60, depth: 50 }, 'ribWidth', /too wide/],
    [{ walls: { ...every('plain'), left: 'ribs' }, ribWidth: 50, ribPitch: 60, depth: 50 }, 'ribWidth', /too wide/],
    [{ walls: every('dots'), patternLine: 10 }, 'patternLine', /too wide/],
    [{ height: 20, walls: { ...every('plain'), back: 'dots' } }, 'gallery', /pattern on the back wall needs a height of 20.4 mm/],
    [{ sizeBy: 'inside', depth: 12, wall: 3.8, walls: { ...every('plain'), right: 'dots' } }, 'gallery', /right wall needs a depth of 12.4 mm inside/],
    [plated(), 'plateTextSize', /^On the front faceplate, choose a number from 3 to 200/, null, worded(9, 9, { plateTextSize: 2 })],
    [plated({ inks: defaults.inks.slice(0, 1) }), 'inks', /needs two filaments.*Tick another/, null, worded(9, 9)],
    [plated(), 'plateInk', /front faceplate and its background have the same filament/, null, worded(9, 9, { plateInk: 'f2' })],
    [plated(), 'plateText', /^The text on the front faceplate is 150 × 15 mm, but there is room for 143.4 × 83.4 mm. Make its letters 14 mm high or less, or give the box a width of 168 mm.$/, null, worded(150, 15)],
    [plated({ sizeBy: 'inside', width: 152, depth: 72, height: 96 }), 'plateText', /Make its letters 12.5 mm high or less, or give the box a height of 113 mm inside and a width of 160 mm inside.$/, null, worded(150, 99.2)],
    [plated(), 'plateText', /mm. Make its letters 5 mm high or less.$/, null, worded(420, 15)], // no box is that wide
    [plated(), 'plateText', /mm. Use less text, or give the box a width of 168 mm.$/, null, worded(150, 15, { plateTextSize: 3 })],
  ];

  const tests = {
    'the starting settings and every ready-made box can be made': () => {
      for (const { name, set } of [{ name: 'the start', set: {} }, ...PRESETS]) same(faults({ ...defaults, ...set }, words), [], name);
    },
    'each rule gives its own reason, and no other': () => {
      for (const [changes, id, reason, letters, faces] of CASES) {
        const found = faults(plain(changes), letters, faces), note = JSON.stringify([changes, found]);
        ok(found.length, `nothing is wrong with ${note}`);
        same(found[0].ids[0], id, note); match(found[0].text, reason);
        same(new Set(found.map(f => f.text)).size, 1, note);
      }
      const names = SETTINGS.map(s => s.name).concat('inks', 'gallery', 'plan');
      for (const [changes, , , letters, faces] of CASES) for (const f of faults(plain(changes), letters, faces)) for (const id of f.ids) ok(names.includes(id), `there is no control called ${id}`);
    },
    'a reason names a control in sight, whichever wall is being worked on': () => { // those of one style are not
      for (const [changes] of CASES.filter(([c]) => c.walls)) for (const f of faults(plain(changes))) ok(['gallery', 'width', 'depth', 'lid'].some(id => f.ids.includes(id)), `${f.ids}`);
    },
    'only what would help is suggested': () => {
      const { ids, text } = first(plain({ sizeBy: 'inside', depth: 12, wall: 3.8, walls: { ...every('plain'), right: 'dots' } })); // too narrow for any repeat
      ok(!ids.includes('patternSize') && !/smaller/.test(text), text);
    },
    'the direction that is short is the one named, not the other': () => {
      const named = (changes, letters) => ['width', 'depth'].filter(id => first(plain(changes), letters).ids.includes(id));
      same(named({ walls: every('ribs'), ribWidth: 50, ribPitch: 60, depth: 50 }), ['depth']);
      same(named({ walls: every('ribs'), ribWidth: 50, ribPitch: 60, width: 50 }), ['width']);
      same(named({ lid: true, lidText: 'HI' }, { width: 20, height: 60 }), ['depth']);
      same(named({ lid: true, lidText: 'HI' }, { width: 200, height: 8 }), ['width']);
    },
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
    'raising is only checked if a section is raised': () => {
      const deep = plain({ dividers: true, height: 12, floor: 2, raise: 9, fullDividers: false, dividerHeight: 1 }); ok(faults(deep).length > 1);
      fine({ ...deep, mergedSections: [[0, 0, 4, 2]] }); ok(first({ ...deep, mergedSections: [[0, 0, 3, 2]] }));
      fine({ ...deep, mergedSections: [[0, 0, 2, 2], [2, 0, 2, 2]] }); // two sections, both going all the way back
    },
    'what is just enough is allowed': () => {
      fine(plain({ sizeBy: 'inside', depth: 12, wall: 15.4 })); // 12 mm of room, but for rounding, and so on below
      fine(plain({ walls: every('ribs'), ribWidth: 4.2, ribPitch: 4.6 }));
      fine(plain({ walls: every('ribs'), ribWidth: 12.4, ribPitch: 20, depth: 20.4 }));
      fine(plain({ walls: every('dots'), patternSize: 12, patternLine: 8.4 }));
      fine(plain({ lid: true, lidThickness: 3, lidText: 'HI', lidTextStyle: 'inset', lidTextDepth: 2.2 }));
      fine(plain({ lid: true, lidThickness: 6.2, frame: 8.2, walls: { ...every('plain'), front: 'plate' } }));
    },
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
    'every setting that the words offer to change is named, so that the reason can go beside it': () => {
      const ids = (changes, letters) => first(plain(changes), letters).ids;
      ok(ids({ walls: every('dots'), patternLine: 10 }).includes('patternSize'));
      ok(ids({ lid: true, lidText: 'HI' }, { width: 200, height: 8 }).includes('lidTextSize'));
      same(faults(plain({ lid: true, lidText: 'HI', depth: 20 }), words).at(-1).ids, ['lidText', 'depth']); // no letters are small enough
      ok(ids({ lid: true, lidThickness: 2, lidText: 'HI', lidTextStyle: 'inset', lidTextDepth: 1.4 }, words).includes('lidTextDepth'));
      const depth = patternSize => ids({ height: 12, walls: every('dots'), patternSize }).includes('patternDepth');
      same([depth(12), depth(30)], [true, false]); // a repeat that big is cut off however flat it is
    },
    'text on a faceplate that just fits is allowed, and what is offered makes it fit': () => {
      const say = (set, faces) => faults(set, null, faces);
      same(say(plated(), worded(W, H)), []); same(say(plated(), worded(0, 0, { letters: null, plateInk: 'f2' })), []); // nothing typed yet
      for (const [width, height, size] of [[150, 15, 15], [30, 120, 15], [200, 100, 40]]) {
        const [{ ids, text, face }] = say(plated(), worded(width, height, { plateTextSize: size })), less = Number(/letters ([\d.]+) mm/.exec(text)[1]), box = Object.fromEntries([...text.matchAll(/a (width|height) of ([\d.]+) mm/g)].map(([, k, v]) => [k, Number(v)]));
        same(face, 'front'); same(ids, ['plateText', 'plateTextSize', ...width > W ? ['width'] : [], ...height > H ? ['height'] : []]);
        same(say(plated(), worded(width * less / size, height * less / size, { plateTextSize: less })), []); same(say(plated(box), worded(width, height, { plateTextSize: size })), []);
        ok(say(plated(), worded(width * (less + 1) / size, height * (less + 1) / size, { plateTextSize: less + 1 })).length);
      }
      const side = { left: worded(80, 15).front }; same(say(plain({ walls: { ...every('plain'), left: 'plate' } }), side)[0].ids, ['plateText', 'plateTextSize', 'depth']);
    },
    'text is checked only where it is on show, and never refuses the style itself': () => {
      const long = worded(150, 15); same(faults(plated(), null, { front: { ...long.front, plateFrom: 'picture' } }), []); same(faults(plain(), null, long), []);
      same(faults(plain({ height: 30, walls: { ...every('plain'), front: 'plate' } }), null, long).length, 1); // the opening comes first
      ok(!('needs' in faults(plated(), null, long)[0]) && !('wall' in faults(plated(), null, long)[0]));
    },
    'the most basic reason comes first': () => {
      same(faults(plain({ height: 12, floor: 25, walls: every('plate') })).map(f => f.ids[0]), ['floor', 'floor', 'gallery', 'gallery', 'gallery', 'gallery']);
    },
    'a reason about the height can go beside the height, and beside whatever else would help': () => {
      const ids = changes => first(plain(changes)).ids;
      for (const changes of [{ height: 12, floor: 8 }, { height: 12, floor: 5, lid: true }, { height: 12, walls: every('plate') }, { height: 12, walls: every('dots') }]) ok(ids(changes).includes('height'));
      ok(ids({ height: 12, walls: every('plate') }).includes('frame'));
      ok(ids({ height: 21, lid: true, walls: { ...every('plain'), front: 'dots' } }).includes('lid'));
    },
    'the lowest box is 12 mm high, plain or with ribs, with or without a lid': () => {
      for (const style of ['plain', 'ribs']) for (const lid of [false, true]) fine(plain({ height: 12, lid, walls: every(style) }));
      for (const style of [...patterns, 'plate']) ok(first(plain({ height: 12, walls: every(style) })), style);
    },
    'the size a style is said to need is enough, and any less is not': () => {
      const least = [];
      for (const sizeBy of ['outside', 'inside']) for (const more of [{}, { gap: 0.35 }, { frame: 9.5, gap: 1 }, { patternSize: 4, patternDepth: 0.2 }, { patternSize: 7.5, patternDepth: 2.1 }, { floor: 1.4, lid: true }]) for (const wall of ['front', 'left']) for (const style of ['plate', 'dots']) {
        const set = plain({ sizeBy, height: sizeBy === 'inside' ? 10 : 12, floor: 2, ...more }), needs = styleNeeds(set, [wall], style), chosen = { ...set.walls, [wall]: style }, high = heightIn(needs);
        if (!needs) { fine({ ...set, walls: chosen }); continue; }
        same(needs, `a height of ${high} mm${sizeBy === 'inside' ? ' inside' : ''} for a ${style === 'plate' ? `${set.frame} mm frame` : `${set.patternSize} mm repeat`}`);
        same(styleNeeds({ ...set, height: high }, [wall], style), ''); fine({ ...set, height: high, walls: chosen });
        ok(styleNeeds({ ...set, height: high - 0.02 }, [wall], style)); ok(first({ ...set, height: high - 0.02, walls: chosen }));
        if (sizeBy === 'outside') least.push(high);
      }
      ok(least.includes(34.6) && least.includes(20.4) && least.includes(23.4), `${least}`); // those of the samples in check.mjs
    },
    'every pattern may be used on every wall from 40 mm high, as before': () => {
      for (const patternSize of [4, 12, 80]) for (const patternDepth of [0.2, 4]) for (const lid of [false, true]) fine(plain({ height: 40, lid, lidThickness: 8, walls: every('waves'), patternSize, patternDepth, patternLine: 0.8 }));
    },
    'only the size of the wall refuses a style, not a fault somewhere else': () => {
      const faulty = [{ inks: [] }, { floor: 20, height: 24 }, { lid: true, wall: 2 }, { walls: { ...every('plain'), right: 'plate' }, depth: 30 }, { ribPitch: 1 }, { patternLine: 20 }, { width: NaN }];
      for (const changes of faulty) for (const style of ['plain', 'ribs', 'dots']) same(styleNeeds(plain(changes), ['front'], style), '', JSON.stringify(changes));
      same(styleNeeds(plain({ height: 12 }), sides, 'plain'), '');
    },
    'a style for every wall must fit them all': () => {
      const set = plain({ height: 30, depth: 30, walls: { ...every('plain'), front: 'plate' } });
      same(styleNeeds(set, ['front'], 'plate'), 'a height of 34.6 mm for a 7 mm frame');
      same(styleNeeds(set, sides, 'plate'), 'a height of 34.6 mm and a depth of 34.6 mm for a 7 mm frame');
      same([styleNeeds({ ...set, height: 35 }, ['front'], 'plate'), styleNeeds({ ...set, height: 35 }, sides, 'plate')], ['', 'a depth of 34.6 mm for a 7 mm frame']);
    },
    'a lid is refused when the box is too small for it, and says what would do': () => {
      same(lidNeeds(plain({ height: 12 })), '');
      same(lidNeeds(plain({ height: 12, floor: 5 })), 'a height of 13 mm for a 3 mm lid');
      same(lidNeeds(plain({ depth: 25, wall: 2 })), 'a depth of 30 mm and outer walls 3 mm thick (under Box dimensions, Fine-tune)');
      same(lidNeeds(plain({ height: 21, walls: every('dots') })), 'a height of 23.4 mm for a 3 mm lid'); // the front wall is lower under a lid
      const front = style => ({ ...every('plain'), front: style });
      same(lidNeeds(plain({ height: 30, walls: front('plate') })), ''); // but not the opening of its faceplate
      ok(!first(plain({ height: 30, lid: true, walls: front('plate') })).ids.includes('lidThickness'));
      same(lidNeeds(plain({ sizeBy: 'inside', depth: 20, wall: 1 })), 'a depth of 24 mm inside and outer walls 3 mm thick (under Box dimensions, Fine-tune)'); // with those walls
      same(lidNeeds(plain({ height: 12, depth: 25, floor: 6, wall: 2 })), 'a height of 14 mm for a 3 mm lid, a depth of 30 mm and outer walls 3 mm thick (under Box dimensions, Fine-tune)');
      same(lidNeeds(plain({ sizeBy: 'inside', depth: 25, wall: 1 })), 'outer walls 3 mm thick (under Box dimensions, Fine-tune)');
      fine(plain({ sizeBy: 'inside', depth: 24, wall: 3, lid: true }));
      for (const [height, floor] of [[13, 5], [12, 4]]) fine(plain({ height, floor, lid: true }));
      same(lidNeeds(plain({ lidText: 'X', lidThickness: 6, walls: every('plate') })), ''); // the lid's own settings put these right
    },
    'measured on the inside, no height is too low for a lid that would do without one': () => {
      for (const more of [{ height: 4 }, { height: 5 }, { height: 12, walls: every('dots') }, { height: 14, dividers: true, raise: 12 }]) same(lidNeeds(plain({ sizeBy: 'inside', floor: 8, lidThickness: 8, ...more })), '');
      const { ids } = first(plain({ sizeBy: 'inside', height: 12, floor: 2, lid: true, walls: { ...every('plain'), front: 'dots' } }));
      ok(ids.includes('patternSize') && !ids.includes('lidThickness'), `${ids}`);
    },
    'what a size is for comes straight after it, and reads well': () => {
      same(lidNeeds(plain({ height: 12, floor: 12, lidThickness: 8, depth: 25 })), 'a height of 25 mm for an 8 mm lid and a depth of 30 mm');
      same(styleNeeds(plain({ width: 50, depth: 30, height: 30, frame: 20 }), sides, 'plate'), 'a height of 60.6 mm, a width of 60.6 mm and a depth of 60.6 mm for a 20 mm frame');
      const article = frame => / for (an? [\d.]+)/.exec(styleNeeds(plain({ height: 12, frame }), ['front'], 'plate'))[1];
      same([7, 8, 8.5, 10, 11, 11.5, 18, 21].map(article), ['a 7', 'an 8', 'an 8.5', 'a 10', 'an 11', 'an 11.5', 'an 18', 'a 21']);
      ok(/ for an 80 mm/.test(styleNeeds(plain({ height: 12, patternSize: 80 }), ['front'], 'dots')));
    },
    'whatever is offered as a way out of a lack of room helps on its own': () => {
      const least = Object.fromEntries(SETTINGS.map(s => [s.name, s.min])), box = plain({ height: 14, depth: 25, floor: 8, wall: 2, lidThickness: 6, frame: 9, patternSize: 16, patternDepth: 2, raise: 12 });
      const says = { raise: /Raise it less/, floor: /floor.*thinner/, lidThickness: /lid thinner/, frame: /frame narrower/, patternSize: /pattern smaller/ };
      const kinds = ['inside', 'outside'].flatMap(sizeBy => [false, true].flatMap(lid => [false, true].flatMap(dividers => ['plain', 'dots', 'plate'].map(style => ({ ...box, sizeBy, lid, dividers, walls: every(style) })))));
      for (const set of kinds) for (const { ids, text, needs, wall } of faults(set).filter(f => f.needs)) {
        const [size] = Object.keys(needs), lacks = now => { const f = faults(now).find(f => f.wall === wall && f.needs?.[size]); return f ? f.needs[size] - boxFrom(now)[size] : 0; };
        for (const id of ids.filter(id => id !== 'gallery')) {
          const change = id === 'lid' ? false : ['width', 'depth', 'height', 'wall'].includes(id) ? set[id] + 1 : least[id];
          ok(lacks({ ...set, [id]: change }) < lacks(set) - 1e-6, `${id} does not help, ${set.sizeBy}: ${text}`);
        }
        for (const id in says) ok(!says[id].test(text) || ids.includes(id), `${id} is not among ${ids}, ${set.sizeBy}: ${text}`);
      }
    },
    'the inside can be typed in for any box the outside can': () => {
      const [height] = SETTINGS.filter(s => s.name === 'height');
      for (const [floor, lid] of [[0.6, false], [4, false], [7, false], [4, true]]) {
        const outside = plain({ height: 12, floor, lid }), inside = { ...outside, sizeBy: 'inside', width: 152, depth: 72, height: 12 - floor - (lid ? 3 : 0) };
        fine(outside); fine(inside); ok(limitsOf(inside, height)[0] <= inside.height);
      }
    },
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
