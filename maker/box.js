// Puts the box's parts together from the files in geometry/, each of which makes one kind of
// thing: the box, its sliding lid, the trays that lift out of its top, the dividers that can be
// taken out, the floors that lift out, the caps that close its frames, and a small fit test.
//
// BOX_PIECES has their functions, in an order in which each comes after those it uses. Each
// takes what it needs by name and gives back what others may use. The page also runs all of
// them inside its Web Worker, as the text that `boxPartsText` gives. So they may use nothing
// but what they are given. A new piece goes in the list here, and in index.html.
const BOX_PIECES = [makeShapes, makeInside, makeSizes, makeOpenings, makeDividers, makeLifts, makeTrays, makePulls, makeLids, makeShell, makeFitTest];
const boxPartsText = () => `${[...BOX_PIECES, makeBoxParts].join('\n')}\nconst BOX_PIECES = [${BOX_PIECES.map(piece => piece.name).join(', ')}];`;

// `solid` comes from the shared engine and turns rectangles into a mesh, and `patterns` is the
// gallery for the walls and the lid. Without them there are only numbers, and no parts.
function makeBoxParts(solid, patterns) {
  const made = { solid, patterns };
  for (const piece of BOX_PIECES) Object.assign(made, piece(made));
  const { SIDES, BEHIND, TAB, sizes, box, cap, makeLid, looseIn, panels, risers, trayParts, fitTest } = made;

  // Everything but the faceplates. Opposite walls share a size of cap, except
  // that the front one is lower under a lid.
  function make(b) {
    const capped = SIDES.filter(s => b.walls[s] === 'plate' && !sizes(b, s).lidded), parts = { box: box(b) };
    if (b.lid) parts.lid = makeLid(b);
    for (const [name, pair] of [['cap', ['front', 'back']], ['sideCap', ['right', 'left']]]) if (capped.some(s => pair.includes(s))) parts[name] = cap(b, pair[0] === 'front' ? 'back' : 'right');
    if (b.lid && b.walls.front === 'plate') parts.frontCap = cap(b, 'front');
    const loose = b.loose && looseIn(b); if (loose) for (const { id, mesh } of panels(b, loose)) parts['divider-' + id] = mesh;
    const lifting = risers(b); for (const { id, mesh } of lifting) parts['lift-' + id] = mesh;
    for (const { id, mesh } of trayParts(b)) parts['tray-' + id] = mesh;
    if (capped.length || b.lid || loose || lifting.length || b.trays) parts.fitTest = fitTest(b, capped.length > 0, loose?.hold, lifting.length > 0);
    return parts;
  }

  // What the page, the rules and the list of parts may use.
  const { lineUp, layOut, spaceIn, insideOf, floorOf, isRaised, holeIn, holesOf, recessesOf, cutoutBar, cutoutOn, slotWidth, postsOf, thickFor, liftsIn, traysIn, restOf, stackOf, trayHeld, lidRoom, patternLack, pictureRoom, pullArea, leastLid, onSide } = made;
  return { sizes, lineUp, layOut, spaceIn, insideOf, floorOf, isRaised, holeIn, holesOf, recessesOf, cutoutBar, cutoutOn, slotWidth, slotBehind: BEHIND, postsOf, looseIn, thickFor, liftsIn, liftTab: TAB, traysIn, restOf, stackOf, trayHeld, lidRoom, patternLack, pictureRoom, pullArea, leastLid, onSide, sides: SIDES, make, makeLid };
}
