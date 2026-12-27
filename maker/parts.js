// The parts of a design, described once: what each is called, its printed size
// and weight, its file, and how it is shown together, taken apart and alone. The
// list on the page, the preview and the downloads all come from this. To give a
// new part a place in all of them, add it to describeParts. Which view to show,
// as parts come and go and sections are opened, is worked out here too, and
// whether a part fits the printer's bed. No page code here, and no geometry: the
// meshes and the sizes of the box come from makeBoxParts.
//
//   key       the part's name in the code, and the view that shows it alone
//   name      what it is called on the page
//   note      what else to know when printing it, if anything
//   file      the name of its STL file, without the ending
//   mesh      its triangles, as they print
//   size      width, depth and height as it prints, in mm
//   weight    at most how many grams of PLA one of it takes
//   sections  the sections of the page in which it may stay on show alone. Other
//             sections may change it too, but are better seen on the whole box
//   stands    true if it prints standing as it is used, so that a view of the whole
//             box suits it too
//   cure      what to try if the mesh turns out to have gaps
//   wall      for a faceplate, the wall it goes on, and 'lid' for a lid with a picture
//   look      how the viewer should draw it: its colours by height, and so on
//   at        where each copy sits in the finished box, and how far it lifts when
//             the box is taken apart. Empty if it is not part of the box. It may have
//             `names`, by which that copy can be left out of a view

const printedSize = positions => {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  positions.forEach((v, i) => { low[i % 3] = Math.min(low[i % 3], v); high[i % 3] = Math.max(high[i % 3], v); });
  return high.map((v, i) => v - low[i]);
};
// How a part of this `size` fits on the printer's `bed`, both as width, depth and
// height in mm. A direction of the bed that is null is not checked. The part stays
// lying as it prints, but may be turned on the bed.
//   turn   how far to turn it, in degrees: 0 if it fits as it lies, else 90 if that
//          does, else the whole angle with the most room to spare. Either direction
//          of turn will do, as only its width and depth are looked at
//   over   null if it fits. Otherwise how much it is over in width, depth and height,
//          and `turn` is 0 or 90, whichever is least over, or 0 if they are equal
// It counts in whole tenths, as sizes are shown, so nothing is too big by an amount
// that cannot be seen.
function fitOnBed([width, depth, height], bed) {
  const past = (...size) => size.map((v, i) => bed[i] === null ? 0 : Math.round((v - bed[i]) * 10)), total = over => over.reduce((sum, v) => sum + v, 0);
  const [asIs, turned] = [past(width, depth, height), past(depth, width, height)].map(way => way.map(v => Math.max(0, v)));
  if (!total(asIs)) return { turn: 0, over: null };
  if (!total(turned)) return { turn: 90, over: null };
  let turn = 0, least = 1; // the first whole tenth that is too far
  for (let angle = 1; angle < 90 && !asIs[2]; angle++) {
    const c = Math.cos(angle * Math.PI / 180), s = Math.sin(angle * Math.PI / 180), furthest = Math.max(...past(width * c + depth * s, width * s + depth * c));
    if (furthest < least) { turn = angle; least = furthest; }
  }
  if (turn) return { turn, over: null };
  const better = total(turned) < total(asIs);
  return { turn: better ? 90 : 0, over: (better ? turned : asIs).map(v => v / 10) };
}
// What fitOnBed found, in words. Nothing if the part fits as it lies.
function wordsForFit({ turn, over }) {
  if (!over) return turn === 0 ? '' : turn === 90 ? 'Fits if turned a quarter turn' : `Fits if turned about ${turn}° on the bed`;
  const [wide, deep, tall] = over, each = [[wide, 'wide'], [deep, 'deep'], [tall, 'tall']].filter(([v]) => v).map(([v, way]) => `${v} mm too ${way}`), last = each.pop();
  return `Too big for the printer: ${each.length ? `${each.join(', ')} and ` : ''}${last}${turn && (wide || deep) ? ', even when turned a quarter turn' : ''}`;
}
// What to say of the parts in the `list` that have gaps in them, or faces that could only be
// filled by force, and so cannot be downloaded: which they are, and what may help. Nothing if
// there are none.
const wordsForGaps = list => list.filter(p => !isSound(p.mesh)).map(p => `There are gaps in the ${p.name[0].toLowerCase()}${p.name.slice(1)}. Try ${p.cure}.`).join(' ');
const grams = volume => Math.round(volume / 1000 * 1.24);

