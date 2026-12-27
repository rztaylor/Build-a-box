// The ready-made boxes on the start screen. Each is only what differs from the
// settings the maker starts with, so everything in it can be changed afterwards.
// Its picture is images/presets/<id>.png: run scripts/presets.mjs after a change.
// No page code here. The part check builds every one of them.
const PRESETS = (() => {
  const all = style => ({ front: style, right: style, back: style, left: style });
  return [
    { id: 'pens', name: 'Pen holder', note: 'Eight sections and a picture on the front', set: {} },
    { id: 'cards', name: 'Card box', note: 'Two decks of playing cards, with a sliding lid', set: { sizeBy: 'inside', width: 92, depth: 46, height: 66, columns: 1, rows: 2, floorHoleWidth: 16, lid: true, lidText: 'CARDS', lidTextSize: 11, walls: all('criss'), patternSize: 10, boxInk: 'f0' } },
    { id: 'tidy', name: 'Desk tidy', note: 'Low dividers for notes, clips and chargers', set: { width: 220, depth: 110, height: 60, columns: 3, rows: 2, fullDividers: false, dividerHeight: 32, walls: all('ribs'), boxInk: 'f1' } },
    { id: 'parts', name: 'Small parts box', note: 'Twenty sections with a lid, for screws or beads', set: { width: 200, depth: 140, height: 40, floor: 2, divider: 1.2, columns: 5, rows: 4, lid: true, walls: all('plain'), boxInk: 'f4' } },
    { id: 'keepsake', name: 'Keepsake box', note: 'One open space, a lid and patterned walls', set: { width: 140, depth: 100, height: 70, dividers: false, lid: true, walls: all('petals'), patternSize: 16, boxInk: 'f2' } },
    { id: 'pot', name: 'Brush pot', note: 'Tall and open, for brushes or utensils', set: { width: 90, depth: 90, height: 120, dividers: false, walls: all('fans'), patternSize: 16, boxInk: 'f6' } },
    { id: 'pictures', name: 'Picture box', note: 'A picture on all four sides', set: { width: 120, depth: 120, height: 100, dividers: false, walls: all('plate'), boxInk: 'f3' } },
    { id: 'plain', name: 'Plain box', note: 'Nothing added. Start from scratch', set: { width: 140, depth: 90, height: 60, dividers: false, walls: all('plain') } },
  ];
})();
