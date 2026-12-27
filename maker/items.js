// The things a box can be started from, instead of a ready-made box or a size: how much
// room one of each needs, how several are arranged, and which aids help to get it out.
// `itemSettings` turns an item and how many there are into ordinary settings, which can
// all be changed afterwards. A design does not know that it began here. No page code. The
// part check makes the box of every item, for every number of it.
//
//   id, name     its name is also that of the design it starts
//   many         what is counted
//   least, most, first   how many there can be, and the number to begin with. The most
//                still fits a bed of 220 by 220 mm
//   assumes      what one of them is taken to be, with its size and the room it gets
//   holds        how they go into the box and come out again
//   size         what goes into one section, as it lies or stands there: width, depth and
//                height in mm
//   room         how much bigger the section is, so that it goes in and out easily. The
//                height is then rounded up to a whole mm. It is below zero if the item is
//                to stand out of the top
//   each         how many go into one section, if not one
//   piles        the most sections there are, if the rest is piled up in them
//   sections     the fewest sections there are, if not one
//   across       the most sections side by side
//   joins        true if a section that would be left over is merged with its neighbour. If
//                not, it stays as a spare one
//   cutout       how wide the finger cutouts are, if there are any: in the front wall, and in
//                the dividers behind it. They go down nearly to the floor. No other wall has
//                one, or a lid could not be added
//   hole         how wide a hole in the floor each section has, if any
const ITEMS = (() => {
  const OTHERS = ' These are the usual sizes, but there are others, so measure yours.';
  // With another deck in front there is no room for a finger in the cutout of a divider,
  // so a deck in the back row needs the hole as well.
  const deck = { many: 'decks', least: 1, most: 6, first: 2, room: [3, 3, 3], across: 3, cutout: 25, hole: 25, holds: 'Each deck lies flat. Push it up through the hole in the floor. With nothing in front of it, you can also grip it through the gap.' };
  return [
    { ...deck, id: 'cards', name: 'Playing cards', size: [63.5, 89, 54 * 0.3], assumes: 'A deck is 54 cards of 63.5 × 89 mm, about 0.3 mm thick each, without their packet. Its section is 3 mm bigger each way.' + OTHERS },
    { ...deck, id: 'sleeved', name: 'Playing cards in sleeves', size: [66, 91, 60 * 0.6], assumes: 'A deck is 60 cards in sleeves of 66 × 91 mm, about 0.6 mm thick each. Its section is 3 mm bigger each way.' + OTHERS },
    { id: 'sticky', name: 'Sticky notes', many: 'pads', least: 1, most: 12, first: 4, size: [76, 76, 10], room: [4, 4, 3], piles: 2, across: 2, cutout: 40,
      assumes: 'A pad is 100 notes of 76 × 76 mm, about 10 mm thick. Its section is 4 mm wider and deeper.' + OTHERS, holds: 'Two or more pads make two piles. Peel the notes off through the gap in front.' },
    { id: 'index', name: 'Index cards', many: 'packs of 100', least: 1, most: 6, first: 3, size: [127, 100 * 0.2, 76], room: [4, 10, -26], across: 1,
      assumes: 'Cards are 127 × 76 mm (5 × 3 inches), about 0.2 mm thick each. A section is 4 mm wider, with 10 mm to leaf through.' + OTHERS, holds: 'They stand on their long edge, 100 to a section, and stick out 26 mm.' },
    // Five of 10 mm take 24.2 mm with one in the middle, and with 2 mm more for each pen 29 mm.
    { id: 'pens', name: 'Pens and pencils', many: 'pens', least: 5, most: 60, first: 20, size: [24.2, 24.2, 190], room: [5.8, 5.8, -90], each: 5, sections: 4, across: 4, // fewer sections would fall over
      assumes: 'Pens are up to 10 mm thick, with 2 mm of room for each, and up to 190 mm long, as a new pencil is.', holds: 'They stand upright, five to a section of 30 × 30 mm, and the longest stick out 90 mm.' },
    { id: 'small', name: 'Small loose items', many: 'kinds', least: 2, most: 20, first: 8, size: [40, 40, 25], room: [0, 0, 0], across: 5, joins: true,
      assumes: 'Things such as screws, beads or clips, up to 30 mm long.', holds: 'Each kind has at least 40 × 40 mm and is 25 mm deep: room for two fingers, and for about 40 ml.' },
  ];
})();
// What to know about a lid, if the item stands out of the box: with one, it would not close.
const itemNote = ({ name, size, room }) => room[2] < 0 ? `${name} stick out of this box, so a lid would not close over them. For a lid, first make the usable height at least ${size[2] + 1} mm, under Box dimensions. That is from the floor to the underside of the lid.` : '';

// How many columns and rows for this many sections: few to spare, and not too long and
// narrow. There are never more rows than columns, unless there may only be one column. Of two
// that are as good, it takes the one with more columns.
function gridFor(sections, across) {
  if (across === 1) return [1, sections];
  let best = null, least = Infinity;
  for (let columns = 1; columns <= across; columns++) {
    const rows = Math.ceil(sections / columns), cost = 2 * (columns * rows - sections) + columns - rows;
    if (rows <= columns && cost <= least) { best = [columns, rows]; least = cost; }
  }
  return best;
}

// The settings for this many of an item, on top of those the maker starts with. The box is
// measured by section, so its outside follows. The walls are plain, as the faceplate that a
// box starts with in front goes with neither a cutout nor a low box.
function itemSettings({ size, room, each = 1, piles = Infinity, sections: fewest = 1, across, joins, cutout, hole }, count) {
  const LEFT = 4; // mm of the wall below a cutout. The rules ask for 3
  const sections = Math.max(fewest, Math.min(piles, Math.ceil(count / each))), [columns, rows] = gridFor(sections, across), spare = columns * rows - sections;
  const high = piles < Infinity ? Math.ceil(count / sections) : 1, height = Math.ceil(size[2] * high + room[2] - 1e-6);
  const many = (n, of) => Array.from({ length: n }, (_, i) => of(i)), cells = many(columns, c => many(rows, r => `${c},${r}`)).flat();
  return {
    sizeBy: 'section', columns, rows, columnWidths: many(columns, () => size[0] + room[0]), rowDepths: many(rows, () => size[1] + room[1]), height, walls: { front: 'plain', right: 'plain', back: 'plain', left: 'plain' },
    ...joins && { mergedSections: many(spare, row => [columns - 2, row, 2, 1]) },
    ...cutout && { cutouts: [...many(columns, c => `front${c}`), ...cells.filter(cell => !cell.endsWith(`,${rows - 1}`)).map(cell => `y${cell}`)], cutoutWidth: cutout, cutoutDepth: height - LEFT },
    ...hole && { floorHoles: cells.map(cell => `s${cell}`), floorHoleWidth: hole },
  };
}