// `meshes` is what makeBoxParts made from `box`. `plates` has the name and mesh of
// the faceplate of each wall that has one, and whether it shows `text`, `picture` the levels of
// the picture on the lid, if it has one, `colours` those of the box and the lid, and `sizes` is
// the one from makeBoxParts.
function describeParts({ box, meshes, plates, picture, colours, layer, sizes }) {
  const sides = Object.keys(plates), list = [], high = box.height * 0.75;
  const plain = hex => ({ levels: [{ to: 1e3, hex }], layer }), capital = text => text[0].toUpperCase() + text.slice(1), forPicture = 'more smoothing for its picture, or a slightly different crop', changing = levels => `${levels.length - 1} filament change${levels.length === 2 ? '' : 's'}`;
  const add = (key, name, file, mesh, { at = [], look = plain(colours.box), sections = [], stands = false, wall = null, note = '', cure = 'a slightly different size for the box' } = {}) => list.push({
    key, name, file, mesh, at, look, sections, stands, wall, cure, size: printedSize(mesh.positions), weight: Math.max(1, grams(mesh.volume)),
    note: [at.length > 1 && `Print ${at.length}`, note].filter(Boolean).join('. '),
  });
  // Which way each wall faces: the cosine and sine of its turn, and its left end.
  const FACING = { front: [1, 0, 0, 0], right: [0, 1, 1, 0], back: [-1, 0, 1, 1], left: [0, -1, 0, 1] };
  const inFrame = (side, up, lift) => { // stands in the frame of a wall, midway in its slot
    const [c, s, right, far] = FACING[side], { left } = sizes(box, side), out = box.gap / 2;
    return { spin: [c, s], shift: [c * left + s * out + right * box.width, up, c * out - s * left - far * box.depth], lift };
  };

  add('box', 'Box', 'box', meshes.box, {
    sections: ['box', 'inside', 'walls'], stands: true, look: { ...plain(colours.box), body: [box.width, box.depth, box.height] },
    at: [{ upright: true, shift: [0, 0, 0], lift: 0 }],
  });
  const loose = Object.keys(meshes).filter(key => key.startsWith('divider-')), standing = ({ at: [x, y, z], along, turned }, [length, , thick]) => { // on its lower edge, which is in front as it lies
    const back = turned ? length : 0; // it begins at its other end
    return { ...along === 'x' ? { spin: [turned ? -1 : 1, 0], shift: [x + back, z, turned ? -y : -y - thick] } : { spin: [0, turned ? -1 : 1], shift: [turned ? x + thick : x, z, -y - back] }, lift: high };
  };
  const lifting = Object.keys(meshes).filter(key => key.startsWith('lift-')), lyingIn = ({ at: [x, y, z], along, turned }, [length, width]) => { // flat, as it prints, or turned round to the left
    const [spin, across, back] = along === 'x' ? turned ? [[-1, 0], length, width] : [[1, 0], 0, 0] : turned ? [[0, -1], 0, length] : [[0, 1], width, 0]; // and how far its first corner then is from the lowest
    return { upright: true, spin, shift: [x + across, z, -y - back], lift: high * 1.35 };
  };
  for (const [keys, name, file, placed] of [[loose, 'Removable divider', 'box-divider', standing], [lifting, 'Lifting floor', 'box-lifting-floor', lyingIn]]) keys.forEach((key, i) => {
    const mesh = meshes[key], size = printedSize(mesh.positions), many = keys.length > 1;
    add(key, `${name}${many ? ` ${i + 1}` : ''}`, `${file}${many ? `-${i + 1}` : ''}`, mesh, { sections: ['inside'], at: mesh.places.map(place => placed(place, size)) });
  });
  // The trays go up past the faceplates, or the tabs of the lifting floors, each a little
  // higher than the one below it. They are called by their numbers if they are not all alike.
  const trays = Object.keys(meshes).filter(key => key.startsWith('tray-')), stacked = trays.reduce((n, key) => n + meshes[key].places.length, 0), trayUp = lifting.length ? 1.7 : 1.3, apart = box.height * 0.18;
  for (const key of trays) {
    const { places } = meshes[key], numbers = places.map(p => p.number), which = trays.length > 1 ? ` ${numbers.length > 1 ? `${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}` : numbers[0]}` : '';
    add(key, `Lift-out tray${numbers.length > 1 && which ? 's' : ''}${which}`, `box-tray${trays.length > 1 ? '-' + numbers[0] : ''}`, meshes[key], {
      sections: ['tray'], at: places.map(({ at: [x, y, z], number }) => ({ upright: true, shift: [x, z, -y], lift: high * trayUp + (stacked - number) * apart, names: ['trays', `tray ${number}`] })),
    });
  }
  if (meshes.lid) {
    const [x, y, z] = meshes.lid.at, raised = (box.lidPattern || box.text)?.depth;
    add('lid', 'Sliding lid', 'box-lid', meshes.lid, {
      ...box.lidPicture ? { cure: forPicture } : raised && { cure: `a slightly different size for its ${box.lidPattern ? 'pattern' : 'text'}` },
      ...picture ? { sections: ['lid', 'picture'], wall: 'lid', note: changing(picture), look: { levels: picture, layer } }
        : { sections: ['lid'], look: { ...plain(colours.lid), mark: raised && [box.lid + raised, raised > 0 ? 1.35 : 0.75] } },
      at: [{ upright: true, shift: [x, z, -y], lift: high * ((meshes.frontCap ? 1.6 : 1.35) + (stacked ? trayUp - 0.9 : 0)) + Math.max(0, stacked - 1) * apart }],
    });
  }
  for (const side of sides) {
    const { name, mesh, text } = plates[side], { levels, map, W, H } = mesh, z = sizes(box, side);
    add(side, sides.length > 1 ? `${capital(side)} faceplate` : 'Faceplate', `${name}${sides.length > 1 ? '-' + side : ''}-faceplate`, mesh, {
      sections: ['walls', 'picture'], wall: side, note: changing(levels), cure: text ? 'a slightly different size for its text' : forPicture,
      look: { levels, layer, map, W, H, size: [z.tongueWidth, z.tongueHeight] }, at: [inFrame(side, z.bottom, high)],
    });
  }
  const caps = [['cap', 'box-cap', ['front', 'back']], ['sideCap', 'box-side-cap', ['left', 'right']], ['frontCap', 'box-front-cap', ['front']]].filter(([key]) => meshes[key]);
  for (const [key, file, pair] of caps) { // the front one is a part of its own under a lid
    const on = pair.filter(side => sides.includes(side) && sizes(box, side).lidded === (key === 'frontCap'));
    add(key, caps.length > 1 ? `${capital(on.join(' and '))} cap` : 'Cap', file, meshes[key], {
      sections: ['walls'], note: key === 'frontCap' ? 'Goes under the lid' : '', at: on.map(side => inFrame(side, sizes(box, side).capAt, high * 1.35)),
    });
  }
  if (meshes.fitTest) add('fitTest', 'Fit test', 'box-fit-test', meshes.fitTest, { cure: 'a slightly different gap' });
  return list;
}

