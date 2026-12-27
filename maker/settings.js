// Every setting of the box maker, described once: what it is called, its limits,
// what it starts as, where it goes on the page and when it applies. The page
// builds its controls from this list, and reads, checks and saves by it. The box
// itself is worked out from the settings at the end. No page code here.
//
//   name     also the id of its control, and the key it is saved under
//   type     'number', 'switch', 'choice', 'text', 'range' or 'colour'
//   slot     the place on the page that holds it: an element with that data-slot
//   when     the rule in RULES that must hold for it to apply; always, if missing
//   each     true if every faceplate has its own value, not one for the whole box. Those
//            whose names begin with `plate` are about its text, or whether it has any. The
//            rest are about its picture
//   hint     for text: what to show while it is empty
//   options  for a choice: [value, text]. Without them, the page fills them in
//
// Settings with controls of their own kind are in OTHER: the style of each wall, the
// sizes and merged sections of the inside, which edges have a cutout or are removable and
// which sections have a hole in the floor or a lifting floor, as sections.js describes them,
// and the list of filaments.
const MOST_SIZE = 400; // how wide, deep or high a box can be, in mm
const MOST_LINES = 20, LEAST_LINE = 12; // columns or rows of sections, and how wide or deep one must be, in mm
const SETTINGS = (() => {
  const number = (name, label, initial, min, max, step, slot, more) => ({ name, label, type: 'number', initial, min, max, step, slot, ...more });
  const other = type => (name, label, initial, slot, more) => ({ name, label, type, initial, slot, ...more });
  const [toggle, choice, text, colour] = ['switch', 'choice', 'text', 'colour'].map(other);
  const on = when => ({ when }), each = { each: true };
  return [
    choice('sizeBy', 'Measured', 'outside', 'measure', { options: [['outside', 'On the outside'], ['inside', 'On the inside'], ['section', 'By section']] }),
    number('width', 'Width (mm)', 160, 50, MOST_SIZE, 1, 'size', on('asWhole')),
    number('depth', 'Depth (mm)', 80, 20, MOST_SIZE, 1, 'size', on('asWhole')),
    number('height', 'Height (mm)', 100, 12, MOST_SIZE, 1, 'size'),
    number('wall', 'Outer walls (mm)', 4, 0.8, 20, 0.2, 'boxFine'),
    number('floor', 'Floor (mm)', 4, 0.6, 20, 0.2, 'boxFine'),
    choice('boxInk', 'Colour', 'f5', 'boxInk'),

    toggle('dividers', 'Divide into sections', true, 'divide'),
    number('columns', 'Sections across', 4, 1, MOST_LINES, 1, 'sections', on('dividers')),
    number('rows', 'Front to back', 2, 1, MOST_LINES, 1, 'sections', on('dividers')),
    toggle('fullDividers', 'Dividers as tall as the box', true, 'dividers', on('dividers')),
    number('dividerHeight', 'Divider height above the floor (mm)', 50, 1, 400, 1, 'dividers', on('shortDividers')),
    number('divider', 'Divider thickness (mm)', 2, 0.8, 20, 0.2, 'insideFine', on('dividers')),
    number('raise', 'Raise the front row by (mm)', 0, 0, 350, 1, 'dividers', on('dividers')),

    number('cutoutWidth', 'Cutout width (mm)', 25, 10, MOST_SIZE, 1, 'cutouts', on('cutouts')),
    number('cutoutDepth', 'Cutout depth (mm)', 20, 3, MOST_SIZE, 1, 'cutouts', on('cutouts')),
    number('floorHoleWidth', 'Hole diameter (mm)', 20, 5, MOST_SIZE, 1, 'floorHoles', on('floorHoles')), // room for a finger, and small enough at the least for the smallest section
    toggle('spareSlots', 'Extra empty slots', false, 'looseDividers', on('looseDividers')),
    number('slotSpacing', 'Slot spacing, centre to centre (mm)', 20, 4, MOST_SIZE, 1, 'looseDividers', on('spareSlots')),

    toggle('lid', 'Sliding lid', false, 'lid'),
    number('lidThickness', 'Lid thickness (mm)', 3, 2, 8, 0.2, 'lidFine', on('lid')),
    choice('lidPull', 'Pull', 'ridge', 'lidLook', { ...on('lid'), options: [['ridge', 'Rounded ridge'], ['scoop', 'Thumb scoop'], ['notch', 'Front notch'], ['none', 'None']] }),
    choice('lidInk', 'Colour', '', 'lidLook', on('lid')), // no colour means the same as the box
    text('lidText', 'Text on the lid', '', 'lidLook', { ...on('lid'), hint: 'Leave empty for a plain lid' }),
    choice('lidFont', 'Font', 'sans-serif', 'lidLook', on('lidText')),
    toggle('lidTextBold', 'Bold', true, 'lidLook', on('lidText')),
    number('lidTextSize', 'Height of a capital letter (mm)', 10, 3, 200, 0.5, 'lidLook', on('lidText')),
    choice('lidTextStyle', 'Style', 'raised', 'lidLook', { ...on('lidText'), options: [['raised', 'Embossed'], ['inset', 'Inset']] }),
    number('lidTextDepth', 'Letter depth (mm)', 0.6, 0.2, 5, 0.2, 'lidFine', on('lidText')),

    number('patternSize', 'Size of one repeat (mm)', 12, 4, 80, 0.5, 'pattern', on('pattern')),
    number('patternLine', 'Line width (mm)', 1.6, 0.8, 20, 0.1, 'pattern', on('pattern')),
    number('patternDepth', 'How far it stands out (mm)', 1.2, 0.2, 4, 0.1, 'pattern', on('pattern')),
    toggle('patternSwap', 'Swap raised and flat', false, 'pattern', on('pattern')),
    number('ribWidth', 'Rib width (mm)', 3, 0.4, 50, 0.1, 'ribs', on('ribs')),
    number('ribDepth', 'Rib depth (mm)', 1.2, 0.2, 10, 0.1, 'ribs', on('ribs')),
    number('ribPitch', 'Spacing, centre to centre (mm)', 6, 0.8, 100, 0.1, 'ribs', on('ribs')),
    number('frame', 'Frame width (mm)', 7, 6, 40, 0.5, 'frame', on('plates')),
    number('lip', 'Frame lip thickness (mm)', 2, 0.8, 10, 0.2, 'frame', on('plates')),

    choice('plateFrom', 'Made from', 'picture', 'plateFrom', { ...on('plates'), ...each, options: [['picture', 'A picture'], ['text', 'Text']] }),
    text('plateText', 'Text on the faceplate', '', 'plateText', { ...on('plateText'), ...each, hint: 'Leave empty for a plain faceplate' }),
    choice('plateFont', 'Font', 'sans-serif', 'plateText', { ...on('plateWords'), ...each }),
    toggle('plateTextBold', 'Bold', true, 'plateText', { ...on('plateWords'), ...each }),
    number('plateTextSize', 'Height of a capital letter (mm)', 15, 3, 200, 0.5, 'plateText', { ...on('plateWords'), ...each }),
    choice('plateTextStyle', 'Style', 'raised', 'plateText', { ...on('plateWords'), ...each, options: [['raised', 'Embossed'], ['inset', 'Inset']] }), // which is its print order
    choice('plateInk', 'Text colour', 'f3', 'plateText', { ...on('plateWords'), ...each }),
    choice('plateGround', 'Background colour', 'f2', 'plateText', { ...on('plateText'), ...each }),
    { name: 'zoom', label: 'Zoom', type: 'range', initial: 1, min: 1, max: 8, step: 0.01, slot: 'crop', ...on('plates'), ...each },
    choice('fit', 'Fit', 'fill', 'crop', { ...on('plates'), ...each, options: [['fill', 'Crop to the frame'], ['whole', 'Show the whole image']] }),
    colour('behind', 'Border colour', '#ffffff', 'crop', { ...on('plates'), ...each }),
    number('smoothing', 'Smoothing (mm)', 0.3, 0, 3, 0.1, 'detail', on('plates')),
    number('minimum', 'Thinnest detail (mm)', 0.8, 0, 3, 0.1, 'detail', on('plates')),
    number('speck', 'Smallest spot (mm²)', 0.6, 0, 50, 0.1, 'detail', on('plates')),
    choice('colours', 'Number of colours', 0, 'colours', { ...on('platePicture'), ...each }), // 0 is the fewest that work
    number('layer', 'Layer height (mm)', 0.2, 0.05, 0.6, 0.01, 'layers', on('plates')),
    number('thickness', 'Base layer (mm)', 2, 0.8, 10, 0.2, 'layers', on('plates')),
    number('step', 'Height per colour (mm)', 1, 0.1, 5, 0.2, 'layers', on('plates')),

    number('gap', 'Gap around moving parts (mm)', 0.3, 0.1, 1, 0.05, 'gap', on('joins')),
  ];
})();
const OTHER = {
  walls: { front: 'plate', back: 'ribs', left: 'ribs', right: 'ribs' },
  columnWidths: [], rowDepths: [], mergedSections: [], cutouts: [], floorHoles: [], looseDividers: [], liftingFloors: [],
  inks: [['Blue', '#1f55a5'], ['Green', '#2f8049'], ['White', '#f3f2ec'], ['Black', '#1c1c1f'], ['Silver', '#b7bcc2'], ['Grey', '#747a80'], ['Brown', '#754a2b']]
    .map(([name, hex], i) => ({ id: 'f' + i, name, hex, on: true })),
};
// When things apply, given the settings and the wall being worked on, and for what every
// faceplate has for itself, the settings of that one. The page also hides its notes and
// headings by these, with data-when.
const RULES = (() => {
  const walls = (set, test) => Object.values(set.walls).filter(test).length, plates = set => walls(set, w => w === 'plate'), patterned = w => !['plate', 'ribs', 'plain'].includes(w), loose = set => set.dividers && set.looseDividers.length > 0;
  const inUse = set => loose(set) && set.looseDividers.some(id => dividerThere(layoutFrom(set), id));
  return {
    asWhole: set => set.sizeBy !== 'section',
    bySection: set => set.sizeBy === 'section',
    dividers: set => set.dividers,
    shortDividers: set => set.dividers && !set.fullDividers,
    cutouts: set => set.cutouts.length > 0,
    floorHoles: set => set.floorHoles.length > 0,
    looseDividers: loose,
    spareSlots: set => loose(set) && set.spareSlots,
    liftingFloors: set => set.liftingFloors.length > 0,
    lid: set => set.lid,
    lidText: set => set.lid && set.lidText.trim() !== '',
    frontPlate: set => set.walls.front === 'plate',
    raised: set => set.dividers && set.raise > 0,
    ribs: set => walls(set, w => w === 'ribs') > 0,
    ribsHere: (set, wall) => set.walls[wall] === 'ribs',
    pattern: set => walls(set, patterned) > 0,
    patternHere: (set, wall) => patterned(set.walls[wall]),
    plates: set => plates(set) > 0,
    plateHere: (set, wall) => set.walls[wall] === 'plate',
    manyPlates: set => plates(set) > 1,
    platePicture: (set, wall, face) => plates(set) > 0 && face.plateFrom === 'picture',
    plateText: (set, wall, face) => plates(set) > 0 && face.plateFrom === 'text',
    plateWords: (set, wall, face) => plates(set) > 0 && face.plateFrom === 'text' && face.plateText.trim() !== '',
    joins: set => plates(set) > 0 || set.lid || inUse(set) || set.liftingFloors.some(id => sectionThere(layoutFrom(set), id)), // or there would be no fit test either
  };
})();
// ---------- the box ----------
// The plate and lid are a whole number of layers thick.
const wholeLayers = (set, v, least = 1) => Math.round(Math.max(least, Math.round(v / set.layer)) * set.layer * 1000) / 1000;
const lidThickness = set => set.lid ? wholeLayers(set, set.lidThickness) : 0;
// How much bigger the outside is than the inside.
const allowance = set => ({ width: 2 * set.wall, depth: 2 * set.wall, height: set.floor + lidThickness(set) });
// How many columns or rows a number of them stands for. It is kept within its limits, as
// it may be anything while it is typed.
const linesIn = count => Math.min(MOST_LINES, Math.max(1, Math.floor(count) || 1));
// The size of the box the way it is measured, without what `allowance` adds if that is not
// the outside. By section, the width and depth are what the columns and rows come to with
// the dividers between them, and NaN if one has no size. A box without dividers is one
// section with the size of the first column and row.
function measured(set) {
  const { width, depth, height, dividers, divider } = set;
  const span = (count, sizes) => Math.round(Array.from({ length: dividers ? linesIn(count) : 1 }, (_, i) => sizes[i] ?? NaN).reduce((sum, v) => sum + divider + v) * 1000) / 1000;
  return RULES.bySection(set) ? { width: span(set.columns, set.columnWidths), depth: span(set.rows, set.rowDepths), height } : { width, depth, height };
}
// The least and the most a setting may be. The size of the box has the same limits
// whichever way it is measured: on the inside to the whole mm, and by section exactly.
function limitsOf(set, { name, min, max }) {
  const less = set.sizeBy === 'outside' ? undefined : allowance(set)[name];
  if (less === undefined) return [min, max];
  return RULES.bySection(set) ? [Math.max(1, min - less), max - less] : [Math.max(1, Math.floor(min - less)), Math.ceil(max - less)];
}
// How the engine is to clean a faceplate, which filaments its colours have, and in what
// order to print them, as `convert` takes it. Text is drawn in LETTER on BEHIND, whatever
// its filaments, and each of the two is given its own. So text keeps both, even if they
// look much the same. It has no blur or stray spots to take away, and a full stop must
// not go as if it were one, but thin strokes are widened as in a picture. Only a tiny
// letter by itself on a very big plate can still be lost, which the page says.
// `overrides` and `order` of the faceplate are only for its picture.
const LETTER = '#000000', BEHIND = '#ffffff';
function conversionOf(set, face) {
  const { smoothing, minimum, speck } = set, { plateInk: ink, plateGround: ground } = face;
  if (face.plateFrom !== 'text') return { colours: face.colours, overrides: face.overrides, order: face.order, smoothing, minimum, speck };
  return { colours: 2, overrides: { [LETTER]: ink, [BEHIND]: ground }, order: face.plateTextStyle === 'raised' ? [ground, ink] : [ink, ground], smoothing: 0, minimum, speck: 0 };
}
// How the inside is divided, as layOut takes it: one entry for each column and row.
// The only column or row there is has all the space, whatever its size was before.
function layoutFrom({ dividers, columns, rows, columnWidths, rowDepths, mergedSections }) {
  const lines = (count, sizes) => Array.from({ length: linesIn(count) }, (_, i) => count >= 2 ? sizes[i] ?? null : null);
  return dividers ? { columns: lines(columns, columnWidths), rows: lines(rows, rowDepths), merged: mergedSections } : { columns: [null], rows: [null], merged: [] };
}
// Everything about the box in one object, as makeBoxParts takes it. Its size is
// always the outside of its walls, whichever way it is measured.
function boxFrom(set) {
  const typed = measured(set), size = Object.fromEntries(Object.entries(allowance(set)).map(([k, v]) => [k, Math.round((typed[k] + (set.sizeBy === 'outside' ? 0 : v)) * 1000) / 1000]));
  return { ...size, ...Object.fromEntries(['wall', 'floor', 'divider', 'ribWidth', 'ribDepth', 'ribPitch', 'frame', 'lip', 'gap'].map(k => [k, set[k]])),
    walls: { ...set.walls }, pattern: { size: set.patternSize, line: set.patternLine, depth: set.patternDepth, swap: set.patternSwap },
    layout: layoutFrom(set), raise: set.dividers ? set.raise : 0, dividerHeight: set.fullDividers ? null : set.dividerHeight,
    cutouts: set.cutouts.length ? { at: set.cutouts, width: set.cutoutWidth, depth: set.cutoutDepth } : null,
    holes: set.floorHoles.length ? { at: set.floorHoles, width: set.floorHoleWidth } : null,
    loose: RULES.looseDividers(set) ? { at: set.looseDividers, every: set.spareSlots && !(Math.max(size.width, size.depth) > MOST_SIZE) ? set.slotSpacing : null } : null, // extra slots for a size typed by mistake could be without end
    lifts: set.liftingFloors.length ? { at: set.liftingFloors } : null,
    lid: lidThickness(set), pull: set.lid ? set.lidPull : null, text: set.lid && set.lidText.trim() ? { words: set.lidText, font: set.lidFont, size: set.lidTextSize, bold: set.lidTextBold, depth: wholeLayers(set, set.lidTextDepth) * (set.lidTextStyle === 'inset' ? -1 : 1) } : null,
    plate: wholeLayers(set, set.thickness, 2), step: wholeLayers(set, set.step) };
}
// ---------- measuring it another way ----------
// A number that is half typed, such as the thickness of the walls, counts as what it
// starts as, or every size would be lost with it.
const settled = set => ({ ...set, ...Object.fromEntries(SETTINGS.filter(s => s.type === 'number' && !s.each && !Number.isFinite(set[s.name])).map(s => [s.name, s.initial])) });
// What to change so that the same box is measured another way. `insideOf` is the one from
// makeBoxParts. By section, every column and row gets the size it has, and the width and
// depth of the whole go back to their starting values, as they then say nothing. The
// other way round, those that `shared` left automatic are so again, if that still gives
// the same box. It has the two lists as they were before the box was measured by section,
// each only if that is known and no size was typed since. Otherwise sizes that are all equal become automatic, which also gives
// the same box, and any others stay as they are.
function remeasured(given, sizeBy, insideOf, shared) {
  if (sizeBy === given.sizeBy) return {};
  const set = settled(given), b = boxFrom(set), inside = insideOf(b), bySection = sizeBy === 'section', changes = { sizeBy };
  for (const [k, v] of Object.entries(allowance(set))) changes[k] = bySection && k !== 'height' ? SETTINGS.find(s => s.name === k).initial : Math.round((b[k] - (sizeBy === 'outside' ? 0 : v)) * 1000) / 1000 || set[k];
  for (const [list, of] of [['columnWidths', 'columns'], ['rowDepths', 'rows']]) {
    const lines = inside[of], asBefore = sizes => insideOf(boxFrom({ ...set, ...changes, [list]: sizes }))[of].every(({ size }, i) => Math.abs(size - lines[i].size) < 1e-5);
    if (bySection) changes[list] = allSet(set[list], lines); else if (RULES.bySection(set)) changes[list] = shared?.[list] && asBefore(shared[list]) ? shared[list] : equalFreed(set[list], lines.length);
  }
  return changes;
}
// What else to change in a box measured by section once `columns`, `rows` or `dividers` has:
// with another number of sections it grows or shrinks, and divided or not it stays as it is.
function relined(set, changed) {
  if (!RULES.bySection(set)) return {};
  const lined = (sizes, count) => trimmed(changed !== 'dividers' ? resized(sizes, linesIn(count)) : (set.dividers ? parted : joined)(sizes, linesIn(count), settled(set).divider));
  return { columnWidths: lined(set.columnWidths, set.columns), rowDepths: lined(set.rowDepths, set.rows) };
}
