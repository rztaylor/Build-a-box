// The sizes that parts which join must agree on: the frame of a faceplate and its cap, the rims
// that hold the lid, their springs and clicks, and the lid itself. A change here changes the fit.
function makeSizes({ onSide, raisedBy, ceilingOf }) {
  const { min } = Math;
  // Sizes shared by every part. The outer strip of the frame closes the groove
  // at the sides and bottom; the rest of the frame is the lip in front of it.
  const STRIP = 3, SPRING = 0.8, SLIT = 0.7, CLICK = 0.3, NUB_FROM_TOP = 1.4;
  // The lid slides in from the front, over a lower cap on the front frame, and its
  // edge makes up the rest of the frame's top. It sits between two rims, thin at
  // the bottom and leaning in by LEAN at the top.
  const RIM = 1.8, LEAN = 1.2, LID_SPRING = 1.2, LID_CLICK = 0.4;
  const BORDER = 3; // the smooth strip round a patterned wall
  function sizes(b, side = 'front') {
    const reach = b.frame - STRIP, { run } = onSide(b, side); // reach: how far the base layer goes behind the lip
    const lidded = b.lid > 0 && side === 'front', top = b.height - b.frame - b.gap, raised = raisedBy(b);
    return {
      reach, slot: b.plate + b.gap, run, lidded,
      pictureWidth: run - 2 * b.frame - 2 * b.gap, pictureHeight: top - b.frame - b.gap,
      tongueWidth: run - 2 * STRIP - 2 * b.gap, tongueHeight: top - STRIP,
      left: STRIP + b.gap, bottom: STRIP, capAt: top, capHeight: b.frame - (lidded ? b.lid : 0),
      patternHeight: b.height - (lidded ? b.lid : 0) - 2 * BORDER,
      raised, sectionHeight: ceilingOf(b) - b.floor, raisedHeight: ceilingOf(b) - b.floor - raised, // above the floor, and above a raised front row
    };
  }
  // Where the lid is, and where its springs click, measured from the front.
  function lidSizes(b) {
    const z = sizes(b), front = b.walls.front === 'plate' ? -z.slot - b.lip : 0, length = b.depth - RIM - b.gap - front;
    const spring = min(24, length - 10);
    return { front, length, width: b.width - 2 * RIM - 2 * b.gap, left: RIM + b.gap, seat: b.height - b.lid, spring, click: 3 + spring / 2 };
  }

  return { STRIP, CLICK, NUB_FROM_TOP, SLIT, SPRING, RIM, LEAN, LID_CLICK, LID_SPRING, BORDER, sizes, lidSizes };
}
