// The check of the rules that say whether a box can be made, run by check.mjs: that
// what the page starts with can be made, that each rule gives its reason beside the
// right controls, and that a wall style or a lid is refused only when the box is too
// small for it, with the size that would do.
// It is given the maker's own functions and says what is wrong, if anything. The checks on
// one feature are in rules/, and a case for every rule and the rest are here.
import { deepStrictEqual as same, ok, match } from 'node:assert';
import { trayed } from './check-tray.mjs';
import { sectionTests } from './rules/sections.mjs';
import { openingTests } from './rules/openings.mjs';
import { dividerTests } from './rules/dividers.mjs';
import { trayTests } from './rules/trays.mjs';
import { liftTests } from './rules/lifts.mjs';
import { lidTests } from './rules/lid.mjs';
import { recessTests } from './rules/recesses.mjs';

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


  // What the checks on one feature, in rules/, are given.
  const given = {
    faults, styleNeeds, lidNeeds, cutoutBars, holeBars, looseBars, RULES, insideOf, limitsOf, resized,
    remeasured, boxFrom, SETTINGS, TRAY_START, PRESETS, defaults, sides, styles, every, plain, first, fine,
    by, patterns, words, W, H, worded, plated, heightIn, CASES,
  };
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
    'numbers that are out of all reason are refused without a wait': () => {
      const start = performance.now();
      for (const s of SETTINGS.filter(s => s.type === 'number' && s.each !== 'face')) for (const v of [NaN, -1e9, 0, 1e-9, 1e9, 1e300]) for (const sizeBy of ['outside', 'section']) ok(Array.isArray(faults(plain({ tray: true, dividers: true, sizeBy, stack: [{}, {}, {}], columnWidths: [40, 40, 40, 40], rowDepths: [40, 40], [s.name]: v }))));
      for (const v of [1e-9, 1e9, 1e300]) for (const list of ['trayColumnWidths', 'trayRowDepths', 'columnWidths', 'rowDepths']) ok(faults(plain({ tray: true, dividers: true, trayColumns: 2, trayRows: 2, [list]: [v] })).length, `${list} ${v}`);
      const took = performance.now() - start; ok(took < 20000, `it took ${took} ms`);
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
    ...[sectionTests, openingTests, dividerTests, trayTests, liftTests, lidTests, recessTests].reduce((all, more) => ({ ...all, ...more(given) }), {}),
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