// The views there are: the finished box, the box taken apart if it comes apart, and
// each part alone, by its key.
const viewsOf = list => ['together', ...list.some(p => p.at.some(place => place.lift)) ? ['apart'] : [], ...list.map(p => p.key)];
// The sections that design the box. Opening one of these brings the box back, unless
// the part shown alone belongs there. Any other section leaves the view as it is.
const DESIGNING = ['box', 'inside', 'tray', 'lid', 'walls', 'picture'];
// Which view to show when `view` is wanted, always one that exists. `section` is the
// section being opened, if one is, and `wall` the wall being picked to work on.
function viewFor(list, view, { section, wall } = {}) {
  const part = list.find(p => p.key === view);
  if (!part) return viewsOf(list).includes(view) ? view : 'together';
  if (wall && !part.stands) return part.wall && list.find(p => p.wall === wall)?.key || 'together';
  return DESIGNING.includes(section) && !part.sections.includes(section) ? 'together' : view;
}

// What the viewer should show: 'together', 'apart' or one part by its key, lying
// as it prints. Parts named in `hidden`, by their key or by one of the `names` of a
// place, are left out of the finished box.
function partsToDraw(list, view, hidden = []) {
  const alone = list.find(p => p.key === view), drawn = (p, place) => ({ ...p.look, positions: p.mesh.positions, ...place });
  if (alone) return [drawn(alone, { upright: true, shift: [0, 0, 0] })];
  return list.filter(p => !hidden.includes(p.key)).flatMap(p => p.at.filter(({ names = [] }) => !names.some(name => hidden.includes(name))).map(({ lift, names, shift: [x, y, z], ...way }) =>
    drawn(p, { ...way, shift: [x, y + (view === 'apart' ? lift : 0), z] })));
}
