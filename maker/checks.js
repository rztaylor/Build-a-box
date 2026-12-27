// Whether a box can be made from the settings: every rule that says it cannot, with
// the reason in words and the controls that could put it right. The same rules say
// what a wall style or a lid would need before it can be chosen. No page code here,
// and no geometry: the sizes of the box come from makeBoxParts. The settings, their
// limits, when each applies and the box they describe come from settings.js. What a
// column, row, edge or section is called, which columns or rows an edge runs along, and
// what another number of them or another size does to their sizes, comes from sections.js.
//
// The rules on one feature are in a file of its own in checks/, and those on the walls, the
// faceplates and the sizes of the box are here, where all are put in order. CHECK_PIECES has the
// functions of those files. Each takes what it needs by name, from makeBoxParts or from the
// pieces before it. A way out is only offered if it leaves nothing else wrong, so the rules also
// ask about one another. That goes through `rules`, which has them all by the time one is asked.
const CHECK_PIECES = [makeWording, makeLineChecks, makeOpeningChecks, makeRecessChecks, makeDividerChecks, makeLiftChecks, makeTrayChecks, makeLidChecks];

function makeChecks(boxParts) {
  const rules = { ...boxParts };
  for (const piece of CHECK_PIECES) Object.assign(rules, piece(rules, rules));
  const {
    sizes, lineUp, spaceIn, insideOf, lidRoom, leastLid, onSide, sides, ROOM, ENOUGH, LID_WALL, CLEAR, number, rounded, lack, SPOKEN, inWords, settingOf,
    WAYS, linesOf, sizesFault, sectionFault, CUTOUTS, HOLES, roomFault, rimFault, cutoutBars, shaftFault, holeBars, recessLacks, RECESS_FAULTS, recessFault,
    looseFault, looseBars, liftFault, trayFault, blameTrays, otherPulls, lidDecorLacks, lidDecorFaults,
  } = rules;

  // Everything wrong with the settings, the most basic first, as only the first is
  // shown. `letters` has the width and height of the text on the lid, if it has any.
  // `faces` has what each faceplate has for itself, by its wall, with the `letters` of its
  // own text. Without it, only the box itself is looked at. What is wrong with the
  // trays themselves is only looked at once the rest is right.
  //   ids     the controls that could put it right, by id, the likeliest first. Each
  //           must help on its own
  //   text    the reason, in words
  //   needs   the least width, depth, height or wall that would do, if that is what
  //           is wrong. Sizes are those of the outside of the box
  //   wall    the wall whose style is at fault, if it is one
  //   face    the wall whose faceplate the reason is about, if that has settings of its own
  //           among `ids`. They must be those of this wall
  //   tray    true if it is about the trays themselves, and `at` the place in the list of the
  //           one it is about, if it is about one. Then `ids` and `line` are about that one
  //   lid     true if it would not be wrong, or not as wrong, without the lid
  //   line    whose sizes are at fault: `of` is 'columns' or 'rows', and `at` the place
  //           of the one, or nothing if it is all those that are set. Or it is about
  //           what some have: `of` is 'edges' or 'sections', `at` their ids and `list` the
  //           setting that has those with it
  function faults(set, letters, faces = {}) {
    const found = [...otherFaults(set, letters, faces), ...[looseFault(set, letters, faces)].filter(Boolean)], [first, ...rest] = found;
    return set.tray && first && !first.tray && !first.typed ? [blameTrays(set, first, letters, faces), ...rest] : found;
  }
  // Why trays leave no height for what is under them, in a box measured by section. It is for
  // the height that was typed, or for the least there can be if that is none.
  const depthsWrong = set => { const { min, max } = settingOf('trayDepth'); return !set.trays.every(t => t.trayDepth >= min && t.trayDepth <= max); };
  function overFault(set, letters, faces, bare) {
    if (bare) return { ids: ['tray'], text: '', tray: true, over: true };
    const setting = settingOf('height'), height = set.height >= ROOM && set.height <= limitsOf({ ...set, tray: false }, setting)[1] ? set.height : ROOM;
    return trayFault({ ...set, height }, letters, faces, height - limitsOf(set, setting)[1]);
  }
  // All but that of the removable dividers, which comes last. Its ways out are tried on these.
  // With `bare`, those of the trays and the lifting floors are left out too, but not what the
  // trays take from the rest, and those of the recesses and of the lid's pattern are only
  // counted, without their words.
  function otherFaults(set, letters, faces = {}, bare = false) {
    const bySection = RULES.bySection(set), found = [];
    // By section, the width and depth come from the sizes of the columns and rows.
    function check(bad, ids, text, more) {
      if (!bad) return;
      const list = ids.split(' '), way = bySection && WAYS.find(way => list.includes(way.size));
      found.push(way ? { ids: [...new Set(list.map(id => WAYS.some(way => way.size === id) ? 'sectionSizes' : id))], text, line: { of: way.count }, ...more } : { ids: list, text, ...more });
    }
    for (const s of SETTINGS.filter(s => s.type === 'number' && !s.each && (!s.when || RULES[s.when](set)))) {
      const v = set[s.name], trays = bySection && s.name === 'height' && set.tray, of = trays && depthsWrong(set) ? { ...set, tray: false } : set, [least, most] = limitsOf(of, s); // a depth that is wrong has its own reason
      if (trays && lack(most, ROOM) && !lack(limitsOf({ ...set, tray: false }, s)[1], ROOM)) { found.push(overFault(set, letters, faces, bare)); continue; }
      check(!Number.isFinite(v) || lack(v, least) || lack(most, v), s.name, `Choose a number from ${rounded(least, 1)} to ${rounded(most, -1)}${bySection && s.name === 'height' ? `, as the box with its floor${set.lid && set.tray ? ', trays and lid' : set.lid ? ' and lid' : set.tray ? ' and trays' : ''} can be ${s.min} to ${s.max} mm high` : ''}.`, { typed: !(bySection && s.name === 'height') });
    }
    if (set.tray) set.trays.forEach((t, at) => { const { min, max } = settingOf('trayDepth'), v = t.trayDepth; check(!(v >= min && v <= max), 'trayDepth', `${set.trays.length > 1 ? `For tray ${at + 1}, choose` : 'Choose'} a number from ${min} to ${max}.`, { typed: true, tray: true, at }); for (const k of ['trayColumns', 'trayRows']) check(!(t[k] >= 1 && t[k] <= MOST_LINES), k, `${set.trays.length > 1 ? `For tray ${at + 1}, choose` : 'Choose'} a number from 1 to ${MOST_LINES}.`, { typed: true, tray: true, at }); });
    check(!set.inks.some(f => f.on), 'inks', 'Tick at least one filament.');
    const b = boxFrom(set), z = sizes(b), run = s => onSide(b, s).run, along = s => ['front', 'back'].includes(s) ? 'width' : 'depth';
    check(set.dividers && (set.columns % 1 || set.rows % 1), 'columns', 'The number of sections must be whole.');
    // Measured inside or by section, the box grows by its walls, floor and lid, so making
    // those thinner leaves no more room. `taking` is what does take room from the height.
    const outside = set.sizeBy === 'outside', lid = b.lid > 0;
    const { raised } = z, taking = [raised && 'raise', ...outside ? [lid && 'lid', 'floor', lid && 'lidThickness'] : []].filter(Boolean), underLid = taking.includes('lid');
    const space = spaceIn(b);
    for (const way of WAYS) {
      if (bySection) { const own = sectionFault(set, way); if (own) found.push(own); continue; }
      const { size, count } = way, cramped = lack(space[size], LEAST_LINE); // however few the sections
      check(cramped, size + (outside ? ' wall' : ''), `There would be less than ${LEAST_LINE} mm of room inside. Make the box bigger${outside ? ' or its walls thinner' : ''}.`);
      const equal = lineUp(0, space[size], b.layout[count].map(() => null), b.divider).lines[0].size, crowded = !cramped && lack(equal, LEAST_LINE); // whatever their sizes
      check(crowded, `${count} ${size} divider`, `The sections would be less than ${LEAST_LINE} mm across. Use fewer, or a bigger box.`);
      const own = !cramped && !crowded && sizesFault(set, way);
      if (own) found.push(own);
    }
    const shallow = b.trays && !lack(sizes({ ...b, trays: null }).raisedHeight, ROOM) ? 0 : lack(z.raisedHeight, ROOM), deeper = { height: b.height + shallow }, enough = `${inWords(set, deeper)}, to leave ${ROOM} mm of room`;
    const shallowText = {
      raise: `The raised front row is nearly as high as the box. Raise it less, or give the box ${enough} above it.`,
      lid: `With this lid, the box needs ${enough} inside. Make it higher, or its floor or lid thinner.`,
      floor: `The floor is nearly as high as the box. Make it thinner, or give the box ${enough} above it.`,
    };
    check(shallow, [...taking, 'height'].join(' '), shallowText[taking[0]] || `The box needs ${enough}.`, { needs: deeper, lid: underLid });
    check(b.dividerHeight !== null && raised && b.dividerHeight <= raised && insideOf(b).sections.length > 1, 'dividerHeight raise', 'The dividers would not reach above the raised front row. Make them taller or raise it less.');
    check(b.lid && b.wall < LID_WALL, 'lid wall', `A sliding lid needs outer walls at least ${LID_WALL} mm thick. Those are under Box dimensions, Fine-tune.`, { needs: { wall: LID_WALL }, lid });
    check(b.lid && b.depth < 30, 'lid depth', 'A sliding lid needs a box at least 30 mm deep on the outside.', { needs: { depth: 30 }, lid });
    check(b.lid && b.walls.front === 'plate' && lack(b.frame - b.lid, 2), 'lid lidThickness frame', 'The frame must be at least 2 mm wider than the lid is thick, to leave room for the front cap. Make the lid thinner or the frame wider.', { lid });
    // The lid is a whole number of layers thick, so what it needs is too.
    const thin = lack(b.lid, leastLid(b.pull)), thicker = Math.ceil(leastLid(b.pull) / set.layer - 1e-6) * set.layer;
    check(thin, 'lidPull lidThickness', `The ${b.pull === 'scoop' ? 'thumb scoop' : 'front notch'} needs a lid at least ${number(thicker)} mm thick, to be deep enough to pull on and leave some lid beneath it. Make the lid thicker, or choose the rounded ridge or no pull.`, { lid });
    if (b.lidPattern || b.lidPicture) found.push(...bare ? Object.values(lidDecorLacks(set)).filter(Boolean).map(() => ({ ids: ['lidDecor'], text: '' })) : lidDecorFaults(set, faces));
    if (b.text) {
      const past = space => letters ? [letters.width > space.width && 'width', letters.height > space.height && 'depth'].filter(Boolean) : [];
      const space = lidRoom(b), over = past(space);
      const pulls = otherPulls(b, b => !past(lidRoom(b)).length).map(([, name]) => name).join(' or '); // those with room for it
      const shallow = space.height < 3; // for even the smallest letters
      const deeper = bySection ? `Make the ${linesOf(set, WAYS[1]) > 1 ? 'rows' : insideOf(b).sections.length > 1 ? 'sections' : 'section'} deeper under Box dimensions` : 'Make the box deeper';
      const shallowText = pulls ? `With this pull, there is no room for text on the lid. ${deeper}, or choose ${pulls}.` : 'The box is not deep enough for this text on its lid.';
      check(over.length, ['lidText', !shallow && 'lidTextSize', pulls && 'lidPull', ...over].filter(Boolean).join(' '), shallow ? shallowText : `The text is ${number(letters?.width)} × ${number(letters?.height)} mm, but the lid has room for ${number(space.width)} × ${number(space.height)} mm. Make the text smaller${pulls && `, or choose ${pulls}`}.`, { lid });
      check(!b.lidPattern && lack(b.lid + b.text.depth, 0.8), 'lidTextStyle lidTextDepth lidThickness', 'Inset text must leave at least 0.8 mm of lid below it. Make the text shallower or the lid thicker.', { lid });
    }
    const styled = rule => sides.filter(s => RULES[rule](set, s)), plated = styled('plateHere'), ribbed = styled('ribsHere'), patterned = styled('patternHere');
    // A wall too low or too narrow for its style, by the amount `missing`. `own` are
    // the settings of the style that would make it need less, and `less` says so.
    function tooSmall(wall, k, missing, what, { own = '', less = '', lid = false } = {}) {
      const needs = { [k]: b[k] + missing };
      check(missing, `gallery ${k}${own}${lid ? ' lid lidThickness' : ''}`, `${what} needs ${inWords(set, needs)}. Make the box bigger${less}, or give that wall another style.`, { needs, wall, lid });
    }
    for (const s of plated) {
      const { pictureWidth, pictureHeight } = sizes(b, s), what = `The ${s} faceplate`, narrower = { own: ' frame', less: ' or the frame narrower' };
      tooSmall(s, 'height', lack(pictureHeight, 20), what, narrower);
      tooSmall(s, along(s), lack(pictureWidth, 20), what, narrower);
    }
    for (const s of plated) if (faces[s] && RULES.plateText(set, s, faces[s])) checkText(s, faces[s]);
    // A faceplate made from text. Its letters can be made smaller in proportion, but for
    // half a millimetre, as they are measured in dots. The box is made bigger by whole ones.
    function checkText(wall, face) {
      const { letters, plateTextSize: size } = face, { min, max } = SETTINGS.find(s => s.name === 'plateTextSize'), about = { face: wall }, what = `The text on the ${wall} faceplate`;
      check(set.inks.filter(f => f.on).length < 2, 'inks plateFrom', 'Text on a faceplate needs two filaments, one for the letters and one for the background. Tick another, or make the faceplate from a picture.', about);
      if (!RULES.plateWords(set, wall, face)) return;
      check(!(size >= min && size <= max), 'plateTextSize', `On the ${wall} faceplate, choose a number from ${min} to ${max}.`, about);
      if (!letters) return;
      check(face.plateInk === face.plateGround, 'plateInk plateGround', `${what} and its background have the same filament, so it would not show. Choose another for one of them.`, about);
      const { pictureWidth, pictureHeight } = sizes(b, wall), room = { width: pictureWidth - 2 * CLEAR, height: pictureHeight - 2 * CLEAR };
      const over = Object.keys(room).filter(k => lack(room[k], letters[k]));
      if (!over.length || lack(Math.min(pictureWidth, pictureHeight), 20)) return; // or the opening itself is too small, which is said above
      const least = Math.floor(2 * size * Math.min(...Object.keys(room).map(k => (room[k] - 0.5) / letters[k]))) / 2, smaller = least >= min;
      const needs = Object.fromEntries(over.map(k => [k === 'width' ? along(wall) : k, Math.ceil(b[k === 'width' ? along(wall) : k] + letters[k] - room[k] + 0.5)]));
      const bigger = Object.entries(needs).every(([k, v]) => v <= SETTINGS.find(s => s.name === k).max);
      check(true, ['plateText', smaller && 'plateTextSize', ...bigger ? Object.keys(needs) : []].filter(Boolean).join(' '), `${what} is ${number(letters.width)} × ${number(letters.height)} mm, but there is room for ${number(room.width)} × ${number(room.height)} mm. ${smaller ? `Make its letters ${least} mm high or less` : 'Use less text'}${bigger ? `, or give the box ${inWords(set, needs)}` : ''}.`, about);
    }
    check(ribbed.length && lack(b.ribPitch, b.ribWidth + 0.4), 'ribPitch gallery', 'The ribs run into each other. Space them further apart.');
    const crowded = ribbed.filter(s => lack(run(s), b.ribWidth + 8));
    check(crowded.length, ['ribWidth', ...new Set(crowded.map(along))].join(' '), 'The ribs are too wide for this box.');
    check(patterned.length && lack(b.pattern.size * 0.7, b.pattern.line), 'patternLine patternSize gallery', 'The pattern’s lines are too wide for its size. Make them thinner or the pattern bigger.');
    for (const s of patterned) {
      const { patternHeight, lidded } = sizes(b, s), what = `The pattern on the ${s} wall`;
      tooSmall(s, 'height', lack(patternHeight, Math.min(ENOUGH, b.pattern.size + 2 * b.pattern.depth)), what, { own: ` patternSize${b.pattern.size < ENOUGH ? ' patternDepth' : ''}`, less: ' or the pattern smaller', lid: lidded && underLid });
      tooSmall(s, along(s), lack(run(s), 20), what);
    }
    if (b.cutouts) found.push(...[rimFault(set, faces), roomFault(set, CUTOUTS, 'beside'), roomFault(set, CUTOUTS, 'below')].filter(Boolean));
    if (b.holes) found.push(...[shaftFault(set), roomFault(set, HOLES, 'beside')].filter(Boolean));
    if (b.recess) { const lacks = recessLacks(b); found.push(...RECESS_FAULTS.filter(kinds => kinds.some(k => lacks[k])).map(kinds => bare ? { ids: ['recesses'], text: '' } : recessFault(set, kinds, letters, faces))); }
    if (b.lifts && !bare) found.push(...[liftFault(set, letters, faces)].filter(Boolean));
    if (b.trays && !bare && !found.length) found.push(...[trayFault(set, letters, faces)].filter(Boolean));
    return found;
  }

  // What the box would need for the faults given, in words, or nothing. A setting of
  // the thing asked about may be out of sight until it is chosen, so if a smaller one
  // would do with less, the words say what it is now. That goes after the last size it
  // affects. `own` are the settings of that thing.
  const ASSUMED = { lidThickness: 'lid', frame: 'frame', patternSize: 'repeat' };
  function needed(set, list, own) {
    const needs = {}, why = {};
    for (const f of list) for (const k in f.needs) {
      if (f.needs[k] <= needs[k]) continue;
      const now = own.find(name => f.ids.includes(name)), size = now && number(set[now]);
      needs[k] = f.needs[k]; why[k] = now ? ` for ${/^(8|1[18](?!\d))/.test(size) ? 'an' : 'a'} ${size} mm ${ASSUMED[now]}` : '';
    }
    SPOKEN.forEach((k, i) => { if (SPOKEN.slice(i + 1).some(later => why[later] === why[k])) why[k] = ''; }); // once, after the last
    return Object.keys(needs).length ? inWords(set, needs, why) : '';
  }
  // What the box would need before every one of these walls could have a style: '' if
  // they can have it now. Only what is wrong with those walls counts, and only their
  // size: a clash between the settings of a style is put right after choosing it. Lifting
  // floors, removable dividers, recesses and the pattern or picture on the lid are left out, as they make
  // no difference to a wall and take long to look at.
  function styleNeeds(set, walls, style) {
    const tried = { ...set, liftingFloors: [], looseDividers: [], recesses: false, lidDecor: 'none', walls: { ...set.walls, ...Object.fromEntries(walls.map(w => [w, style])) } };
    return needed(tried, otherFaults(tried, null, {}, true).filter(f => walls.includes(f.wall)), ['frame', 'patternSize']);
  }
  // The same for a sliding lid. Under one the front wall is lower, which can leave
  // too little of it for its pattern. The recesses make no difference to it either, and
  // what is wrong with the pattern or picture on it is put right after choosing it.
  function lidNeeds(set) {
    const tried = { ...set, lid: true, recesses: false, lidDecor: 'none' };
    return needed(tried, faults(tried).filter(f => f.lid), ['lidThickness']);
  }

  Object.assign(rules, { faults, otherFaults });
  return { faults, styleNeeds, lidNeeds, cutoutBars, holeBars, looseBars };
}
