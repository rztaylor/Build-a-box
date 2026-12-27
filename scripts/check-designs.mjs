// The check of the format of saved designs, run by check.mjs: that a design comes back
// as it was, that older ones still open, that nothing bad gets in from a file, and that
// filaments are found again. It is given the maker's own functions and says what is
// wrong, if anything. Keeping designs in the browser is checked by check-saving.mjs.
import { deepStrictEqual as same, notStrictEqual as differ, ok, match } from 'node:assert';
import { crc32, deflateSync } from 'node:zlib';

export function checkDesigns({ makeDesigns, TRAY_START, DESIGN_VERSION, MOST_SIDE, SETTINGS, PRESETS, defaults, sides, styles }) {
  const designs = makeDesigns({ sides, styles, fonts: ['Futura'] }), { describe, signature, read, toFile, fromFile, barePng, faceStart } = designs;
  const copy = v => JSON.parse(JSON.stringify(v)), every = style => Object.fromEntries(sides.map(s => [s, style])), INKS = defaults.inks;

  // ---------- samples ----------
  const chunk = (kind, data) => { const body = Buffer.concat([Buffer.from(kind, 'latin1'), Buffer.from(data)]), size = Buffer.alloc(4), crc = Buffer.alloc(4); size.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(body)); return Buffer.concat([size, body, crc]); };
  const header = (width, height) => { const b = Buffer.alloc(13); b.writeUInt32BE(width); b.writeUInt32BE(height, 4); b.set([8, 6], 8); return chunk('IHDR', b); };
  const START = Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), END = chunk('IEND', []);
  const png = (width = 3, height = 2, more = [], shade = 7) => new Uint8Array(Buffer.concat([START, header(width, height), ...more, chunk('IDAT', deflateSync(Buffer.alloc((width * 4 + 1) * Math.min(height, 9), shade))), END]));
  const url = (bytes, type = 'png') => `data:image/${type};base64,${Buffer.from(bytes).toString('base64')}`;
  // A page on which every setting and everything about each faceplate has been changed.
  const other = s => {
    if (s.type === 'number') return s.initial + s.step;
    if (s.type === 'switch') return !s.initial;
    if (s.type === 'text') return 'Zoë’s “cards”\n<b>2</b>';
    return { boxInk: 'f2', lidInk: 'f3', lidFont: 'Futura', plateFont: 'Futura', plateInk: 'f4', plateGround: 'f5' }[s.name] ?? s.options.at(-1)[0];
  };
  const OF_TRAY = Object.fromEntries(SETTINGS.filter(s => s.each === 'tray').map(s => [s.name, other(s)]));
  const set = { ...copy(defaults), ...Object.fromEntries(SETTINGS.filter(s => !s.each).map(s => [s.name, other(s)])), columnWidths: [null, 40.5], rowDepths: [30], mergedSections: [[0, 0, 2, 1], [3, 0, 1, 2]], trays: [{ ...TRAY_START, ...OF_TRAY, trayColumnWidths: [null, 25.5], trayRowDepths: [18], trayMergedSections: [[1, 0, 2, 1]] }, copy(TRAY_START), { ...TRAY_START, trayDepth: 12.5 }], cutouts: ['front2', 'x1,1'], floorHoles: ['s1,1'], looseDividers: ['x0,1'], liftingFloors: ['s0,0'], walls: { front: 'plate', back: 'plate', left: 'plate', right: 'waves' } };
  const WORDS = Object.fromEntries(SETTINGS.filter(s => s.name.startsWith('plate')).map(s => [s.name, other(s)])), NONE = Object.fromEntries(Object.keys(WORDS).map(k => [k, faceStart[k]])); // a faceplate made from text, with everything about it changed, and one without any
  const face = more => ({ ...faceStart, id: null, name: '', label: '', overrides: {}, order: [], out: {}, key: 'x', ...more });
  const faces = {
    lid: face({ id: 'c', name: 'owl', label: 'owl.png', zoom: 2, colours: 4, overrides: { '#8fd0ea': 'f3' }, order: ['f3', 'f0'], ...WORDS }), // which has no text, whatever the page has for it
    front: face({ id: 'a', name: 'koi', label: 'koi.png', zoom: 1.2345678901234567, panX: 0.1, panY: 1, fit: 'whole', behind: '#12ab34', colours: 3, overrides: { '#8fd0ea': 'f1', '#112233': 'f6' }, order: ['f6', 'f1', 'f0'], ...WORDS }),
    back: face({ id: 'a', name: 'koi', label: 'koi.png' }), left: face({ id: 'b', name: 'heron', label: 'heron.png', zoom: 8 }), right: face({ id: 'd', name: 'private' }),
  };
  const PLACES = [...sides, 'lid'], held = { a: png(), b: png(4, 4), c: png(5, 5) }, whole = () => describe('Mine', set, faces);
  // What the page has after a design is opened, described again.
  const onPage = ({ design }, inks = INKS) => describe(design.name, { ...design.set, inks }, Object.fromEntries(PLACES.map(s => { const { picture, matches, ...f } = design.faces[s] || faceStart; return [s, { overrides: matches || {}, order: [], ...f, id: picture }]; })));
  const opened = (given, inks = INKS) => { const found = read(given, inks); ok(found.design, found.error); return found; };
  const changed = change => { const d = JSON.parse(toFile(whole(), held)); change(d); return d; }; // a file that has been tampered with
  const holder = (d, { each }) => each === 'face' ? d.faces.front : each === 'tray' ? d.set.trays[0] : d.set; // what has a setting
  const unlid = (d, name) => { if (['lid', 'lidDecor'].includes(name)) delete d.faces.lid; }; // without either of these, no lid has a picture
  const clean = d => signature(onPage(opened(d)));

  const tests = {
    'every setting, crop, match and order comes back from the browser and from a file': () => {
      for (const s of SETTINGS.filter(s => !s.each)) differ(set[s.name], s.initial, s.name);
      for (const k in WORDS) differ(WORDS[k], faceStart[k], k); same(WORDS.plateFrom, 'text');
      same(whole().faces.front, { picture: 'a', name: 'koi', label: 'koi.png', ...WORDS, zoom: 1.2345678901234567, fit: 'whole', behind: '#12ab34', colours: 3, panX: 0.1, panY: 1, matches: { '#8fd0ea': 'f1', '#112233': 'f6' }, order: ['f6', 'f1', 'f0'] });
      for (const given of [{ ...whole(), pictures: held }, fromFile(toFile(whole(), held))]) {
        const found = opened(given);
        same([found.notes, found.less, found.unknown], [[], false, false]); same(onPage(found), whole()); same(signature(onPage(found)), signature(whole()));
        same(Object.keys(found.pictures).sort(), ['a', 'b', 'c']); // once each, though one is on two walls
        for (const key in held) same(Buffer.from(found.pictures[key].bytes), Buffer.from(held[key]));
      }
    },
    'a picture that is not on the box does not travel with it': () => {
      ok(!toFile(whole(), held).includes('private')); same(Object.keys(whole().faces).sort(), ['back', 'front', 'left', 'lid']);
      for (const changes of [{ lid: false }, { lidDecor: 'pattern' }]) ok(!('lid' in describe('Mine', { ...set, ...changes }, faces).faces));
    },
    'the picture on the lid is kept like one on a wall, without any text': () => {
      const wanted = { picture: 'c', name: 'owl', label: 'owl.png', zoom: 2, fit: 'fill', behind: '#ffffff', colours: 4, panX: 0.5, panY: 0.5, matches: { '#8fd0ea': 'f3' }, order: ['f3', 'f0'] };
      same(whole().faces.lid, wanted); same(opened(changed(() => {})).design.faces.lid, { ...faceStart, ...wanted });
      const lost = opened(changed(d => { delete d.pictures.c; })); same([lost.notes.length, lost.less], [1, true]); match(lost.notes[0], /^The lid picture was left out because it was not stored with the box\. A sample picture is shown instead\.$/);
      const text = opened(changed(d => { d.faces.lid.plateText = 'HI'; })); same([text.less, text.unknown, text.design.faces.lid.plateText], [true, true, '']); match(text.notes[0], /: plate text of the lid picture\. Use a newer version/); // as one may write it some day
      const waiting = read({ ...whole(), pictures: { a: held.a, b: held.b } }, INKS, ['c']); same([waiting.notes, waiting.less], [['The lid picture could not be read, so a sample picture is shown for now.'], false]);
      same([designs.placeOf('lid'), designs.placeOf('left')], ['lid', 'left wall']);
    },
    'the filaments of the printer do not count as a change': () => {
      const inks = INKS.map(k => ({ ...k, hex: '#000000', name: 'x', on: false }));
      same(signature(describe('Mine', { ...set, inks }, faces)), signature(whole())); differ(signature(describe('Mine', { ...set, width: 1 }, faces)), signature(whole()));
    },
    'a design from before a setting existed gets its starting value': () => {
      for (const s of SETTINGS) {
        const d = changed(d => { delete holder(d, s)[s.name]; unlid(d, s.name); }), found = opened(d);
        same(holder(found.design, s)[s.name], s.initial, s.name); same(found.notes, [], s.name);
      }
    },
    'a design from before cutouts has none, and a bad one goes by itself': () => {
      const { design, notes, less } = opened(changed(d => { for (const name of ['cutouts', 'cutoutWidth', 'cutoutDepth']) delete d.set[name]; })); same([design.set.cutouts, design.set.cutoutWidth, design.set.cutoutDepth, notes, less], [[], 25, 20, [], false]);
      const bad = opened(changed(d => { d.set.cutouts.push('roof1'); })); same([bad.design.set.cutouts, bad.notes.length, bad.less], [['front2', 'x1,1'], 1, true]); match(bad.notes[0], /: Finger cutouts\.$/);
    },
    'a design from before holes in the floor has none, and a bad one goes by itself': () => {
      const { design, notes, less } = opened(changed(d => { delete d.set.floorHoles; delete d.set.floorHoleWidth; })); same([design.set.floorHoles, design.set.floorHoleWidth, notes, less], [[], 20, [], false]);
      const bad = opened(changed(d => { d.set.floorHoles.push('x1,1'); })); same([bad.design.set.floorHoles, bad.notes.length, bad.less], [['s1,1'], 1, true]); match(bad.notes[0], /: Holes in the floor\.$/);
    },
    'a design from before removable dividers has none, and a bad one goes by itself': () => {
      const { design, notes, less } = opened(changed(d => { for (const name of ['looseDividers', 'spareSlots', 'slotSpacing']) delete d.set[name]; })); same([design.set.looseDividers, design.set.spareSlots, design.set.slotSpacing, notes, less], [[], false, 20, [], false]);
      const bad = opened(changed(d => { d.set.looseDividers.push('front0'); })); same([bad.design.set.looseDividers, bad.notes.length, bad.less], [['x0,1'], 1, true]); match(bad.notes[0], /: Removable dividers\.$/); // no wall can be taken out
    },
    'a design from before lifting floors has none, and a bad one goes by itself': () => {
      const { design, notes, less } = opened(changed(d => { delete d.set.liftingFloors; })); same([design.set.liftingFloors, notes, less], [[], [], false]);
      const bad = opened(changed(d => { d.set.liftingFloors.push('y0,0'); })); same([bad.design.set.liftingFloors, bad.notes.length, bad.less], [['s0,0'], 1, true]); match(bad.notes[0], /: Lifting floors\.$/);
    },
    'a design from before trays has none, and a bad list of its sections goes by itself': () => {
      const names = Object.keys(set).filter(name => name.startsWith('tray') && !(name in TRAY_START)); same(names.sort(), ['tray', 'trayRest', 'trays']);
      const { design, notes, less } = opened(changed(d => { for (const name of names) delete d.set[name]; })); same([names.map(name => design.set[name]), notes, less], [names.map(name => defaults[name]), [], false]); same(design.set.tray, false);
      const bad = opened(changed(d => { d.set.trays[0].trayMergedSections.push('s0,0'); })); same([bad.design.set.trays, bad.notes.length, bad.less], [set.trays, 1, true]); match(bad.notes[0], /: Merged sections of a tray\.$/);
    },
    'trays that make no sense are left out, and there are never more than there may be': () => {
      const { trays: START } = defaults; same(START.length, 1);
      for (const [trays, left] of [[null, START], ['x', START], [{}, START], [[], START], [[null, 7], START], [[set.trays[2], 'x'], [set.trays[2]]], [Array(5000).fill(set.trays[0]), Array(10).fill(set.trays[0])]]) {
        const { design, notes, less } = opened(changed(d => { d.set.trays = trays; })); same([design.set.trays, notes.length, less], [left, 1, true], JSON.stringify(trays)?.slice(0, 80)); match(notes[0], /: Trays\.$/);
      }
      const newer = opened(changed(d => { d.set.trays[1].trayColour = 'red'; })); same([newer.unknown, newer.design.set.trays], [true, set.trays]); match(newer.notes[0], /tray colour of tray 2/);
      const { design } = opened(changed(d => { d.set.trays[1] = { trayDepth: 14 }; })); same(design.set.trays[1], { ...TRAY_START, trayDepth: 14 });
      design.set.trays[1].trayColumnWidths.push(3); same(opened(changed(d => { d.set.trays[1] = {}; })).design.set.trays[1], TRAY_START); // each has lists of its own
    },
    'a design from before sections had sizes opens with equal ones': () => {
      const { design, notes, less } = opened(changed(d => { for (const name of ['columnWidths', 'rowDepths', 'mergedSections']) delete d.set[name]; }));
      same([design.set.columnWidths, design.set.rowDepths, design.set.mergedSections, notes, less], [[], [], [], [], false]);
    },
    'a bad size or merged section loses only itself, and is named': () => {
      const lists = ({ set }) => [set.columnWidths, set.rowDepths, set.mergedSections];
      for (const [name, bad, kept, words] of [
        ['columnWidths', [null, 40.5, '30', 5], [[null, 40.5, null, 5], [30], [[0, 0, 2, 1], [3, 0, 1, 2]]], /: Column widths\.$/], ['rowDepths', null, [[null, 40.5], [], [[0, 0, 2, 1], [3, 0, 1, 2]]], /: Row depths\.$/],
        ['mergedSections', [[0, 0, 2, 1], [1, 0, 2, 1], { column: 3 }], [[null, 40.5], [30], [[0, 0, 2, 1]]], /: Merged sections\.$/],
      ]) { const { design, notes, less } = opened(changed(d => { d.set[name] = bad; })); same([lists(design), notes.length, less], [kept, 1, true]); match(notes[0], words); }
    },
    'designs of version 1 open, with their fit and border colour': () => {
      const { inks, ...old } = { ...copy(defaults), width: 123, boxInk: 'f2', lidText: 'HI', fit: 'whole', behind: '#ff0000' };
      const { design, notes, pictures } = opened({ version: 1, name: 'Old', set: old });
      same([design.version, design.name, design.set.width, design.set.boxInk, design.set.lidText], [DESIGN_VERSION, 'Old', 123, 'f2', 'HI']);
      same(design.faces.front, { ...faceStart, fit: 'whole', behind: '#ff0000', picture: null, name: '', label: '', matches: {}, order: [] });
      same(Object.keys(pictures), []); same(notes.length, 1); match(notes[0], /before pictures were kept/);
      for (const p of PRESETS) { const found = opened({ version: 1, name: p.name, set: { ...defaults, ...p.set } }); for (const [k, v] of Object.entries(p.set)) same(found.design.set[k], v, p.name); }
      same(opened({ set: old }).design.set.width, 123); // the version was not always there
    },
    'the last box of the earliest versions opens': () => {
      const { design } = opened({ ...copy(defaults), walls: undefined, name: 'Pens', ribs: false, width: 150, zoom: 3 });
      same([design.name, design.set.width, design.set.walls, design.faces.front.zoom], ['Pens', 150, { front: 'plate', back: 'plain', left: 'plain', right: 'plain' }, 1]);
    },
    'a newer version is refused, and so is what is not a design': () => {
      match(read(changed(d => { d.version = DESIGN_VERSION + 1; }), INKS).error, /newer version/);
      for (const bad of [null, 3, 'x', [], {}, { set: 3 }, { version: 1 }, { version: 1, set: [] }, { version: 2, set: { what: 1 } }, { version: -1, set: { width: 90 } }, { version: 1.5, set: { width: 90 } }, { version: '2', set: { width: 90 } }, fromFile('{"version":2,'), fromFile('')])
        match(read(bad, INKS).error, /not a design/, JSON.stringify(bad));
    },
    'a bad value loses only itself, and is named': () => {
      const good = opened(changed(() => {})).design;
      for (const s of SETTINGS.filter(s => !['boxInk', 'lidInk', 'lidFont', 'plateFont', 'plateInk', 'plateGround'].includes(s.name))) for (const bad of [null, {}, [], s.type === 'number' ? '90' : 7.5, s.type === 'switch' ? 'true' : '<img src=x>']) {
        if (s.name === 'zoom' && bad === 7.5 || s.type === 'text' && typeof bad === 'string') continue; // these are fine
        const { design, notes, less } = opened(changed(d => { holder(d, s)[s.name] = bad; unlid(d, s.name); }));
        const label = `${s.name}: ${JSON.stringify(bad)}`, wanted = copy(good); holder(wanted, s)[s.name] = s.initial; unlid(wanted, s.name);
        same(copy(design), wanted, label); same([notes.length, less], [1, true], label); ok(notes[0].includes(s.label.replace(/ \(mm²?\)$/, '')), notes[0]);
      }
      for (const [change, words] of [
        [d => { d.set.walls.right = '__proto__'; }, /Style of the right wall/], [d => { d.set.walls = 4; }, /Style of the walls/], [d => { d.set.lidText = 'x'.repeat(5000); }, /Text on the lid/],
        [d => { d.faces.front.matches = 'x'; }, /Colour matches of the front/], [d => { d.faces.front.matches = { javascript: 'f1' }; }, /Colour matches/], [d => { d.faces.front.order = {}; }, /Print order/], [d => { d.faces.front.order = ['f1', 3]; }, /Print order/],
        [d => { d.faces.front.panX = 'left'; }, /Place of the crop/], [d => { d.set.lid = d.set.lidTextBold = true; d.set.lidFont = 'Comic'; }, /“Comic” is not on this computer/], [d => { d.set.lid = false; d.set.lidFont = 'Comic'; }, /“Comic” is not/], [d => { d.set.lid = false; d.set.lidInk = 'x'; }, /colour of the lid/],
        [d => { d.faces.front.plateFont = 'Comic'; }, /“Comic” is not on this computer, so the text on the front faceplate has the standard one/], [d => { d.faces.front.plateFont = 4; }, /Font of the front faceplate/], [d => { d.faces.front.plateInk = 4; }, /Text colour of the front faceplate/], [d => { d.faces.front.plateText = 'x'.repeat(5000); }, /Text on the faceplate/],
        [d => { d.name = 'x'.repeat(61); }, /name was too long/], [d => { d.name = 4; }, /: Name\./], [d => { d.faces.front.label = 'x'.repeat(301); }, /Name of the front/], [d => { d.faces.right = d.faces.front; }, /left out: right picture/],
      ]) { const { notes, less } = opened(changed(change)); match(notes.join(), words); ok(less, String(change)); }
      const far = opened(changed(d => { Object.assign(d.faces.front, { zoom: 1e9, panX: -4, colours: 99 }); })), { zoom, panX, colours } = far.design.faces.front; match(far.notes.join(), /Zoom.*Place of the crop.*Number of colours/);
      same([zoom, panX, colours], [1, 0.5, 0]);
      for (const bad of [null, 5, [], { front: 9 }]) opened(changed(d => { d.faces = bad; d.inks = bad; d.pictures = bad; d.name = bad; }));
    },
    'a setting of a newer version is named when it is left out': () => {
      const newer = changed(d => { d.set.madeUpThing = 3; d.set['<b>'] = 1; d.faces.front.tilt = 4; }), { design, notes, less, unknown } = opened(newer);
      same([less, unknown, notes.length], [true, true, 1]); match(notes[0], /does not know these settings.*: made up thing, <b>, tilt of the front picture\. Use a newer version/); same(signature(onPage({ design })), signature(whole()));
      match(opened(changed(d => { for (let i = 0; i < 900; i++) d.set['x' + i] = 1; })).notes[0], /x11 and 888 more/);
      for (const change of [d => { d.set.walls.right = 'zigzag'; }, ...SETTINGS.filter(s => s.options).map(s => d => { holder(d, s)[s.name] = 'new'; })]) { const { less, unknown } = opened(changed(change)); same([less, unknown], [true, true], String(change)); }
      same(opened(changed(d => { d.set.walls.right = 4; d.set.width = 'x'; })).unknown, false); // which are only faults
      const old = opened({ version: 1, name: 'Old', set: { ...copy(defaults), ribs: true } }); same([old.less, old.unknown], [false, false]); // which had things that are gone now
    },
    'only a sound picture inside the design is used, and a bad one loses only itself': () => {
      const jpeg = new Uint8Array(40); jpeg.set([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 20, 0, 30, 3]); jpeg.set([0xff, 0xd9], 38);
      const webp = Buffer.alloc(40); webp.write('RIFF'); webp.writeUInt32LE(32, 4); webp.write('WEBPVP8X', 8); webp.writeUIntLE(29, 24, 3); webp.writeUIntLE(19, 27, 3);
      for (const [bytes, type] of [[jpeg, 'jpeg'], [webp, 'webp']]) same(opened(changed(d => { d.pictures.a = url(bytes, type); })).pictures.a.type, 'image/' + type);
      const big = Buffer.from(jpeg); big.writeUInt16BE(5000, 15); const wide = Buffer.from(webp); wide.writeUIntLE(1e6, 24, 3);
      // A size after bytes that fill the space before a mark, and a small one where they would lead a careless reader.
      const filled = size => { const b = new Uint8Array(70000), frame = n => [0xff, 0xc0, 0, 17, 8, n >> 8, n & 255, n >> 8, n & 255, 3]; b.set([0xff, 0xd8, 0xff, 0xff, 0xff, ...frame(size)]); b.set(frame(20), 4 + 0xffff); b.set(frame(20), 4 + 0xffc0); b.set([0xff, 0xd9], 69998); return b; };
      same(opened(changed(d => { d.pictures.a = url(filled(30), 'jpeg'); })).pictures.a.width, 30);
      const flipped = png(); flipped[50] ^= 1; const cut = png().subarray(0, 60);
      for (const [picture, why] of [
        ['https://example.com/a.png', /not a PNG, JPEG or WebP picture kept inside/], ['file:///etc/hosts', /not a PNG/], ['//example.com/a.png', /not a PNG/], ['blob:null/1', /not a PNG/], ['data:image/svg+xml;base64,PHN2Zz4=', /not a PNG/], ['data:image/png,abc', /not a PNG/], ['data:text/html;base64,AAAA', /not a PNG/],
        [{ 0: 1 }, /not a PNG/], [7, /not a PNG/], [undefined, /not stored with the box/], ['data:image/png;base64,***', /damaged/], ['data:image/png;base64,', /damaged/], [url(Buffer.from('<svg onload=alert(1)>'.repeat(4))), /damaged/],
        [url(png(MOST_SIDE + 1, 1)), /4000 pixels/], [url(filled(20000), 'jpeg'), /4000 pixels/], [url(png(60000, 60000)), /4000 pixels/], [url(png(0, 0)), /damaged/], [url(big, 'jpeg'), /4000 pixels/], [url(wide, 'webp'), /4000 pixels/], ['data:image/png;base64,' + 'A'.repeat(9e7), /4000 pixels/], [url(flipped), /damaged/], [url(cut), /damaged/], [url(jpeg.subarray(0, 37), 'jpeg'), /damaged/], [url(webp.subarray(0, 37), 'webp'), /damaged/],
      ]) {
        const { design, pictures, notes } = opened(changed(d => { d.pictures.a = picture; })), label = String(picture).slice(0, 60);
        same(Object.keys(pictures).sort(), ['b', 'c'], label); same(notes.length, 2, label); for (const note of notes) match(note, why);
        ok(!/sample/.test(notes[0]) && /sample picture is shown instead/.test(notes[1]), label); // the front shows its text, which stays
        same(design.faces.front, { ...faceStart, ...WORDS, fit: 'whole', behind: '#12ab34', picture: null, name: '', label: '', matches: {}, order: [] }, label);
        same(design.faces.left.picture, 'b'); same(design.set.width, set.width);
      }
      for (const key of ['toString', { a: 1 }, { toString: 1 }, ['a'], 7, null]) { const { design, notes, less } = opened(changed(d => { d.faces.left.picture = key; })); match(notes.join(), /left picture was left out because it was not stored/); same([less, design.faces.front.picture], [true, 'a']); }
      const odd = fromFile(toFile(whole(), held).replaceAll('"a"', '"__proto__"')), found = opened(odd); // a key like any other
      same(found.notes, []); same(Object.keys(found.pictures).sort(), ['__proto__', 'b', 'c']); same(found.design.faces.front.picture, '__proto__');
    },
    'nothing about a picture is lost if it is the sample, or cannot be read for now': () => {
      for (const picture of [undefined, 'data:image/png;base64,***']) { // which the page draws again
        const { design, notes, less } = opened(changed(d => { d.faces.front.picture = 'sample-1'; d.pictures['sample-1'] = picture; })), wanted = whole(); wanted.faces.front.picture = 'sample-1';
        delete wanted.inks; same([notes, less], [[], false]); same(copy(design), copy({ ...wanted, faces: { ...wanted.faces, lid: { ...faceStart, ...wanted.faces.lid } } }));
      }
      const { design, pictures, notes, less } = read({ ...whole(), pictures: { b: held.b, c: held.c } }, INKS, ['a']); same([notes.length, less, Object.keys(pictures).sort()], [2, false, ['b', 'c']]); match(notes[0], /^The front picture could not be read. Its text is still shown/); match(notes[1], /back picture could not be read, so a sample picture is shown for now/);
      // What stands in for it is not taken for it, until somebody changes that.
      const stand = face({ id: 'sample-2', ...WORDS }), now = () => describe('Mine', set, { ...faces, front: stand }); designs.standIn(stand, design.faces.front); ok(designs.isAway(stand)); same(signature(now()), signature(whole()));
      stand.zoom = 2; ok(!designs.isAway(stand)); same(now().faces.front.picture, 'sample-2'); stand.zoom = 1; same(signature(now()), signature(whole()));
      stand.plateText = 'New'; stand.plateFrom = 'picture'; ok(designs.isAway(stand)); same(now().faces.front, { ...whole().faces.front, plateText: 'New', plateFrom: 'picture' }); // text has nothing to do with its picture
      same(designs.picturesOf({ ...whole(), held: ['z', 'a', 3] }), ['z', 'a', 'b', 'c']); same(designs.picturesOf(null), []);
    },
    'a kept picture holds nothing but the picture': () => {
      const bare = png(), full = png(3, 2, [chunk('tEXt', Buffer.from('Comment\0at home')), chunk('eXIf', Buffer.from('51.5N')), chunk('iCCP', Buffer.from('x'))]);
      same(barePng(full), bare); same(barePng(new Uint8Array([...full, 1, 2, 3])), bare); same(barePng(bare), bare); same(barePng(new Uint8Array(3)), null);
    },
    'filaments are found again by name and colour': () => {
      const ids = ({ design }) => [design.set.boxInk, design.set.lidInk, design.faces.front.matches, design.faces.front.order];
      const mine = ['f2', 'f3', { '#8fd0ea': 'f1', '#112233': 'f6' }, ['f6', 'f1', 'f0']];
      same(ids(opened(changed(() => {}))), mine);
      const renumber = INKS.map((k, i) => ({ ...k, id: 'f' + (i + 3) % 7 })).reverse(), moved = found => JSON.parse(JSON.stringify(found).replace(/"f(\d)"/g, (_, i) => `"f${(Number(i) + 3) % 7}"`));
      const found = opened(changed(() => {}), renumber); same(ids(found), moved(mine)); same(found.notes, []);
      same(ids(opened(changed(() => {}), INKS.map(k => k.id === 'f1' ? { ...k, hex: '#00ff00' } : k.id === 'f6' ? { ...k, name: 'Walnut' } : k))), mine); // changed since, but the same
      const twins = [...INKS.slice(3), { id: 'x', name: 'Jade', hex: '#2f8049', on: true }, { ...INKS[1], id: 'y' }]; same(opened(changed(() => {}), twins).design.faces.front.matches['#8fd0ea'], 'y'); // the name decides between two of one colour
    },
    'a missing filament is matched automatically, in words': () => {
      const inks = INKS.filter(k => !['f1', 'f2'].includes(k.id)), before = copy(inks), { design, notes } = opened(changed(d => { d.set.lid = true; }), inks);
      same(inks, before); same([design.set.boxInk, design.faces.front.matches, design.faces.front.order], ['f4', { '#112233': 'f6' }, ['f6', 'f0']]); // silver is nearest to white
      same(notes.length, 2); match(notes[0], /colour of the box, “White”.*“Silver”/); match(notes[1], /“Green” is not one of your filaments.*front picture.*automatically/);
      const last = opened(changed(() => {}), INKS.filter(k => k.id !== 'f6')); same(last.design.faces.front.order, []); match(last.notes.join(), /print order of the front picture is automatic/); // its lowest filament is gone
      const off = opened(changed(() => {}), INKS.map(k => ({ ...k, on: k.id !== 'f6' }))); same([off.design.faces.front.order, off.design.faces.front.matches], [['f6', 'f1', 'f0'], { '#8fd0ea': 'f1' }]); // it has its place again once it is ticked
      match(off.notes.join(), /“Brown” is not ticked/); ok(off.less && opened(changed(d => { d.set.lid = true; }), inks).less);
      const other = INKS.map(k => k.id === 'f1' ? { ...k, name: 'Red', hex: '#ff0000' } : k); match(opened(changed(() => {}), other).notes.join(), /“Green”/); // the number is not enough
      const few = opened(changed(() => {}), INKS.map((k, i) => ({ ...k, on: i > 4 }))); same(few.design.faces.front.colours, 2); match(few.notes.join(), /had 3 colours, but only 2/);
    },
    'a filament of text that is missing or not ticked is replaced in words, and never by that of the other': () => {
      const inksOf = ({ design }) => [design.faces.front.plateInk, design.faces.front.plateGround], change = d => { Object.assign(d.faces.front, { matches: {}, order: [] }); }, open = (inks, more = () => {}) => opened(changed(d => { change(d); more(d); }), inks);
      same(inksOf(open(INKS.map((k, i) => ({ ...k, id: 'x' + i })).reverse())), ['x4', 'x5']);
      const gone = open(INKS.filter(k => k.id !== 'f4')); same([inksOf(gone), gone.less, gone.notes.length], [['f2', 'f5'], true, 1]); match(gone.notes[0], /^“Silver” is not one of your filaments, so the text on the front faceplate is “White”\.$/);
      const off = open(INKS.map(k => ({ ...k, on: k.id !== 'f5' }))); same(inksOf(off), ['f4', 'f1']); match(off.notes[0], /^“Grey” is not ticked in your filaments, so the background of the text on the front faceplate is “Green”\.$/);
      same(inksOf(open(INKS.filter(k => k.id !== 'f5'), d => { d.faces.front.plateInk = 'f1'; })), ['f1', 'f6']); // green is nearest to grey, but is that of the text
      const kept = open(INKS.filter(k => k.id !== 'f4'), d => { d.faces.front.plateFrom = 'picture'; }); same(kept.notes.length, 1); // text that is not on show now
      const none = open(INKS.filter(k => k.id !== 'f3'), d => { Object.assign(d.faces.front, NONE); d.set.lidInk = ''; d.set.lidDecor = 'none'; delete d.faces.lid; }); same([none.notes, inksOf(none)], [[], ['f3', 'f2']]); // and where there is none
      const one = open(INKS.map(k => ({ ...k, on: k.id === 'f5' }))); same(inksOf(one), ['f4', 'f5']); // there is no other, which the page refuses
      ok(whole().inks.some(k => k.id === 'f4') && whole().inks.some(k => k.id === 'f5'));
    },
    'a stored list of filaments that is damaged gives the usual ones': () => {
      same(designs.soundInks(undefined), INKS); same(designs.soundInks([null, { id: 'a' }, { id: 1, name: 'x', hex: '#000000' }]), INKS); same(designs.soundInks(INKS.slice(2)), INKS.slice(2));
    },
    'reading a design again changes nothing more': () => same(clean(changed(() => {})), signature(whole())),
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
