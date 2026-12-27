// The fit test: a short piece of each kind of join a box uses, to print first. A change to a join
// also changes what is made here.
function makeFitTest({
  sizes, solid, box, cap, lid, tidy, slotDepth, BEHIND, HOLDS, panels, looseIn, TAB, risers, stackOf,
  tray, traysIn,
}) {
  const { min, max } = Math;
  // A short piece of each kind of join used, with its own small plate, cap and lid. The
  // lid has the pull of the real one, so that it can be tried too. For removable dividers,
  // whose slots are for `hold`, it is a low box with two slots, and a plate to go in. For
  // lifting floors it is a low box with a cutout on two sides, and a small one to go in, and
  // for a tray one with a ledge, and a small tray with both its finger holds. None of its
  // boxes has recesses.
  function fitTest(b, capped, hold, lifting) {
    const plain = { front: 'plain', right: 'plain', back: 'plain', left: 'plain' }, parts = [];
    const plate = m => { const z = sizes(m); return solid([[0, 0, z.tongueWidth, z.tongueHeight, b.plate], [z.reach, z.reach + b.gap, z.tongueWidth - z.reach, z.tongueHeight, b.plate + b.step]]); };
    if (capped) {
      const m = { ...b, width: 44, height: 2 * b.frame + 16, depth: 5, lid: 0, layout: null, cutouts: null, holes: null, recess: null, loose: null, lifts: null, trays: null, walls: { ...plain, front: 'plate' } };
      parts.push(box(m), plate(m), cap(m));
    }
    if (b.lid) {
      const front = b.walls.front === 'plate' ? 'plate' : 'plain';
      const m = { ...b, width: 44, height: front === 'plate' ? 2 * b.frame + 16 : 8 + b.lid, depth: 36, wall: 3, floor: 1, layout: { columns: [null], rows: [null], merged: [] }, raise: 0, dividerHeight: null, cutouts: null, holes: null, recess: null, loose: null, lifts: null, trays: null, letters: null, lidPattern: null, lidPicture: null, walls: { ...plain, front } };
      parts.push(box(m), lid(m));
      if (front === 'plate') parts.push(cap(m), ...capped ? [] : [plate(m)]);
    }
    if (hold) {
      const least = tidy(slotDepth(b, hold) + BEHIND), wall = hold === HOLDS[0] ? max(3, least) : least; // no thicker, or its slots would be deeper
      const m = { ...b, width: 2 * wall + b.divider + 24, depth: 2 * wall + 14, height: 16, wall, floor: 1, lid: 0, layout: { columns: [null, null], rows: [null], merged: [] }, raise: 0, dividerHeight: null, cutouts: null, holes: null, recess: null, loose: { at: ['x0,0'], every: null }, lifts: null, trays: null, walls: plain };
      parts.push(box(m), panels(m, looseIn(m))[0].mesh);
    }
    if (lifting) {
      const wall = 2, above = 3, height = 1 + above + TAB.grip + TAB.below, around = 2 * (wall + b.gap + b.ease);
      const m = { ...b, width: around + 28, depth: around + 18, height, wall, floor: 1, lid: 0, layout: { columns: [null], rows: [null], merged: [] }, raise: 0, dividerHeight: null, cutouts: { at: ['left0', 'right0'], width: TAB.finger, depth: height - 1 - above }, holes: null, recess: null, loose: null, lifts: { at: ['s0,0'] }, trays: null, walls: plain };
      parts.push(box(m), risers(m)[0].mesh);
    }
    if (b.trays) {
      const wall = 2, around = 2 * (wall + b.trays.clear), layout = { columns: [null], rows: [null], merged: [] }, small = { ...b.trays, floor: 1.6, on: 'ledge', list: [{ depth: TAB.grip, layout }] }, edge = 2 * small.wall;
      const m = { ...b, width: around + 2 * (TAB.finger - small.clear) + edge + 4, depth: around + TAB.least + edge, height: 1 + 3 + stackOf({ trays: small }) + small.below, wall, floor: 1, lid: 0, layout, raise: 0, dividerHeight: null, cutouts: null, holes: null, recess: null, loose: null, lifts: null, trays: small, walls: plain };
      parts.push(box(m), tray(traysIn(m)[0]));
    }
    const positions = new Float32Array(parts.reduce((n, p) => n + p.positions.length, 0));
    let n = 0, edge = 0;
    for (const p of parts) {
      let low = Infinity, high = -Infinity;
      for (let i = 1; i < p.positions.length; i += 3) { low = min(low, p.positions[i]); high = max(high, p.positions[i]); }
      p.positions.forEach((v, i) => { positions[n++] = i % 3 === 1 ? v - low + edge : v; });
      edge += high - low + 6;
    }
    const sum = of => parts.reduce((n, p) => n + p[of], 0);
    return { positions, open: sum('open'), forced: sum('forced'), volume: sum('volume') };
  }

  return { fitTest };
}
