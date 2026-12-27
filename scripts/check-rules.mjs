// The check of the rules that say whether a box can be made, run by check.mjs: that
// what the page starts with can be made, that each rule gives its reason beside the
// right controls, and that a wall style or a lid is refused only when the box is too
// small for it, with the size that would do.
// It is given the maker's own functions and says what is wrong, if anything.
import { deepStrictEqual as same, ok, match } from 'node:assert';
import { trayed } from './check-tray.mjs';

export function checkRules({ faults, styleNeeds, lidNeeds, cutoutBars, holeBars, looseBars, RULES, insideOf, limitsOf, resized, remeasured, boxFrom, SETTINGS, TRAY_START, PRESETS, defaults, sides, styles }) {
  const every = style => ({ front: style, right: style, back: style, left: style });
  const plain = changes => trayed({ ...defaults, walls: every('plain'), dividers: false, ...changes }, TRAY_START); // 160 × 80 × 100 mm
  const first = (set, letters) => faults(set, letters)[0], fine = set => same(faults(set), []);
  const by = changes => ({ sizeBy: 'section', dividers: true, columns: 2, rows: 1, columnWidths: [67, 67], rowDepths: [93], ...changes });
  const patterns = styles.filter(s => !['plain', 'ribs', 'plate'].includes(s)), words = { width: 30, height: 8 };
  // A front faceplate with text that is as wide and high as said, in the starting size.
  const { width: W, height: H } = { width: 143.4, height: 83.4 }; // the room there is on the front of the starting box
  const worded = (width, height, more) => ({ front: { ...Object.fromEntries(SETTINGS.filter(s => s.each === 'face').map(s => [s.name, s.initial])), plateFrom: 'text', plateText: 'HI', letters: { width, height }, ...more } });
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
    // The trays. The floor of each is 1.6 mm, the top one stops 1 mm below the rim, and on a
    // ledge they are 147.8 mm wide inside. A box that is not divided has them on its floor.
    [{ tray: true, height: 20 }, 'trayDepth', /^The tray comes to 21\.6 mm with its floor, but there is room for only 15 mm between the floor and the rim\. Make the tray 13\.4 mm deep or less, give the box a height of 26\.6 mm or do without the tray\.$/],
    [{ tray: true, stack: [{}, { trayDepth: 40 }, {}, {}] }, 'trayList', /^The trays come to 106\.4 mm with their floors, but there is room for only 95 mm between the floor and the rim\. Make them 11\.4 mm lower in all, use fewer trays, give the box a height of 111\.4 mm or do without the trays\.$/],
    [{ tray: true, dividers: true, height: 30 }, 'trayDepth', /^The tray leaves 3\.4 mm of height under it, and at least 5 mm is needed\. Make the tray 18\.4 mm deep or less, give the box a height of 31\.6 mm or do without the tray\.$/],
    [{ tray: true, dividers: true, height: 34, lid: true }, 'trayDepth', /a height of 34\.6 mm, do without the lid or do without the tray\.$/],
    [{ tray: true, dividers: true, height: 60, raise: 40 }, 'raise', /^The tray leaves 0 mm of height above the raised front row, .* Raise the front row less, give/],
    [{ tray: true, dividers: true, columns: 2 }, 'trayRest', /^The tray would tip on the dividers when a corner is filled, .* Rest it on a ledge or do without the tray\.$/],
    [{ tray: true, dividers: true, columns: 2, stack: [{}, {}] }, 'trayRest', /^The trays would tip on the dividers when a corner is filled, .* Rest them on a ledge or do without the trays\.$/],
    [{ tray: true, dividers: true, fullDividers: false, dividerHeight: 80 }, 'trayDepth', /^The tray comes to 21\.6 mm with its floor, but there is room for only 15 mm between the dividers and the rim\. .* make the dividers 73\.4 mm high or less/],
    [{ tray: true, depth: 25 }, 'depth', /^The tray is too shallow from front to back for its finger holds, which must be 15 mm wide\. Give the box a depth of 28 mm or/],
    [{ tray: true, trayDepth: 9 }, 'trayDepth', /^Choose a number from 10 to 100\.$/],
    [{ tray: true, stack: [{}, { trayDepth: 9 }] }, 'trayDepth', /^For tray 2, choose a number from 10 to 100\.$/],
    [{ tray: true, trayRows: 1.5 }, 'trayColumns', /^The number of sections in the tray must be whole\.$/],
    [{ tray: true, trayRest: 'ledge', trayColumns: 15 }, 'trayColumns', /^The columns of the tray would be less than 12 mm wide\. Use 11 columns or do without/],
    [{ tray: true, trayRest: 'ledge', trayColumns: 8 }, 'trayColumns', /^The finger holds of the tray leave too little of 2 of its sections\. .* Use 5 columns, make column 1 and column 8 at least 26\.5 mm wide, give the box a width of 233 mm or/],
    [{ tray: true, stack: [{}, {}, { trayColumns: 8 }] }, 'trayColumns', /^The finger holds of tray 3 leave too little of 2 of its sections\. /],
    [{ tray: true, trayColumns: 3, trayColumnWidths: [5] }, 'trayPlan', /^Column 1 of the tray needs a width of at least 12 mm, or none at all to be automatic\.$/],
    [{ tray: true, stack: [{}, { trayColumns: 3, trayColumnWidths: [5] }] }, 'trayPlan', /^Column 1 of tray 2 needs a width of at least 12 mm/],
    [{ tray: true, trayRest: 'ledge', trayColumnWidths: [90, 90] }, 'trayPlan', /^The columns of the tray and the dividers between them take 181\.2 mm, but it is 147\.8 mm wide inside\./],
    // Beside a ledge too, dividers of a height that was set are kept.
    [{ tray: true, trayRest: 'ledge', dividers: true, fullDividers: false, dividerHeight: 50, height: 60 }, 'dividerHeight', /room for only 5 mm between the dividers and the rim\. Make the dividers 33\.4 mm high or less/],
    // By section, the trays can leave no height for the rest, and the reason is not a number to type.
    ...[NaN, 50, 1e9].map(height => [by({ tray: true, trayRest: 'ledge', trayDepth: 100, stack: Array(10).fill({}), height }), 'trayList', height === 50 ? /^The trays come to 1016 mm with their floors\. With 50 mm of height under them the box would be 1071 mm high, and it can be 400 mm at most\. Make them 671 mm lower in all, use 3 trays or do without the trays\.$/ : /With only 5 mm of height under them the box would be 1026 mm high, .* Make them 626 mm lower in all or use 3 trays\.$/]),
    [by({ tray: true, trayRest: 'ledge', trayDepth: 100, stack: Array(4).fill({}), height: 390 }), 'trayList', /With only 5 mm of height .* Make them 16\.4 mm lower in all, use fewer trays or do without the trays\.$/],
    [by({ tray: true, trayRest: 'ledge', stack: [{}, { trayDepth: 1e9 }], height: 50 }), 'trayDepth', /^For tray 2, choose a number from 10 to 100\.$/],
    // To do without them is offered only if the box can be made then. By section it is lower
    // without the tray, so that the faceplate has no room, and with a ledge 404 mm wide.
    [by({ tray: true, height: 20, walls: { ...every('plain'), front: 'plate' } }), 'trayRest', /Rest it on a ledge\.$/],
    [by({ tray: true, columnWidths: [194, 194], height: 20, walls: { ...every('plain'), front: 'plate' } }), 'tray', /towards every corner\. Do without the tray\. Then there is more to change: The front faceplate needs a height of 30\.6 mm inside\. /],
    // What a ledge takes from the sections of the box, with what would do about that.
    [{ tray: true, trayRest: 'ledge', dividers: true, columns: 11 }, 'columns', /The tray takes some of the room, so you could also rest it on the dividers or do without it \(under Lift-out trays\)\.$/],
    [{ tray: true, trayRest: 'ledge', stack: [{}, {}], dividers: true, columns: 2, columnWidths: [75, 75] }, 'plan', /but the inside is 146 mm wide\. .* The trays take some of the room, so you could also do without them/],
    [by({ tray: true, trayRest: 'ledge', columnWidths: [196, 192], height: 40 }), 'sectionSizes', /^The columns, the dividers between them, the ledges for the trays and the walls come to 404 mm/],
    // Lifting floors, in sections 36.5 mm wide and 35 deep unless it says otherwise.
    [{ height: 16, liftingFloors: ['s0,0'] }, 'height', /^The tabs of the lifting floor would stand only 9 mm high, and they need 10 mm to hold them by\. Give the box a height of 17 mm, or take this one off\.$/],
    [{ height: 19, lid: true, liftingFloors: ['s0,0'] }, 'height', /a height of 20 mm, do without the lid, or take this one off\.$/],
    [{ dividers: true, columns: 2, rows: 1, raise: 85, liftingFloors: ['s0,0', 's1,0'] }, 'raise', /^The tabs of 2 lifting floors would stand only 8 mm high, .* Raise the front row less, give the box a height of 102 mm, or take these off\.$/],
    [{ dividers: true, columns: 2, fullDividers: false, dividerHeight: 4, liftingFloors: ['s0,0'] }, 'dividerHeight', /^The lifting floor in column 1, front row, could slip over the dividers, which must stand at least 3 mm above it\. Make the dividers at least 5 mm high, or take this one off\.$/],
    [{ dividers: true, liftingFloors: ['s1,0'] }, 'columns', /^The lifting floor in column 2, front row, does not fit\. Its two tabs, 12 mm between them and 15 mm for a finger behind each come to 49\.8 mm, and the section is 36\.5 mm wide\. Give its section a finger cutout /],
    [{ dividers: true, liftingFloors: ['s0,0', 's1,0'] }, 'columns', /^2 lifting floors do not fit\. .* Give their sections a finger cutout in front, .*, or take these off\.$/],
    [{ dividers: true, columns: 10, rows: 1, liftingFloors: ['s0,0'] }, 'columns', /Its tabs must be 15 mm wide, for which it needs 16 mm, and the section is 13\.4 mm wide\. Use 8 columns, /],
    [by({ columnWidths: [40, 40], rowDepths: [30], liftingFloors: ['s0,0'] }), 'sectionSizes', /Make column 1 at least 50\.2 mm wide under Box dimensions|make column 1 at least 50\.2 mm wide under Box dimensions/],
    // Measured by section: two columns of 67 mm and one row of 93, unless it says otherwise.
    ...[null, NaN, 5, -4].map(v => [by({ columnWidths: [67, v] }), 'sectionSizes', /^Column 2 needs a width of at least 12 mm\.$/]),
    [by({ columnWidths: [67] }), 'sectionSizes', /^Column 2 needs/],
    [by({ rows: 2, rowDepths: [11.9, 60] }), 'sectionSizes', /^The front row needs a depth of at least 12 mm\.$/],
    ...[{ rowDepths: [] }, { dividers: false, rowDepths: [2, 50] }].map(more => [by(more), 'sectionSizes', /^The section needs a depth of at least 12 mm\.$/]),
    [by({ columnWidths: [67, 340] }), 'sectionSizes', /^The columns, the dividers between them and the walls come to 417 mm, but the box can be at most 400 mm wide\. Make the columns smaller or use fewer columns\.$/],
    [by({ columnWidths: [195, 199] }), 'sectionSizes', /come to 404 mm, .*\. Make the columns smaller, use fewer columns or make the walls thinner\.$/],
    [by({ lid: true, wall: 4, columnWidths: [195, 200] }), 'sectionSizes', /come to 405 mm, .* or use fewer columns\.$/], // which a lid does not let be thin enough
    [by({ rows: 5, rowDepths: [90, 90, 90, 90, 90] }), 'sectionSizes', /come to 466 mm, .* 400 mm deep\. Make the rows smaller or use fewer rows\.$/],
    [by({ columns: 20, divider: 20, columnWidths: Array(20).fill(12) }), 'sectionSizes', /come to 628 mm, .*\. Use 12 columns\.$/],
    [by({ columns: 20, divider: 20, columnWidths: Array(20).fill(395) }), 'sectionSizes', /\. Make the columns smaller and use fewer of them\.$/], // neither is enough
    [by({ columnWidths: [12, 12] }), 'sectionSizes', /^The columns, .* come to 34 mm, but the box must be at least 50 mm wide\. Make the columns bigger, use 4 columns or make the walls thicker\.$/],
    [by({ dividers: false, columnWidths: [30] }), 'sectionSizes', /^The section and the walls come to 38 mm, but the box must be at least 50 mm wide\. Choose a width from 42 to 392 mm or make the walls thicker\.$/],
    [by({ dividers: false, columnWidths: [500] }), 'sectionSizes', /^The section and the walls come to 508 mm, .* Choose a width from 42 to 392 mm\.$/],
    // To the hundredth, as the outside would refuse it too: 400.4 mm wide, and 49.9 and 19.2 deep.
    [by({ dividers: false, columnWidths: [394], wall: 3.2 }), 'sectionSizes', /come to 400\.4 mm, .* Choose a width from 43\.6 to 393\.6 mm or make the walls thinner\.$/],
    [by({ columnWidths: [20, 21.5], wall: 3.2 }), 'sectionSizes', /come to 49\.9 mm, but the box must be at least 50 mm wide\. Make the columns bigger, use more columns or make the walls thicker\.$/],
    [by({ rowDepths: [13], wall: 3.1 }), 'sectionSizes', /come to 19\.2 mm, .* Choose a depth from 13\.8 to 393\.8 mm, use more rows or make the walls thicker\.$/],
    [by({ dividers: false, rowDepths: [370], wall: 20 }), 'sectionSizes', /Choose a depth from 12 to 360 mm or make/], // never less than a section may be
    [by({ height: 395.9, floor: 4.2 }), 'height', /^Choose a number from 7\.8 to 395\.8, as/],
    [by({ height: 397 }), 'height', /^Choose a number from 8 to 396, as the box with its floor can be 12 to 400 mm high\.$/],
    [by({ height: 394, lid: true }), 'height', /^Choose a number from 5 to 393, as the box with its floor and lid can be 12 to 400 mm high\.$/],
    [by({ height: 14, floor: 8, raise: 10 }), 'raise', /Raise it less, or give the box a height of 15 mm inside/],
    [by({ rowDepths: [20], lid: true }), 'lid', /at least 30 mm deep on the outside/],
    [by({ rowDepths: [20], walls: { ...every('plain'), left: 'plate' } }), 'gallery', /left faceplate needs a depth of 26\.6 mm inside/],
    [by({ rows: 2, rowDepths: [12, 12], walls: { ...every('plain'), left: 'plate' } }), 'gallery', /left faceplate needs a depth of 34\.6 mm on the outside/],
    [{ lid: true, depth: 29 }, 'lid', /30 mm deep/],
    [{ lid: true, lidThickness: 6, walls: { ...every('plain'), front: 'plate' } }, 'lid', /2 mm wider/],
    [{ lid: true, lidText: 'TOO LONG' }, 'lidText', /room for 145.8 × 53.9 mm/, { width: 200, height: 8 }],
    [{ lid: true, depth: 30, lidText: 'HI' }, 'lidText', /room for/, words],
    [{ lid: true, lidThickness: 2, lidText: 'HI', lidTextStyle: 'inset', lidTextDepth: 1.4 }, 'lidTextStyle', /0.8 mm of lid/, words],
    [{ lid: true, lidDecor: 'pattern', lidPatternLine: 8.5 }, 'lidPatternLine', /^The lines of the lid’s pattern are too wide for its size\. Make them thinner or the pattern bigger\.$/],
    [{ lid: true, lidDecor: 'pattern', depth: 30, width: 50 }, 'lidPatternSize', /^The lid has no room for one whole repeat of its pattern\. Make the size of one repeat 10\.5 mm or less, give the box a depth of 31\.1 mm, or choose no pull\.$/],
    [{ lid: true, lidDecor: 'pattern', depth: 30, lidPull: 'none', lidPatternSize: 80 }, 'lidPatternSize', /repeat 17\.5 mm or less, or give the box a depth of 36\.1 mm\.$/], // 24 mm is enough of any
    [{ lid: true, lidDecor: 'pattern', sizeBy: 'inside', depth: 24, wall: 3, width: 50, lidPull: 'scoop' }, 'lidPatternSize', /repeat 5\.5 mm or less, give the box a depth of 31\.1 mm inside, or choose no pull\.$/],
    [{ lid: true, lidDecor: 'picture', depth: 30 }, 'lidDecor', /^From front to back, the lid has 2\.9 mm for a picture, which needs 20 mm\. Give the box a depth of 47\.1 mm, or take the picture off\.$/],
    [{ lid: true, lidDecor: 'picture', sizeBy: 'inside', depth: 40, lidPull: 'scoop' }, 'lidDecor', /has 14\.9 mm .* a depth of 45\.1 mm inside, choose the rounded ridge or no pull, or take the picture off\.$/],
    [{ lid: true, lidDecor: 'picture', step: 0 }, 'step', /number from 0\.1 to 5/], // though no wall has a faceplate
    // A panel round inset text takes 3 mm of the room on each side.
    [{ lid: true, lidDecor: 'pattern', lidText: 'HI', lidTextStyle: 'inset' }, 'lidText', /room for 139.8 × 47.9 mm/, { width: 145, height: 8 }],
    ...[['scoop', /^The thumb scoop needs a lid at least 2.4 mm thick/], ['notch', /^The front notch needs a lid at least 2.4 mm/]].map(([lidPull, reason]) => [{ lid: true, lidThickness: 2.2, lidPull }, 'lidPull', reason]),
    [{ lid: true, lidThickness: 2.4, layer: 0.45, lidPull: 'scoop' }, 'lidPull', /at least 2.7 mm thick/], // in whole layers
    [{ lid: true, lidPull: 'scoop', depth: 50, lidText: 'HI' }, 'lidText', /room for 145.8 × 11.9 mm. Make the text smaller, or choose the rounded ridge or no pull\.$/, { width: 30, height: 12 }],
    [{ lid: true, lidPull: 'notch', depth: 38, lidText: 'HI' }, 'lidText', /^With this pull, there is no room for text on the lid. Make the box deeper, or choose the rounded ridge or no pull\.$/, words],
    // A recess of 10 mm is 10.3 mm wide, and one of 3.5 mm is 3.6 mm deep.
    [{ recesses: true, recessDepth: 3.5 }, 'recessDepth', /^The recesses would leave less than 0\.8 mm of floor above them\. Make them at most 3\.1 mm deep or make the floor at least 4\.4 mm thick \(under Fine-tune\)\.$/],
    [{ recesses: true, floor: 1 }, 'floor', /above them\. Make the floor at least 1\.9 mm thick \(under Fine-tune\)\.$/],
    [{ recesses: true, height: 12, floor: 5, recessDepth: 5 }, 'recessDepth', /above them\. Make them at most 4\.1 mm deep or make the floor at least 5\.9/],
    [{ recesses: true, height: 12, floor: 7, recessDepth: 8 }, 'recessDepth', /above them\. Make them at most 6\.1 mm deep\.$/], // the thicker floor would leave no room
    [{ recesses: true, height: 12, floor: 1, dividers: true, raise: 6 }, 'recesses', /above them\. Switch the recesses off\.$/],
    [{ recesses: true, recessInset: 5 }, 'recessInset', /^The recesses would come within 0\.8 mm of the edge of the base\. Put their centres at least 6 mm from the edges or make them at most 8\.1 mm wide\.$/],
    [{ recesses: true, recessInset: 36 }, 'recessInset', /^The recesses would come within 0\.8 mm of each other\. Put their centres at most 34\.4 mm from the edges, make them at most 6\.9 mm wide or give the box a depth of 83\.1 mm\.$/],
    [{ recesses: true, depth: 22, recessInset: 6.2 }, 'recessWidth', /^The recesses would come within 0\.8 mm of each other\. Make them at most 8\.5 mm wide or give the box a depth of 23\.5 mm\.$/],
    [{ recesses: true, sizeBy: 'inside', depth: 15.2, recessInset: 6.5 }, 'recessInset', /each other\. Put their centres at most 6 mm from the edges, .* a depth of 16\.1 mm inside\.$/],
    [{ height: 30, walls: { ...every('plain'), left: 'plate' } }, 'gallery', /left faceplate needs a height of 34.6 mm/],
    [{ depth: 30, walls: { ...every('plain'), left: 'plate' } }, 'gallery', /left faceplate needs a depth of 34.6 mm/],
    [{ walls: every('ribs'), ribPitch: 3 }, 'ribPitch', /run into each other/],
    [{ walls: every('ribs'), ribWidth: 50, ribPitch: 60, depth: 50 }, 'ribWidth', /too wide/],
    [{ walls: { ...every('plain'), left: 'ribs' }, ribWidth: 50, ribPitch: 60, depth: 50 }, 'ribWidth', /too wide/],
    [{ walls: every('dots'), patternLine: 10 }, 'patternLine', /too wide/],
    [{ height: 20, walls: { ...every('plain'), back: 'dots' } }, 'gallery', /pattern on the back wall needs a height of 20.4 mm/],
    [{ sizeBy: 'inside', depth: 12, wall: 3.8, walls: { ...every('plain'), right: 'dots' } }, 'gallery', /right wall needs a depth of 12.4 mm inside/],
    // Finger cutouts, 25 mm wide and 20 mm deep, of which at least 3 mm of wall is left all round.
    [{ dividers: true, columns: 5, cutouts: ['front0'] }, 'cutoutWidth', /^The cutout in the front wall at column 1 leaves less than 3 mm of wall on each side\. Make cutouts 22\.8 mm wide or less, use fewer columns, give the box a width of 171 mm, or take this one off\.$/],
    [{ dividers: true, columns: 5, cutouts: ['x0,0', 'y2,0', 'back4'] }, 'cutoutWidth', /^2 cutouts leave less .* or take these off\.$/],
    [{ dividers: true, rows: 5, cutouts: ['left0'] }, 'rows', /^The cutout in the left wall at the front row .* side\. Use 2 rows, give the box a depth of 171 mm, or take this one off\.$/], // too narrow for any
    [{ height: 26, cutouts: ['front0'] }, 'cutoutDepth', /^The cutout in the front wall leaves less than 3 mm of wall above the floor\. Make cutouts 19 mm deep or less, give the box a height of 27 mm, or take this one off\.$/],
    [{ sizeBy: 'inside', height: 22, lid: true, cutouts: ['front0'] }, 'cutoutDepth', /a height of 23 mm inside, or take/], // under the lid
    [{ dividers: true, fullDividers: false, dividerHeight: 15, cutouts: ['front0', 'x0,0'] }, 'cutoutDepth', /^The cutout in the divider between columns 1 and 2 at the front row .* Make cutouts 12 mm deep or less, make the dividers 23 mm high, or take/],
    [{ dividers: true, raise: 75, cutouts: ['y0,0', 'x0,1', 'back0'] }, 'cutoutDepth', /^The cutout in the divider between the front row and row 2 at column 1 .* raise the front row less, give the box a height of 102 mm, or/],
    [{ lid: true, cutouts: ['left0'] }, 'lid', /^The left wall holds the lid, .* Take it off, or do without the lid\. You can have one in the front wall\.$/],
    [{ dividers: true, lid: true, walls: { ...every('plain'), front: 'plate' }, cutouts: ['front0', 'back0', 'right1', 'x0,0'] }, 'lid', /^The right and back walls hold the lid, .* Take them off, .* You can have one in any divider\.$/],
    // Holes in the floor, 25 mm wide, with at least 3 mm of floor round them.
    [{ width: 50, wall: 10, floorHoleWidth: 25, floorHoles: ['s0,0'] }, 'floorHoleWidth', /^The hole leaves less than 3 mm of floor on each side\. Make holes 24 mm wide or less, give the box a width of 51 mm, or take this one off\.$/],
    [{ dividers: true, columns: 5, floorHoleWidth: 25, floorHoles: ['s1,1'] }, 'floorHoleWidth', /^The hole in column 2, row 2, leaves less .* Make holes 22\.8 mm wide or less, use fewer columns, give the box a width of 171 mm, or take this one off\.$/],
    [{ dividers: true, rows: 3, floorHoleWidth: 25, floorHoles: ['s0,0', 's3,1'] }, 'floorHoleWidth', /^2 holes leave less .* Make holes 16\.6 mm wide or less, use fewer rows, give the box a depth of 105 mm, or take these off\.$/],
    [{ dividers: true, columns: 6, rows: 3, floorHoleWidth: 25, floorHoles: ['s0,0'] }, 'floorHoleWidth', /^The hole in column 1, front row, leaves less .* Make holes 16\.6 mm wide or less, or take this one off\.$/], // too narrow and too shallow, which no one size of the box puts right
    [{ dividers: true, raise: 20, floorHoleWidth: 25, floorHoles: ['s1,0', 's1,1'] }, 'raise', /^The front row is raised, .* The hole there .* Take it off, or do not raise the front row\.$/],
    [{ dividers: true, raise: 20, floorHoleWidth: 25, floorHoles: ['s1,0', 's2,0'] }, 'raise', /The holes there .* Take them off, /],
    // Removable dividers. The inside has four columns and two rows, with dividers of 2 mm and walls of 4.
    [{ dividers: true, looseDividers: ['x0,0', 'y1,0'] }, 'plan', /^Removable dividers cannot cross or meet, as each needs something fixed to hold its ends\. Keep those from left to right fixed or those from front to back fixed\.$/],
    [{ dividers: true, columns: 3, mergedSections: [[1, 0, 1, 2]], looseDividers: ['x0,0'] }, 'plan', /^The divider between columns 1 and 2 at the front row cannot be held at one end, as there is something fixed on only one side of it\. Make the rest of that divider removable too, or keep it fixed\.$/],
    [{ dividers: true, columns: 3, mergedSections: [[0, 0, 1, 2], [2, 0, 1, 2]], divider: 3, looseDividers: ['x0,0', 'x0,1', 'x1,0', 'x1,1'] }, 'plan', /^The divider between the front row and row 2 at column 2 would stand by itself, as it ends only at removable ones\. Keep one of those fixed\.$/],
    [{ dividers: true, looseDividers: ['x0,0', 'x0,1', 'x2,0'] }, 'divider', /^With slots for removable dividers on both sides of a divider, too little of it is left between them\. The dividers must be at least 3 mm thick, and are 2 mm\. Make the dividers at least 3 mm thick \(under Inside, Fine-tune\) or keep those dividers fixed\.$/],
    [{ dividers: true, divider: 1.8, looseDividers: ['x0,0'] }, 'divider', /^The slots for removable dividers leave too little of the dividers behind them\. The dividers must be at least 1\.9 mm thick, and are 1\.8 mm\. Make the dividers at least 1\.9 mm thick \(under Inside, Fine-tune\), make the gap around moving parts 0\.25 mm or less \(under Print and download\) or keep that divider fixed\.$/],
    [{ dividers: true, wall: 1.2, looseDividers: ['x0,0'] }, 'wall', /^The slots .* the outer walls behind them\. The outer walls must be at least 1\.9 mm thick, and are 1\.2 mm\. Make the outer walls at least 1\.9 mm thick \(under Box dimensions, Fine-tune\) or keep that divider fixed\.$/],
    [{ dividers: true, wall: 3, lid: true, looseDividers: ['x0,1'] }, 'wall', /^With a lid, removable dividers go in past the rim .* at least 4 mm thick, and are 3 mm\. .*, do without the lid or keep that divider fixed\.$/],
    [{ dividers: true, looseDividers: ['x0,0', 'x2,1'], spareSlots: true }, 'divider', /, do without the extra slots or keep/],
    [{ dividers: true, divider: 4, looseDividers: ['x0,0'], spareSlots: true, slotSpacing: 5 }, 'slotSpacing', /^The slots are 4\.6 mm wide and would run into each other\. Space them at least 5\.4 mm apart, or do without the extra slots\.$/],
    [{ dividers: true, fullDividers: false, dividerHeight: 2, looseDividers: ['x0,0'] }, 'dividerHeight', /^The removable dividers would stand only 2 mm above the floor, .* Make the dividers at least 3 mm high or keep them fixed\.$/],
    [{ dividers: true, fullDividers: false, dividerHeight: 21, raise: 20, looseDividers: ['x0,0'] }, 'dividerHeight', /only 1 mm above the raised front row, .* at least 23 mm high, raise the front row less or keep them fixed\.$/],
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
      for (const { name, set } of [{ name: 'the start', set: {} }, ...PRESETS]) {
        same(faults({ ...defaults, ...set }, words), [], name);
        const lidded = { ...defaults, ...set, lid: true }; if (!lidNeeds(lidded)) for (const lidTextStyle of ['raised', 'inset']) same(faults({ ...lidded, lidDecor: 'pattern', lidTextStyle }, words), [], `${name}, with a pattern on the lid`);
      }
    },
    'each rule gives its own reason, and no other': () => {
      for (const [changes, id, reason, letters, faces] of CASES) {
        const found = faults(plain(changes), letters, faces), note = JSON.stringify([changes, found]);
        ok(found.length, `nothing is wrong with ${note}`);
        same(found[0].ids[0], id, note); match(found[0].text, reason);
        same(new Set(found.map(f => f.text)).size, 1, note);
      }
      const names = SETTINGS.map(s => s.name).concat('inks', 'gallery', 'plan', 'trayPlan', 'trayList', 'sectionSizes');
      for (const [changes, , , letters, faces] of CASES) for (const f of faults(plain(changes), letters, faces)) for (const id of f.ids) ok(names.includes(id), `there is no control called ${id}`);
    },
    'a reason names a control in sight, whichever wall is being worked on': () => { // those of one style are not
      for (const [changes] of CASES.filter(([c]) => c.walls && !c.tray)) for (const f of faults(plain(changes))) ok(['gallery', 'width', 'depth', 'sectionSizes', 'lid'].some(id => f.ids.includes(id)), `${f.ids}`);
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
    'numbers that are out of all reason are refused without a wait': () => {
      const start = performance.now();
      for (const s of SETTINGS.filter(s => s.type === 'number' && s.each !== 'face')) for (const v of [NaN, -1e9, 0, 1e-9, 1e9, 1e300]) for (const sizeBy of ['outside', 'section']) ok(Array.isArray(faults(plain({ tray: true, dividers: true, sizeBy, stack: [{}, {}, {}], columnWidths: [40, 40, 40, 40], rowDepths: [40, 40], [s.name]: v }))));
      for (const v of [1e-9, 1e9, 1e300]) for (const list of ['trayColumnWidths', 'trayRowDepths', 'columnWidths', 'rowDepths']) ok(faults(plain({ tray: true, dividers: true, trayColumns: 2, trayRows: 2, [list]: [v] })).length, `${list} ${v}`);
      const took = performance.now() - start; ok(took < 20000, `it took ${took} ms`);
    },
    'with a tray, whether a lid or a style fits is about the box and not about what is wrong with the tray': () => {
      same(lidNeeds(plain({ tray: true, trayRest: 'ledge', height: 32 })), 'a height of 34.6 mm'); same(lidNeeds(plain({ tray: true, trayRest: 'ledge', height: 35 })), ''); same(styleNeeds(plain({ tray: true, trayRest: 'ledge', stack: [{}, { trayColumns: 40 }] }), sides, 'dots'), '');
      same(lidNeeds(plain({ tray: true, height: 49, stack: [{}, {}] })), 'a height of 51.2 mm'); same(lidNeeds(plain({ tray: true, height: 53, stack: [{}, {}] })), '');
    },
    'a raised section says why it can have no hole': () => {
      const bars = changes => holeBars(plain({ dividers: true, ...changes })); same(bars({}), {});
      const raised = bars({ raise: 20, mergedSections: [[0, 0, 1, 2]] }); same(Object.keys(raised), ['s1,0', 's2,0', 's3,0']); match(raised['s1,0'], /raised.* do not raise the front row\.$/);
    },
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
      const kinds = ['inside', 'outside', 'section'].flatMap(sizeBy => [false, true].flatMap(lid => [false, true].flatMap(dividers => ['plain', 'dots', 'plate'].map(style => ({ ...box, sizeBy, lid, dividers, columnWidths: Array(4).fill(12), rowDepths: [12, 12], walls: every(style) })))));
      for (const set of kinds) for (const { ids, text, needs, wall } of faults(set).filter(f => f.needs)) {
        const [size] = Object.keys(needs), lacks = now => { const f = faults(now).find(f => f.wall === wall && f.needs?.[size]); return f ? f.needs[size] - boxFrom(now)[size] : 0; };
        for (const id of ids.filter(id => id !== 'gallery')) {
          const change = id === 'sectionSizes' ? { columnWidths: Array(4).fill(13), rowDepths: [13, 13] } : { [id]: id === 'lid' ? false : ['width', 'depth', 'height', 'wall'].includes(id) ? set[id] + 1 : least[id] };
          ok(lacks({ ...set, ...change }) < lacks(set) - 1e-6, `${id} does not help, ${set.sizeBy}: ${text}`);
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
