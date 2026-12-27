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
// sizes and merged sections of the inside, as sections.js describes them, and the list
// of filaments.
const MOST_SIZE = 400; // how wide, deep or high a box can be, in mm
const MOST_LINES = 20, LEAST_LINE = 12; // columns or rows of sections, and how wide or deep one must be, in mm
const SETTINGS = (() => {
  const number = (name, label, initial, min, max, step, slot, more) => ({ name, label, type: 'number', initial, min, max, step, slot, ...more });
  const other = type => (name, label, initial, slot, more) => ({ name, label, type, initial, slot, ...more });
  const [toggle, choice, text, colour] = ['switch', 'choice', 'text', 'colour'].map(other);
  const on = when => ({ when }), each = { each: true };
  return [
    choice('sizeBy', 'Measured on the', 'outside', 'measure', { options: [['outside', 'Outside'], ['inside', 'Inside']] }),
    number('width', 'Width (mm)', 160, 50, MOST_SIZE, 1, 'size'),
    number('depth', 'Depth (mm)', 80, 20, MOST_SIZE, 1, 'size'),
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
  columnWidths: [], rowDepths: [], mergedSections: [],
  inks: [['Blue', '#1f55a5'], ['Green', '#2f8049'], ['White', '#f3f2ec'], ['Black', '#1c1c1f'], ['Silver', '#b7bcc2'], ['Grey', '#747a80'], ['Brown', '#754a2b']]
    .map(([name, hex], i) => ({ id: 'f' + i, name, hex, on: true })),
};
// When things apply, given the settings and the wall being worked on, and for what every
// faceplate has for itself, the settings of that one. The page also hides its notes and
// headings by these, with data-when.
const RULES = (() => {
  const walls = (set, test) => Object.values(set.walls).filter(test).length, plates = set => walls(set, w => w === 'plate'), patterned = w => !['plate', 'ribs', 'plain'].includes(w);
  return {
    dividers: set => set.dividers,
    divided: set => set.dividers && set.columns * set.rows > 1,
    shortDividers: set => set.dividers && !set.fullDividers,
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
    joins: set => plates(set) > 0 || set.lid,
  };
})();
// ---------- the box ----------
// The plate and lid are a whole number of layers thick.
const wholeLayers = (set, v, least = 1) => Math.round(Math.max(least, Math.round(v / set.layer)) * set.layer * 1000) / 1000;
const lidThickness = set => set.lid ? wholeLayers(set, set.lidThickness) : 0;
// How much bigger the outside is than the inside.
const allowance = set => ({ width: 2 * set.wall, depth: 2 * set.wall, height: set.floor + lidThickness(set) });
// The least and the most a setting may be. The size of the box has the same limits,
// to the whole mm, whether it is typed in as the outside or the inside.
function limitsOf(set, { name, min, max }) {
  const less = set.sizeBy === 'inside' ? allowance(set)[name] : undefined;
  return less === undefined ? [min, max] : [Math.max(1, Math.floor(min - less)), Math.ceil(max - less)];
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
// The only column or row there is has all the space, whatever its size was before. The
// number of them is kept within its limits, as it may be anything while it is typed.
function layoutFrom({ dividers, columns, rows, columnWidths, rowDepths, mergedSections }) {
  const lines = (count, sizes) => Array.from({ length: Math.min(MOST_LINES, Math.max(1, Math.floor(count) || 1)) }, (_, i) => count >= 2 ? sizes[i] ?? null : null);
  return dividers ? { columns: lines(columns, columnWidths), rows: lines(rows, rowDepths), merged: mergedSections } : { columns: [null], rows: [null], merged: [] };
}
// Everything about the box in one object, as makeBoxParts takes it. Its size is
// always the outside of its walls, whichever way it was typed in.
function boxFrom(set) {
  const size = Object.fromEntries(Object.entries(allowance(set)).map(([k, v]) => [k, Math.round((set[k] + (set.sizeBy === 'inside' ? v : 0)) * 1000) / 1000]));
  return { ...size, ...Object.fromEntries(['wall', 'floor', 'divider', 'ribWidth', 'ribDepth', 'ribPitch', 'frame', 'lip', 'gap'].map(k => [k, set[k]])),
    walls: { ...set.walls }, pattern: { size: set.patternSize, line: set.patternLine, depth: set.patternDepth, swap: set.patternSwap },
    layout: layoutFrom(set), raise: set.dividers ? set.raise : 0, dividerHeight: set.fullDividers ? null : set.dividerHeight,
    lid: lidThickness(set), pull: set.lid ? set.lidPull : null, text: set.lid && set.lidText.trim() ? { words: set.lidText, font: set.lidFont, size: set.lidTextSize, bold: set.lidTextBold, depth: wholeLayers(set, set.lidTextDepth) * (set.lidTextStyle === 'inset' ? -1 : 1) } : null,
    plate: wholeLayers(set, set.thickness, 2), step: wholeLayers(set, set.step) };
}
