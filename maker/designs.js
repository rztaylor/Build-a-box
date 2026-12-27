// What a saved design is: the settings of a box, and for each faceplate its picture,
// crop, colour matches and print order, and its text, and the same for a picture on the lid.
// This turns what is on the page
// into a design, brings older designs up to date, checks one that came from anywhere
// else, and turns a design into a file and back. No page code here. Where designs are kept is in
// shelf.js, and saving and opening them in library.js. The settings and their
// starting values come from settings.js, by its SETTINGS and OTHER, the size of the
// biggest picture from shared/picturefile.js, by its MOST_SIDE, and the check of how the
// inside is divided from sections.js, by its soundSizes, soundMerges, soundEdges
// and soundSections.
//
// A design is plain data:
//   version   DESIGN_VERSION when it was saved. See UPDATES below
//   name      what it is called
//   set       every setting of the whole box, the sizes and merged sections of the
//             inside, the trays with what each has for itself, which edges have a
//             cutout or are removable, which sections have a hole or a lifting floor,
//             and the style of each wall
//   faces     for each wall with a faceplate: `picture` is the key of its picture,
//             `name` and `label` what that is called, then its crop, and
//             `matches`, from a colour of the picture to a filament, and `order`,
//             the filaments from the lowest up. Only what differs from the
//             automatic choice is in those two. Also its text and the settings of
//             that, which the page draws again. Both are there, whichever is in use.
//             `lid` is there too if the lid has a picture, without anything about text
//   inks      the name and colour of each filament it mentions. Filaments belong to
//             the printer, so this is only to find the same ones again
//   pictures  the pictures by key, each kept once: PNG bytes, or in a file a data URL.
//             The page keeps them beside the design, not in it. A key that begins with
//             "sample" is that of the sample picture. That is always the same, so
//             nothing is lost if it is missing: the page draws it again
const DESIGN_VERSION = 2;

//   sides    the names of the walls
//   styles   the names of the wall styles there are
//   fonts    the fonts on this computer, for text
function makeDesigns({ sides, styles, fonts }) {
  const MOST_LETTERS = 9e7; // enough for any picture of that size in a file
  const MOST_TEXT = 1000; // letters in one text
  const isObject = v => typeof v === 'object' && v !== null && !Array.isArray(v), own = (v, key) => Object.hasOwn(v, key) ? v[key] : undefined;
  const each = SETTINGS.filter(s => s.each === 'face'), whole = SETTINGS.filter(s => !s.each), ofTray = SETTINGS.filter(s => s.each === 'tray');
  // The settings of a faceplate's text, which stay when its picture changes or is lost.
  const textOf = face => Object.fromEntries(each.filter(s => s.name.startsWith('plate')).map(s => [s.name, face[s.name]]));
  // The lists that say how the inside is divided, where its cutouts and holes are and what
  // can be taken or lifted out, each with its label and its check.
  const LAYOUT = [['columnWidths', 'Column widths', soundSizes], ['rowDepths', 'Row depths', soundSizes], ['mergedSections', 'Merged sections', soundMerges], ['cutouts', 'Finger cutouts', soundEdges], ['floorHoles', 'Holes in the floor', soundSections], ['looseDividers', 'Removable dividers', soundDividers], ['liftingFloors', 'Lifting floors', soundSections]];
  // Those of each tray.
  const TRAY_LAYOUT = [['trayColumnWidths', 'Tray column widths', soundSizes], ['trayRowDepths', 'Tray row depths', soundSizes], ['trayMergedSections', 'Merged sections of a tray', soundMerges]];
  // Where a box with these settings has a picture: the walls with a faceplate, which may be
  // made from text instead, and the lid. `placeOf` is what to call it.
  const facesOf = set => [...sides.filter(s => set.walls[s] === 'plate'), ...RULES.lidPicture(set) ? ['lid'] : []], placeOf = side => side === 'lid' ? 'lid' : `${side} wall`;
  const about = side => each.filter(s => side !== 'lid' || !s.name.startsWith('plate')).map(s => s.name); // the settings that one has for itself
  // What a faceplate starts with. The crop is how far along its free travel it sits.
  const faceStart = { ...Object.fromEntries(each.map(s => [s.name, s.initial])), panX: 0.5, panY: 0.5 };

  const isSample = key => key.startsWith('sample');
  // The keys of the pictures of a design, and of those that unsaved.js notes in `held`.
  const picturesOf = design => [...new Set([...(Array.isArray(design?.held) ? design.held : []), ...Object.values(design?.faces || {}).map(face => face?.picture)].filter(key => typeof key === 'string'))];

  // ---------- the page as a design ----------
  // `faces` has for every wall and the lid what faceStart has, and its picture's id, name and
  // label, overrides and order. Only those in use are kept: a picture that is
  // not on the box should not travel with it.
  // One whose picture could not be read has it in `away`: `face`, what the design has for
  // it, and `shown`, what stands in for it on the page. As long as nobody changes that,
  // the design has the former, so that nothing is lost.
  const faceOf = f => ({ picture: f.id, name: f.name, label: f.label, ...Object.fromEntries(Object.keys(faceStart).map(k => [k, f[k]])), matches: { ...f.overrides }, order: [...f.order] });
  // Its text has nothing to do with that, so it can be changed.
  const shownIn = f => JSON.stringify({ ...faceOf(f), ...textOf(faceStart) }), standIn = (f, face) => { f.away = { face, shown: shownIn(f) }; }, isAway = f => !!f.away && shownIn(f) === f.away.shown;
  // What is said of such a picture, given the settings its wall has now.
  const standsIn = (side, { plateFrom }) => `The ${side} picture could not be read${plateFrom === 'text' ? '. Its text is still shown' : ', so a sample picture is shown for now'}.`;
  function describe(name, set, faces) {
    const held = Object.fromEntries(facesOf(set).map(s => [s, { ...faceOf(faces[s]), ...isAway(faces[s]) && { ...faces[s].away.face, ...textOf(faces[s]) } }])); // always in the same order, for signature
    if (held.lid) for (const name of Object.keys(textOf(held.lid))) delete held.lid[name];
    const used = [set.boxInk, set.lidInk, ...Object.values(held).flatMap(f => [...Object.values(f.matches), ...f.order, f.plateInk, f.plateGround])];
    return {
      version: DESIGN_VERSION, name, set: { ...Object.fromEntries([...whole.map(s => s.name), ...LAYOUT.map(([name]) => name), 'trays'].map(name => [name, set[name]])), walls: Object.fromEntries(sides.map(s => [s, set.walls[s]])) },
      faces: held, inks: set.inks.filter(k => used.includes(k.id)).map(({ id, name, hex }) => ({ id, name, hex })),
    };
  }
  // The same for two designs only if nothing in them differs but the filaments.
  const signature = ({ name, set, faces }) => JSON.stringify([name, set, faces]);

  // ---------- older designs ----------
  // Each step brings a design from the version it is listed under to the next, so a
  // change to the format adds one step here and one to DESIGN_VERSION. A setting that
  // is new usually needs none: an older design gets its starting value, and an older
  // page leaves it out in words. `.agents/facts/architecture.md` says when it does. A
  // step may be given anything at all, as designs are checked afterwards.
  const UPDATES = {
    // The last box used, from before it was kept as a design: only its settings.
    0: ({ name, ribs, walls, ...set }) => ({ name, set: { ...set, walls: ribs === false && !walls ? { front: 'plate', back: 'plain', left: 'plain', right: 'plain' } : walls } }),
    // Had no pictures, one fit and border colour for all of them, and no filaments.
    1: d => ({ ...d, faces: Object.fromEntries(sides.map(s => [s, { fit: d.set?.fit, behind: d.set?.behind }])) }),
  };
  const versionOf = given => given.version ?? (isObject(given.set) ? 1 : 0);

  // ---------- filaments ----------
  const alike = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase(), colour = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  const isInk = k => isObject(k) && [k.id, k.name].every(v => typeof v === 'string') && colour(k.hex);
  // The same filament among those of this printer, which may have renumbered it. One
  // with the same number may have been given a new name or colour since, but not both.
  function findInk(ink, inks) {
    const name = k => alike(k.name, ink.name), hex = k => alike(k.hex, ink.hex), id = k => k.id === ink.id;
    return [k => id(k) && name(k) && hex(k), k => name(k) && hex(k), k => id(k) && (name(k) || hex(k)), hex].reduce((found, test) => found || inks.find(test), undefined);
  }
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const nearest = (hex, inks) => { const far = k => rgb(k.hex).reduce((sum, v, i) => sum + (v - rgb(hex)[i]) ** 2, 0); return inks.reduce((a, b) => far(b) < far(a) ? b : a); };
  // The filament that takes the place of one that text on a faceplate, or its background,
  // can no longer have: the closest that is ticked, but not that of the other of the two,
  // or the text would not show. Nothing if there is none. `gone` is the one it was, if known.
  const TEXT_INKS = [['plateInk', 'plateGround', ''], ['plateGround', 'plateInk', 'background of the ']];
  function otherInk(gone, inks, besides) {
    const left = inks.filter(k => k.on && k.id !== besides);
    return gone && left.length ? nearest(gone.hex, left) : left[0];
  }
  const inkChanged = (side, part, why, now) => `${why}, so the ${part}text on the ${side} faceplate is “${now.name.slice(0, 60)}”.`;
  const notTicked = ink => `“${ink.name.slice(0, 60)}” is not ticked in your filaments`, notHere = ink => ink ? `“${ink.name.slice(0, 60)}” is not one of your filaments` : 'A filament it used is not known';

  // ---------- pictures ----------
  const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
  const letters = (bytes, at, n = 4) => String.fromCharCode(...bytes.subarray(at, at + n));
  // A PNG with only what draws it: no text, place, date or anything after its end.
  // Null if it is damaged.
  function barePng(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), kept = [bytes.subarray(0, 8)];
    if (letters(bytes, 0, 8) !== '\x89PNG\r\n\x1a\n') return null;
    for (let at = 8; at + 12 <= bytes.length;) {
      const end = at + 12 + view.getUint32(at), kind = letters(bytes, at + 4);
      if (end > bytes.length) return null;
      let crc = -1;
      for (let i = at + 4; i < end - 4; i++) crc = CRC[(crc ^ bytes[i]) & 255] ^ crc >>> 8;
      if ((crc ^ -1) >>> 0 !== view.getUint32(end - 4)) return null;
      if (['IHDR', 'PLTE', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'IDAT', 'IEND'].includes(kind)) kept.push(bytes.subarray(at, end));
      at = end;
      if (kind !== 'IEND') continue;
      const bare = new Uint8Array(kept.reduce((n, part) => n + part.length, 0));
      kept.reduce((n, part) => { bare.set(part, n); return n + part.length; }, 0);
      return bare;
    }
    return null;
  }
  // What kind of picture it is and the size it says it has, in pixels, without opening
  // it, as a small file can unfold into an enormous picture. pictures.js draws it only
  // if the browser finds the same size. Nothing if it is no such picture, or one that is
  // cut short.
  function measure(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), low = (at, n) => { let v = 0; for (let i = n; i--;) v = v * 256 + bytes[at + i]; return v; };
    if (letters(bytes, 1, 3) === 'PNG' && letters(bytes, 12) === 'IHDR') return ['image/png', view.getUint32(16), view.getUint32(20)];
    if (letters(bytes, 0) === 'RIFF' && letters(bytes, 8) === 'WEBP') {
      const kind = letters(bytes, 12), size = { 'VP8 ': () => [low(26, 2) & 0x3fff, low(28, 2) & 0x3fff], VP8L: () => { const v = low(21, 4); return [v % 16384 + 1, Math.floor(v / 16384) % 16384 + 1]; }, VP8X: () => [low(24, 3) + 1, low(27, 3) + 1] }[kind];
      return size && low(4, 4) + 8 <= bytes.length ? ['image/webp', ...size()] : undefined;
    }
    if (view.getUint16(0) !== 0xffd8) return undefined;
    for (let at = 2; at + 9 < bytes.length && bytes[at] === 0xff;) {
      const kind = bytes[at + 1];
      if (kind === 0xff) { at++; continue; } // any number of these may come before a mark
      if (kind === 0x01 || kind >= 0xd0 && kind <= 0xd7) { at += 2; continue; } // a mark by itself, with no length after it
      if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) return bytes.some((v, i) => i > at && v === 0xd9 && bytes[i - 1] === 0xff) ? ['image/jpeg', view.getUint16(at + 7), view.getUint16(at + 5)] : undefined;
      at += 2 + view.getUint16(at + 2);
    }
    return undefined;
  }
  // The bytes of a picture, or why it cannot be used. Only one held in the design
  // itself will do: an address is never followed.
  function soundPicture(given) {
    const NOT = { why: 'is not a PNG, JPEG or WebP picture kept inside the design' }, DAMAGED = { why: 'is damaged' }, LARGE = { why: `is more than ${MOST_SIDE} pixels wide or high` };
    let bytes = given;
    if (given === undefined) return { why: 'was not stored with the box' };
    if (typeof given === 'string') {
      const [head] = /^data:image\/(png|jpeg|webp);base64,/.exec(given.slice(0, 40)) || [];
      if (!head) return NOT;
      if (given.length > MOST_LETTERS) return LARGE;
      try { const text = atob(given.slice(head.length)); bytes = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i); } catch { return DAMAGED; }
    }
    if (!(bytes instanceof Uint8Array)) return NOT;
    if (bytes.length < 32) return DAMAGED;
    const [type, width, height] = measure(bytes) || [];
    if (!type) return DAMAGED;
    if (Math.max(width, height) > MOST_SIDE) return LARGE;
    if (type === 'image/png') bytes = barePng(bytes);
    return bytes && width && height ? { type, bytes, width, height } : DAMAGED;
  }
  // Takes a wall's picture out of a design, with what only made sense for that
  // picture. Gives the words to say so.
  function dropPicture({ faces }, side, why) {
    const { fit, behind, plateFrom } = faces[side];
    faces[side] = { ...faceStart, ...textOf(faces[side]), fit, behind, picture: null, name: '', label: '', matches: {}, order: [] };
    return `The ${side} picture was left out because it ${why}.${plateFrom === 'text' ? '' : ' A sample picture is shown instead.'}`;
  }

  // Says so if a picture is to have more colours than there are filaments ticked.
  const fewColours = (side, colours, ticked) => colours > ticked && `The ${side} picture had ${colours} colours, but only ${ticked} of your filaments ${ticked === 1 ? 'is' : 'are'} ticked, so it has ${ticked}.`;

  // Says so if the lowest filament of a print order is gone. The rest would mean little
  // without it, as what is printed first is mostly the background.
  const orderGone = side => `The print order of the ${side} picture is automatic, as the filament at the bottom of it is not one of yours.`;

  // ---------- reading ----------
  // A design from a file, or from an earlier visit, as one that can be put on the page:
  // up to date, with every value a sensible one and this printer's filaments. Nothing in
  // it is trusted. A value that cannot be used is left out by itself, and `notes` says so
  // in words. `less` is whether anything was, so that the original is not replaced
  // without asking, and `unknown` whether that is for want of a newer version. Gives
  // { error } if none of it can be opened, with `newer` if that is why. `unread` has the
  // keys of pictures that could not be fetched, which is not the same as there being none.
  // In the design, `picture` is null if it was left out. If it is not among the pictures
  // given, it is the sample, or one of those: nothing about it was left out.
  function read(given, inks, unread = []) {
    if (!isObject(given)) return { error: 'That is not a design the box maker can open.' };
    const version = versionOf(given);
    if (Number.isInteger(version) && version > DESIGN_VERSION) return { error: 'That design was saved by a newer version of the box maker, so this one cannot open it.', newer: true };
    let d = given;
    if (Number.isInteger(version) && version >= 0) for (let v = version; v < DESIGN_VERSION; v++) d = UPDATES[v](d); else d = {};
    if (!isObject(d.set) || !SETTINGS.some(s => s.name in d.set)) return { error: 'That is not a design the box maker can open.' };

    let less = false, unknown = false;
    const notes = [], lose = note => { less = true; notes.push(note); }, left = new Set(), held = Array.isArray(d.inks) ? d.inks.filter(isInk) : null;
    const fits = (s, v) => typeof v === typeof s.initial && (!s.options || s.options.some(o => o[0] === v))
      && (typeof v !== 'number' || Number.isFinite(v)) && (s.type !== 'range' || v >= s.min && v <= s.max + 1e-6) && (s.type !== 'colour' || colour(v)) && (s.type !== 'text' || v.length <= MOST_TEXT);
    const take = (s, from, where = '') => {
      const v = own(from, s.name);
      if (v !== undefined && fits(s, v)) return v;
      if (version >= 2 && s.options && typeof v === 'string') unknown = true; // a choice of a newer version, most likely
      if (v !== undefined) left.add(s.label.replace(/ \(mm²?\)$/, '') + where);
      return s.initial;
    };
    const set = Object.fromEntries(whole.map(s => [s.name, take(s, d.set)]));
    // Settings that a newer version of the page has added. An older design cannot have any.
    const strange = [], known = (from, names, where = '') => { if (version >= 2) for (const key of Object.keys(from)) if (!names.includes(key)) strange.push(key.slice(0, 60).replace(/(?<=[a-z])[A-Z]/g, c => ' ' + c.toLowerCase()) + where); };
    known(d.set, [...whole.map(s => s.name), ...LAYOUT.map(([name]) => name), 'trays', 'walls']);
    for (const [name, label, sound] of LAYOUT) {
      const given = own(d.set, name), { value, lost } = sound(given === undefined ? OTHER[name] : given);
      set[name] = value; if (lost) left.add(label);
    }
    // The trays, each with settings and lists of its own. One that is not a tray at all, or
    // is past the most there can be, is left out.
    const trays = own(d.set, 'trays'), listed = Array.isArray(trays) ? trays.slice(0, MOST_TRAYS).filter(isObject) : [];
    if (trays !== undefined && (!listed.length || listed.length !== trays.length)) left.add('Trays');
    set.trays = (listed.length ? listed : OTHER.trays).map((from, i) => {
      const where = ` of tray ${i + 1}`, tray = Object.fromEntries(ofTray.map(s => [s.name, take(s, from, where)]));
      known(from, Object.keys(TRAY_START), where);
      for (const [name, label, sound] of TRAY_LAYOUT) { const { value, lost } = sound(own(from, name) ?? []); tray[name] = value; if (lost) left.add(label); }
      return tray;
    });
    const walls = isObject(d.set.walls) ? d.set.walls : {};
    if (d.set.walls !== undefined && walls !== d.set.walls) left.add('Style of the walls');
    set.walls = Object.fromEntries(sides.map(s => { const v = own(walls, s); if (v !== undefined && !styles.includes(v)) { left.add(`Style of the ${s} wall`); if (version >= 2 && typeof v === 'string') unknown = true; } return [s, styles.includes(v) ? v : OTHER.walls[s]]; }));
    if (!['sans-serif', ...fonts].includes(set.lidFont)) {
      lose(`The font “${set.lidFont.slice(0, 60)}” is not on this computer, so text on the lid has the standard one.`);
      set.lidFont = 'sans-serif';
    }
    // A design from before filaments were kept with it was made on this printer.
    const heldInk = id => held?.find(k => k.id === id), inkFor = id => held ? heldInk(id) && findInk(heldInk(id), inks) : inks.find(k => k.id === id);
    for (const [key, what] of [['boxInk', 'box'], ['lidInk', 'lid']]) {
      const id = set[key], kept = heldInk(id), found = inkFor(id);
      if (!id && key === 'lidInk') continue; // as the box
      const instead = found || (kept ? nearest(kept.hex, inks) : inks.find(k => k.id === set.boxInk) || inks[0]);
      if (!found && key in d.set) lose(`The colour of the ${what}${kept ? `, “${kept.name.slice(0, 60)}”,` : ''} is not one of your filaments, so it is shown in “${instead.name}”.`);
      set[key] = instead.id;
    }

    const faces = {}, pictures = Object.create(null), stored = isObject(d.pictures) ? d.pictures : {}, checked = new Map(), on = inks.filter(k => k.on);
    for (const s of facesOf(set)) {
      const from = own(isObject(d.faces) ? d.faces : {}, s), f = isObject(from) ? from : {}, where = ` of the ${s} picture`, plate = ` of the ${s} faceplate`, text = v => { if (v !== undefined && (typeof v !== 'string' || v.length > 300)) left.add('Name' + where); return typeof v === 'string' ? v.slice(0, 300) : ''; }; // no file has a longer one
      const face = faces[s] = { ...faceStart, picture: null, name: text(f.name), label: text(f.label), matches: {}, order: [] };
      known(f, ['picture', 'name', 'label', 'matches', 'order', 'panX', 'panY', ...about(s)], where);
      // The crop and the number of colours.
      for (const e of each.filter(e => about(s).includes(e.name))) face[e.name] = take(e, f, e.name.startsWith('plate') ? plate : where);
      for (const k of ['panX', 'panY']) if (typeof f[k] === 'number' && f[k] >= 0 && f[k] <= 1) face[k] = f[k]; else if (f[k] !== undefined) left.add('Place of the crop' + where);
      if (!Number.isInteger(face.colours) || face.colours < 0 || face.colours > 8) { left.add('Number of colours' + where); face.colours = 0; }
      const fewer = fewColours(s, face.colours, on.length);
      if (fewer) { lose(fewer); face.colours = on.length; }
      // The font and the filaments of its text, even if that is not in use now.
      if (!['sans-serif', ...fonts].includes(face.plateFont)) {
        lose(`The font “${face.plateFont.slice(0, 60)}” is not on this computer, so the text on the ${s} faceplate has the standard one.`);
        face.plateFont = 'sans-serif';
      }
      const found = TEXT_INKS.map(([key]) => typeof f[key] === 'string' ? inkFor(f[key]) : inks.find(k => k.id === face[key])); // both first, as one may have the number that the other had
      TEXT_INKS.forEach(([key], i) => { if (found[i]) face[key] = found[i].id; });
      if (face.plateFrom === 'text' || face.plateText) TEXT_INKS.forEach(([key, other, part], i) => {
        const kept = typeof f[key] === 'string' ? heldInk(f[key]) : null, now = !found[i]?.on && otherInk(found[i] || kept, inks, face[other]);
        if (now) { face[key] = now.id; lose(inkChanged(s, part, found[i] ? notTicked(found[i]) : notHere(kept), now)); }
      });
      // The picture itself. Before version 2 there was none, which is said below.
      if (version < 2) continue;
      const key = typeof f.picture === 'string' ? f.picture : '', given = own(stored, key);
      if (!checked.has(key)) checked.set(key, soundPicture(given));
      const { why, ...good } = checked.get(key), wait = unread.includes(key);
      if (why && !wait && !isSample(key)) { lose(dropPicture({ faces }, s, why)); continue; }
      if (wait && !isSample(key)) notes.push(standsIn(s, face));
      face.picture = key; if (!why) pictures[key] = good;
      // The filaments chosen for its colours.
      const lost = new Set(), usable = id => {
        const kept = heldInk(id), found = inkFor(id);
        if (found?.on) return found.id;
        lost.add(found ? notTicked(found) : notHere(kept));
        return undefined;
      };
      for (const [hex, id] of Object.entries(isObject(f.matches) ? f.matches : {})) {
        if (!colour(hex) || typeof id !== 'string') left.add('Colour matches' + where); else { const k = usable(id); if (k) face.matches[hex] = k; else less = true; }
      }
      const order = Array.isArray(f.order) ? f.order.filter(id => typeof id === 'string') : [];
      // One that is not ticked keeps its place, as it does no harm there.
      face.order = [...new Set(order.map(id => { usable(id); const k = inkFor(id); if (!k) less = true; return k?.id; }).filter(Boolean))];
      if (order.length && !inkFor(order[0])) { face.order = []; lose(orderGone(s)); }
      if (f.matches !== undefined && !isObject(f.matches)) left.add('Colour matches' + where);
      if (f.order !== undefined && order.length !== f.order?.length) left.add('Print order' + where);
      for (const why of lost) notes.push(`${why}, so the colours of the ${s} picture that used it are matched automatically.`);
    }
    if (version < 2 && Object.keys(faces).length) notes.push('This was saved before pictures were kept, so a sample picture is shown. Choose yours again under Faceplates.');
    // Pictures of walls that have no faceplate, or of a part that has none here.
    if (isObject(d.faces)) known(d.faces, Object.keys(faces), ' picture');
    if (strange.length) lose(`This version of the box maker does not know these settings, so they were left out: ${strange.slice(0, 12).join(', ')}${strange.length > 12 ? ` and ${strange.length - 12} more` : ''}. Use a newer version to keep them.`);
    if (d.name !== undefined && typeof d.name !== 'string') left.add('Name'); else if (d.name?.length > 60) lose('The name was too long, so only the first 60 letters are kept.');
    if (left.size) lose(`Some values could not be used, and have their starting value instead: ${[...left].join(', ')}.`);
    return { design: { version: DESIGN_VERSION, name: typeof d.name === 'string' ? d.name.slice(0, 60) : '', set, faces }, pictures, notes, less, unknown: unknown || strange.length > 0 };
  }
  // The list of filaments of this printer, as it was stored, or the usual ones.
  function soundInks(given) {
    const good = Array.isArray(given) ? given.filter(isInk).map(({ id, name, hex, on }) => ({ id, name, hex, on: on !== false })) : [];
    return good.length ? good : OTHER.inks.map(k => ({ ...k }));
  }

  // ---------- files ----------
  function dataUrl(bytes) {
    let text = '';
    for (let i = 0; i < bytes.length; i += 24576) text += btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))); // a multiple of 3, so the pieces join
    return 'data:image/png;base64,' + text;
  }
  // `pictures` has the bytes of each picture by its key.
  const toFile = (design, pictures) => JSON.stringify({ ...design, pictures: Object.fromEntries(Object.entries(pictures).map(([key, bytes]) => [key, dataUrl(bytes)])) }, null, 1);
  const fromFile = text => { try { return JSON.parse(text); } catch { return null; } }; // read says that it is not a design
  const fileName = name => name.replace(/[\\/:*?"<>|]/g, '-') + '.json';

  return { MOST_TEXT, faceStart, facesOf, placeOf, textOf, TEXT_INKS, otherInk, inkChanged, notTicked, notHere, isSample, picturesOf, standIn, isAway, standsIn, describe, signature, read, dropPicture, fewColours, orderGone, barePng, soundInks, toFile, fromFile, fileName };
}
