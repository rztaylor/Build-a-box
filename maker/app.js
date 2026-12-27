// The page: reads the controls, sends the framed images to the engine in a
// worker, and saves the result. Whether a box can be made is decided in checks.js.
// What the parts are is in parts.js, showing and listing them in preview.js, the
// size of the printer's bed in bed.js, the plan of the inside in plan.js, the sizes
// of a box measured by section in sectionsizes.js, drawing text in letters.js, starting
// from an item in itemform.js, and keeping designs in library.js. Nothing leaves this
// computer.
{
const $ = id => document.getElementById(id);
const BEDSIZE = 'box-maker-bed';
const stored = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const DEFAULTS = { ...Object.fromEntries(SETTINGS.filter(s => !s.each).map(s => [s.name, s.initial])), ...OTHER };
const copy = v => JSON.parse(JSON.stringify(v));
let set = copy(DEFAULTS);
const { list: PATTERNS, height: patternHeight } = makePatterns();
const STYLES = { plate: 'Faceplate', plain: 'Plain', ribs: 'Ribs', ...Object.fromEntries(Object.entries(PATTERNS).map(([id, [name]]) => [id, name])) };
const boxParts = makeBoxParts(), { sizes: measures, sides: SIDES } = boxParts, checks = makeChecks(boxParts);
const letters = makeLetters(), FONTS = letters.fonts;
const designs = makeDesigns({ sides: SIDES, styles: Object.keys(STYLES), fonts: FONTS }), pictures = makePictures(designs);
// Each wall with a faceplate has its own picture, crop and colours, and its own text. The
// lid is a face like them, but for text: that is one of the lid's own settings.
const PER_FACE = designs.faceStart, PER_IMAGE = Object.fromEntries(['plateFrom', 'zoom', 'panX', 'panY', 'colours'].map(k => [k, PER_FACE[k]])); // what starts afresh with a new picture
const blank = () => ({ ...PER_FACE, picture: null, name: '', label: '', id: null, coming: null, away: null, overrides: {}, shifts: [], order: [], key: '', of: null, out: null, result: null });
const FACES = [...SIDES, 'lid'], faces = Object.fromEntries(FACES.map(s => [s, blank()]));
let tab = 'box', wall = 'front', side = 'front', level = 0, made = null, pending = null, PARTS = [];
const plated = (walls = set.walls) => SIDES.filter(s => walls[s] === 'plate');
const pictured = () => designs.facesOf(set); // the faces in use: the walls with a faceplate, and the lid if it has a picture
const plateNear = () => set.walls[wall] === 'plate' ? wall : plated()[0]; // a wall with a faceplate, if any: the one being worked on if it can be
const face = () => faces[side], tray = () => set.trays[level]; // those that are being worked on
const FOR_PLATES = SETTINGS.filter(s => s.when === 'faceplate').map(s => s.name); // out of sight while the lid is edited

// ---------- the controls ----------
// Each one is a label holding its control, whose id is the setting's name. The size
// of the printer's bed has controls like any other, but bed.js looks after them.
for (const s of [...SETTINGS, ...BED]) {
  const row = document.createElement('label'), tag = { choice: 'select', text: 'textarea' }[s.type] || 'input', control = document.createElement(tag), place = document.querySelector(`[data-slot=${s.slot}]`);
  row.append(s.label, control); control.id = s.name;
  if (tag === 'input') control.type = { switch: 'checkbox', colour: 'color' }[s.type] || s.type;
  if (tag === 'textarea') { control.rows = 2; control.placeholder = s.hint; control.maxLength = designs.MOST_TEXT; if (s.each) control.dir = 'auto'; }
  if (s.type === 'switch') control.setAttribute('role', 'switch');
  for (const k of ['min', 'max', 'step']) if (k in s) control[k] = s[k];
  for (const [value, text] of s.options || []) control.add(new Option(text, value));
  if (s.type !== 'text' && !place.classList.contains('size')) row.className = 'row';
  if (s.when) row.dataset.when = s.when;
  place.append(row);
}

const viewer = makeViewer($('view'), { sunFollows: true, glide: true });
const say = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'bad' : ''; };
const bed = makeBed({ fields: BED.map(s => $(s.name)), kept: stored(BEDSIZE), keep: size => store(BEDSIZE, size), changed: size => preview.useBed(size) });
const preview = makePreview({
  viewer, bed, list: $('parts'), toggle: $('partsToggle'), title: $('partsTitle'), front: $('front'), angle: $('angle'), spoken: $('shown'), fit: $('fitted'), standing: () => turnTo(tab), download: p => save(stl(p.mesh.positions), p.file + '.stl'),
  hidden: () => ({ inside: ['trays', 'lid'], tray: ['lid', ...set.trays.slice(0, level).map((_, i) => `tray ${i + 1}`)] })[tab] || [], // so that each plan is of what is on show
  picked: p => { if (pictured().includes(p.wall)) { pick(p.wall); explain(); } }, // so that what is on show is what is edited
});
const plan = makePlan({
  at: $('plan'), more: $('planMore'), layOut: boxParts.layOut, number: v => number(v),
  haves: [
    { list: 'cutouts', of: 'edges', label: 'Finger cutout', offer: 'give it a finger cutout', now: () => ({ barred: checks.cutoutBars(set), wide: set.cutoutWidth }) },
    { list: 'floorHoles', of: 'sections', label: 'Hole in the floor', offer: 'give it a hole in the floor', now: () => ({ barred: checks.holeBars(set), wide: set.floorHoleWidth }) },
    { list: 'looseDividers', of: 'edges', inner: true, label: 'Removable', words: ['removable', 'cannot be removable'], look: 'loose', offer: 'be made removable', now: () => ({ barred: checks.looseBars(set) }) },
    { list: 'liftingFloors', of: 'sections', label: 'Lifting floor', look: 'lifting', offer: 'put a lifting floor in it', now: () => ({ barred: {}, about: liftNotes() }) }],
  changed: ({ widths, depths, merged, ...others }) => { Object.assign(set, { columnWidths: widths, rowDepths: depths, mergedSections: merged, ...others }); changed = 'plan'; notes(); library.keep(); later(); },
});
const trayPlan = makePlan({
  at: $('trayPlan'), more: $('trayPlanMore'), name: 'tray', layOut: boxParts.layOut, number: v => number(v), haves: [],
  changed: ({ widths, depths, merged }) => { set = withChanges(set, { trayColumnWidths: widths, trayRowDepths: depths, trayMergedSections: merged }, level); changed = 'trayPlan'; notes(); library.keep(); later(); },
});
const sectionSizes = makeSectionSizes({
  at: $('sectionSizes'), number: v => number(v),
  changed: ({ widths, depths }) => {
    if (widths !== set.columnWidths) delete shared?.columnWidths; if (depths !== set.rowDepths) delete shared?.rowDepths; // or a size that is typed could make way for the one from before
    Object.assign(set, { columnWidths: widths, rowDepths: depths }); changed = 'sectionSizes'; notes(); offers(); drawBox(); library.keep(); later();
  },
});
if (!viewer) say('This browser cannot show the 3D preview, but the STL still works.', true);

// ---------- engine ----------
const worker = new Worker(URL.createObjectURL(new Blob([`${makeEngine}
${makePatterns}
${makeBoxParts}
  const engine = makeEngine(), boxParts = makeBoxParts(engine.solid, makePatterns());
  onmessage = ({ data }) => {
    try {
      const plates = data.jobs.map(job => ({ on: job.on, out: engine.convert(job) })), onLid = plates.find(p => p.on === 'lid');
      const box = data.box && { ...data.box, ...onLid && { picture: onLid.out } }, parts = box && (data.lidOnly ? { lid: boxParts.makeLid(box) } : boxParts.make(box));
      postMessage({ plates, parts }, [...plates.flatMap(({ out }) => [out.positions, out.map]), ...Object.values(parts || {}).map(p => p.positions)].filter(Boolean).map(a => a.buffer));
    } catch (e) { postMessage({ error: String(e && e.message || e) }); }
  };`], { type: 'text/javascript' })));
let busy = false, again = false, timer = 0;
worker.onmessage = ({ data }) => {
  busy = false;
  if (again) { again = false; run(); return; }
  if (wrong) return; // the settings have since become impossible
  if (data.error) { say('Those parts could not be made: ' + data.error, true); return; }
  finish(data);
};
worker.onerror = e => { busy = false; say('Those parts could not be made: ' + e.message, true); };

const onLayer = (v, least) => wholeLayers(set, v, least);
const inkOf = id => set.inks.find(f => f.id === id);
const number = v => String(Math.round(v * 100) / 100);

const around = () => allowance(set), boxOf = () => boxFrom(set);
// The size of the picture there is room for on a face.
const opening = (s = side) => { if (s === 'lid') return boxParts.pictureRoom(boxOf()); const z = measures(boxOf(), s); return { width: z.pictureWidth, height: z.pictureHeight }; };

const dotsFor = o => Math.min(10, 1800 / Math.max(o.width, o.height)); // to a mm
function frame(s) { // a face's image, or its text, as it sits in the frame or on the lid
  const f = faces[s], { picture } = f, o = opening(s), perMm = dotsFor(o);
  const W = Math.round(o.width * perMm), H = Math.round(o.height * perMm);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = isText(f) ? BEHIND : f.behind; g.fillRect(0, 0, W, H);
  if (isText(f)) { // in whole dots, so that nothing but its two colours is in it
    const text = wording(s), [w, h] = text ? [text.W, text.H].map(n => Math.round(n * text.mm * perMm)) : [];
    if (text) { g.imageSmoothingEnabled = false; g.drawImage(letters.picture(text, LETTER), Math.round((W - w) / 2), Math.round((H - h) / 2), w, h); }
    return { img: g.getImageData(0, 0, W, H).data, W, H };
  }
  const [w, h] = [picture.width, picture.height];
  const scale = Math[f.fit === 'fill' ? 'max' : 'min'](W / w, H / h) * (f.fit === 'fill' ? f.zoom : 1);
  g.imageSmoothingEnabled = !(scale >= 4 && w <= 256); // keep pixel art crisp
  g.imageSmoothingQuality = 'high';
  g.drawImage(picture, (W - w * scale) * f.panX, (H - h * scale) * f.panY, w * scale, h * scale);
  return { img: g.getImageData(0, 0, W, H).data, W, H };
}
// ---------- text ----------
const lettering = () => letters.write(boxOf().text); // that on the lid
const isText = f => f.plateFrom === 'text', sourceOf = f => isText(f) ? 'text' : f.id;
function wording(s) { // that of a faceplate, in the same dots as its picture. Spaces that end a line cannot be seen, so they do not count
  const f = faces[s];
  return isText(f) && f.plateText.trim() ? letters.write({ words: f.plateText.replace(/[^\S\n]+$/gm, ''), eachWay: true, font: f.plateFont, bold: f.plateTextBold, size: f.plateTextSize }, dotsFor(opening(s))) : null;
}
// Before there is any text, nobody has chosen its filaments. If this printer does not have
// the usual ones, others will do.
function startInks(f) {
  for (const [key, other] of designs.TEXT_INKS) if (!inkOf(f[key])?.on) f[key] = (designs.otherInk(null, set.inks, f[other]) || { id: f[key] }).id;
}
// Text on a faceplate must have filaments that are ticked. One that no longer is makes way
// for the closest, which is said. `known` has the filaments there were until now. Where
// there is no text, that waits until there is.
function steady(known = set.inks) {
  const list = set.inks.filter(k => k.on).map(k => `<option value="${k.id}"></option>`).join('');
  for (const s of plated()) {
    const f = faces[s];
    if (isText(f) || f.plateText) for (const [key, other, part] of designs.TEXT_INKS) {
      const was = known.find(k => k.id === f[key]), now = !inkOf(f[key])?.on && designs.otherInk(was, set.inks, f[other]);
      if (now) loosen(() => { f[key] = now.id; }, designs.inkChanged(s, part, inkOf(f[key]) ? designs.notTicked(was) : designs.notHere(was), now));
    }
  }
  for (const [key] of designs.TEXT_INKS) {
    $(key).innerHTML = list; for (const o of $(key).options) o.textContent = inkOf(o.value).name;
    $(key).value = face()[key];
  }
}
// ---------- cropping ----------
// The crop is stored as a zoom (1 is the largest box that fits) and how far
// along its free travel the box sits, so it survives a change of box size.
const ratio = () => { const o = opening(); return o.width / o.height; };
function cropBox() { // in image pixels
  const w = Math.min(face().picture.width, face().picture.height * ratio()) / face().zoom, h = w / ratio();
  return { w, h, x: (face().picture.width - w) * face().panX, y: (face().picture.height - h) * face().panY };
}
function setBox({ x, y, w }) {
  const most = Math.min(face().picture.width, face().picture.height * ratio());
  w = Math.min(most, Math.max(most / 8, w));
  const h = w / ratio(), part = (v, room) => room < 0.5 ? 0.5 : Math.min(1, Math.max(0, v / room));
  face().zoom = most / w; face().panX = part(x, face().picture.width - w); face().panY = part(y, face().picture.height - h);
  $('zoom').value = face().zoom; drawBox(); library.keep(); later();
}
function drawPicture() {
  const c = $('whole'), s = Math.min(1, 800 / Math.max(face().picture.width, face().picture.height));
  c.width = Math.max(1, face().picture.width * s); c.height = Math.max(1, face().picture.height * s);
  c.getContext('2d').drawImage(face().picture, 0, 0, c.width, c.height);
}
function drawBox() {
  const crop = face().fit === 'fill', box = $('box');
  box.hidden = !crop; $('zoom').closest('label').hidden = $('recrop').hidden = !crop; $('behind').closest('label').hidden = crop;
  if (!face().picture || !(ratio() > 0 && ratio() < Infinity)) return;
  const b = cropBox(), pc = (v, of) => 100 * v / of + '%';
  Object.assign(box.style, { left: pc(b.x, face().picture.width), top: pc(b.y, face().picture.height), width: pc(b.w, face().picture.width), height: pc(b.h, face().picture.height) });
  const shape = face().picture.width / face().picture.height / ratio(), used = Math.round(100 * b.w * b.h / face().picture.width / face().picture.height);
  const space = side === 'lid' ? 'space on the lid' : 'opening', why = Math.abs(shape - 1) < 0.01 ? `The image is the same shape as the ${space}.` : `The image is ${shape > 1 ? 'wider' : 'taller'} than the ${space}.`;
  $('cropped').textContent = crop ? `${why} Printing ${used}% of it. Drag the box to move it, or a corner to resize it.` : `${why}${Math.abs(shape - 1) < 0.01 ? '' : ' The border colour fills the rest.'}`;
}
{
  const box = $('box');
  let grab = null;
  box.addEventListener('pointerdown', e => {
    e.preventDefault(); box.focus({ preventScroll: true }); box.setPointerCapture(e.pointerId);
    grab = { x: e.clientX, y: e.clientY, b: cropBox(), corner: e.target.dataset.corner?.split(',').map(Number) };
  });
  box.addEventListener('pointermove', e => {
    if (!grab) return;
    const s = face().picture.width / $('whole').clientWidth, dx = (e.clientX - grab.x) * s, dy = (e.clientY - grab.y) * s, { b, corner } = grab;
    if (!corner) { setBox({ ...b, x: b.x + dx, y: b.y + dy }); return; }
    // The opposite corner stays put, and the box may not grow past the image.
    const [cx, cy] = corner, across = cx ? dx : -dx, down = (cy ? dy : -dy) * ratio();
    const room = Math.min(cx ? face().picture.width - b.x : b.x + b.w, (cy ? face().picture.height - b.y : b.y + b.h) * ratio());
    const least = Math.min(face().picture.width, face().picture.height * ratio()) / 8;
    const w = Math.max(least, Math.min(room, b.w + (Math.abs(across) > Math.abs(down) ? across : down)));
    setBox({ w, x: cx ? b.x : b.x + b.w - w, y: cy ? b.y : b.y + b.h - w / ratio() });
  });
  for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, () => { grab = null; });
  box.addEventListener('keydown', e => {
    const b = cropBox(), n = face().picture.width / (e.shiftKey ? 20 : 100);
    const move = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] }[e.key];
    const size = { '+': 1 / 1.05, '=': 1 / 1.05, '-': 1.05 }[e.key];
    if (move) setBox({ ...b, x: b.x + move[0], y: b.y + move[1] });
    else if (size) { const w = b.w * size; setBox({ w, x: b.x + (b.w - w) / 2, y: b.y + (b.h - w / ratio()) / 2 }); }
    else return;
    e.preventDefault();
  });
  $('recrop').onclick = () => { Object.assign(face(), { zoom: 1, panX: 0.5, panY: 0.5 }); fillIn(); library.keep(); later(); };
}

// The first thing wrong with the box: the reason, and the controls that could put it right.
const problem = (of = set) => checks.faults(of, lettering(), Object.fromEntries(plated().map(s => [s, { ...faces[s], letters: wording(s) }])))[0] || null;
let wrong = null, changed = '';
// Puts the reason beside the control concerned, in the open section if it is
// there, marks that section in the list, and fades the preview, which is old.
function explain() {
  document.querySelectorAll('.tabs .warn').forEach(e => e.classList.remove('warn'));
  document.querySelectorAll('[aria-describedby=why]').forEach(e => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
  document.body.classList.toggle('stale', !!wrong); plan.mark(wrong?.tray ? {} : wrong?.line); if (set.tray) { trayPlan.mark(wrong?.tray && wrong.at === level ? wrong.line : {}); markTrays(); } sectionSizes.mark();
  if (!wrong) { $('why')?.remove(); return; }
  const panelOf = id => $(id).closest('.panel'), away = id => $(id).closest('[hidden]:not(.panel)'); // away: not for the wall being worked on
  // If it is about another faceplate or tray than the one being worked on, that has to be picked first.
  // So does any faceplate, if it is about them all and the lid is being worked on.
  const about = wrong.face || side === 'lid' && wrong.ids.some(id => FOR_PLATES.includes(id)) && plateNear(), elsewhere = about && about !== side, above = wrong.tray && wrong.at !== undefined && wrong.at !== level;
  const ids = elsewhere ? wrong.ids.map(id => id in PER_FACE || FOR_PLATES.includes(id) ? 'whichPlate' : id) : above ? wrong.ids.map(id => id in TRAY_START || id === 'trayPlan' ? 'trayList' : id) : wrong.ids;
  const id = [changed, ...ids].find(id => ids.includes(id) && !away(id)) || ids[0], name = panelOf(id).id.slice(6), t = $('tab-' + name);
  const place = id === 'sectionSizes' && sectionSizes.groupOf(wrong.line) || $(id).closest('.size') || $(id).closest('label') || $(id).closest('details') || $(id), folded = $(id).closest('details');
  if (folded) folded.open = true;
  if ($('why')?.textContent !== wrong.text || place.nextElementSibling !== $('why')) { // once, so it is read out once
    $('why')?.remove();
    const p = Object.assign(document.createElement('p'), { className: 'wrong', id: 'why', textContent: wrong.text });
    p.setAttribute('role', 'alert'); place.after(p);
  }
  if ([id, wrong.ids[0]].includes('sectionSizes')) sectionSizes.mark(wrong.line); // even if the reason is beside the number of columns
  if (!['plan', 'trayPlan', 'trayList', 'sectionSizes'].includes(id)) { $(id).setAttribute('aria-invalid', 'true'); $(id).setAttribute('aria-describedby', 'why'); } // those mark their own fields
  t.classList.add('warn'); $('sum-' + name).textContent = 'Needs a change';
  $('sum-print').textContent = 'Waiting for a change';
  say(name === tab ? 'This can’t be made yet. The reason is beside the setting.' : wrong.text + ' ', true);
  if (name !== tab) $('status').append(Object.assign(document.createElement('button'), { textContent: `Go to ${t.querySelector('b').textContent}`, onclick: () => { if (elsewhere) choose(about); if (above) pickTray(wrong.at); openTab(name, true); } }));
  $('facts').textContent = '';
}
function run() {
  clearTimeout(timer); timer = 0;
  wrong = problem(); summaries(); explain();
  preview.ready(false); $('png').disabled = true;
  if (wrong) return;
  if (busy) { again = true; return; }
  busy = true; say('Working…'); if (!made) $('sum-print').textContent = 'Working…';
  // Only what has changed since last time is made again.
  const box = boxOf(), boxKey = JSON.stringify(box), jobs = [];
  for (const s of pictured()) {
    const f = faces[s], { width, height } = opening(s), { reach } = s === 'lid' ? {} : measures(box, s);
    const options = {
      ...conversionOf(set, f), filaments: set.inks.filter(k => k.on).map(({ id, hex }) => ({ id, hex })), keepDrawn: true, placeNew: true, width, height,
      ...s === 'lid' ? { thickness: box.lid, step: box.lidPicture.step, levelsOnly: true } : { thickness: box.plate, step: box.step, side: reach, below: reach + box.gap },
    };
    const shown = isText(f) ? ['text', f.plateText, f.plateFont, f.plateTextBold, f.plateTextSize] : [f.id, f.fit, f.zoom, f.panX, f.panY, f.behind];
    const imageKey = JSON.stringify([...shown, width, height]), key = imageKey + JSON.stringify(options);
    if (key !== f.key) jobs.push({ on: s, key, of: sourceOf(f), imageKey, options, ...frame(s) });
  }
  pending = { box, boxKey, from: Object.fromEntries(jobs.map(({ on, key, of }) => [on, { key, of }])) };
  // The lid is made from the levels of its picture. If only those are new, it is the only part made.
  const lidOnly = made?.key === boxKey, needed = !lidOnly || jobs.some(j => j.on === 'lid');
  worker.postMessage({ jobs, lidOnly, box: needed ? { ...box, letters: lettering(), picture: box.lidPicture && faces.lid.out } : null }, jobs.map(j => j.img.buffer));
}
const later = () => { clearTimeout(timer); timer = setTimeout(run, 180); };

// What the filaments chosen by hand and the number of colours cannot be kept for. They
// last until they no longer fit, whatever else is changed, and it is said when they go.
function loosen(change, text) {
  library.forced(change); library.keep(); note(text);
}
function finish({ plates, parts }) {
  for (const { on: s, out } of plates) Object.assign(faces[s], { out, ...pending.from[s] });
  for (const s of SIDES) {
    const f = faces[s], small = set.walls[s] === 'plate' && f.of === 'text' && !!wording(s) && f.out.levels.length < 2;
    if (!small || pending.from[s]) note(`The text on the ${s} faceplate is too small for a plate of this size, so it is not on it. Make its letters bigger.`, small); // once, and until it no longer is so
  }
  for (const s of timer ? [] : pictured().filter(s => !isText(faces[s]))) { // not while there is a newer change, which may put it right
    const f = faces[s], gone = f.out.unmatched.filter(hex => hex in f.overrides);
    for (const { hex, chosen, shifted } of f.out.colours) if (shifted && !f.shifts.includes(chosen)) { f.shifts.push(chosen); // said once, until another choice is made for it
       note(`The ${s} picture no longer has a colour you chose a filament for, so the colour closest to it has that filament. Check it under Colours and print order.`); }
    if (gone.length) loosen(() => { for (const hex of gone) delete f.overrides[hex]; }, `A filament you chose for the ${s} picture is no longer ticked, or its colour is no longer in the picture, so the colour is matched automatically.`);
  }
  if (parts) made = { parts: { ...made?.key === pending.boxKey && made.parts, ...parts }, box: pending.box, key: pending.boxKey };
  for (const s of [...plated(made.box.walls), ...made.box.lidPicture ? ['lid'] : []]) {
    const f = faces[s];
    f.result = { ...f.out, layer: set.layer, levels: f.out.levels.map(l => ({ ...l, ...inkOf(l.filament), from: l.from })) };
  }
  listParts(); report(); showFace();
  preview.ready(true); $('png').disabled = !viewer;
}
// What was last made of the chosen faceplate, unless that was of its text and it now has a
// picture, or the other way round, or of another picture. Its colours are then not those of
// what is there now, and nothing may be chosen for them.
const current = () => face().of === sourceOf(face()) ? face().result : null;
function showFace() { // the colours and print order of the chosen faceplate
  const { overrides, order } = face(), result = current();
  $('made').hidden = $('matched').hidden = !result; $('unmade').hidden = !!result;
  if (!result) { $('matches').replaceChildren(); $('levels').replaceChildren(); return; }
  const choices = id => set.inks.filter(k => k.on).map(k => `<option value="${k.id}"${k.id === id ? ' selected' : ''}></option>`).join('');
  $('matches').innerHTML = result.colours.map((c, i) => `<li class="pick"><span class="sw" style="background:${c.hex}"></span><span class="small">${Math.max(1, Math.round(c.share * 100))}%</span>
    <select id="match${i}" data-match="${c.hex}" aria-label="Filament for this colour">${choices(c.filament)}</select></li>`).join('');
  $('levels').innerHTML = result.levels.map((l, i) => `<li class="level"><span class="sw" style="background:${l.hex}"></span><span><b></b><br><span class="small">${i ? `Change at ${number(l.from)} mm, after layer ${Math.round(l.from / set.layer)}` : 'Start with this'}</span></span>
    <button class="plain" id="up${i}" data-move="${i},-1" aria-label="Print earlier"${i ? '' : ' disabled'}>↑</button><button class="plain" id="down${i}" data-move="${i},1" aria-label="Print later"${i < result.levels.length - 1 ? '' : ' disabled'}>↓</button></li>`).join('');
  document.querySelectorAll('#matches option').forEach(o => { o.textContent = inkOf(o.value).name; });
  document.querySelectorAll('#levels b').forEach((b, i) => { b.textContent = result.levels[i].name; });
  $('rematch').hidden = !Object.keys(overrides).length; $('reorder').hidden = !order.length || isText(face()); // that of text is its style
}
// What the file of a faceplate begins with: the name of its picture, or its text.
const fileFor = f => isText(f) ? [...f.plateText.trim().replace(/[\s\\/:*?"<>|.]+/g, '-')].slice(0, 40).join('') || 'plain' : f.name;
// The list of parts, from what was last made and the colours chosen since.
function listParts() {
  if (!made) return;
  const { parts: meshes, box } = made, hex = (inkOf(set.boxInk) || set.inks[0]).hex;
  const plates = Object.fromEntries(plated(box.walls).map(s => [s, { name: fileFor(faces[s]), mesh: faces[s].result }]));
  PARTS = describeParts({ box, meshes, plates, picture: box.lidPicture && faces.lid.result.levels, colours: { box: hex, lid: (inkOf(set.lidInk) || { hex }).hex }, layer: set.layer, sizes: measures });
  preview.use(PARTS);
}
function report() { // what the status line and the list of sections say about them
  const { parts, box } = made, sides = plated(box.walls), gaps = wordsForGaps(PARTS, box);
  const inside = (key, one) => { const those = PARTS.filter(p => p.key.startsWith(key)), many = those.reduce((n, p) => n + p.at.length, 0); return many ? `, ${grams(those.reduce((v, p) => v + p.mesh.volume * p.at.length, 0))} g for the ${one}${many > 1 ? 's' : ''}` : ''; };
  summaries();
  say(gaps || (FACES.some(s => faces[s].coming) ? ARRIVING : 'Ready to print'), !!gaps);
  $('facts').textContent = `At most ${grams(parts.box.volume + (parts.lid?.volume || 0))} g of PLA for the box${parts.lid ? ' and lid' : ''}${sides.length ? `, ${grams(sides.reduce((v, s) => v + faces[s].out.volume, 0))} g for the faceplate${sides.length > 1 ? 's' : ''}` : ''}${inside('divider-', 'removable divider')}${inside('lift-', 'lifting floor')}${inside('tray-', 'tray')}.`;
}

// ---------- saving ----------
function save(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function stl(p) { // moved so its lowest corner is at zero
  const n = p.length / 9, out = new DataView(new ArrayBuffer(84 + n * 50)), low = [Infinity, Infinity, Infinity];
  p.forEach((v, i) => { if (v < low[i % 3]) low[i % 3] = v; });
  out.setUint32(80, n, true);
  for (let t = 0; t < n; t++) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.subarray(t * 9, t * 9 + 9), o = 84 + t * 50;
    const [ux, uy, uz, vx, vy, vz] = [bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az];
    const m = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], len = Math.hypot(...m) || 1;
    m.forEach((v, i) => out.setFloat32(o + i * 4, v / len, true));
    for (let i = 0; i < 9; i++) out.setFloat32(o + 12 + i * 4, p[t * 9 + i] - low[i % 3], true);
  }
  return new Blob([out], { type: 'model/stl' });
}
$('png').onclick = async () => save(await viewer.picture(), 'box-render.png');
$('copy').onclick = async () => {
  const result = current();
  if (!result) return;
  const text = result.levels.map((l, i) => i ? `Change to ${l.name} at ${number(l.from)} mm (after layer ${Math.round(l.from / set.layer)})` : `Start with ${l.name}, ${number(set.layer)} mm layers`).join('\n');
  try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Copying was blocked'; }
  setTimeout(() => { $('copy').textContent = 'Copy filament changes'; }, 1800);
};

// ---------- pictures ----------
// A big one takes a moment, in which another face may be chosen. So it goes to the one
// that was shown when it was chosen, unless something newer has come there meanwhile.
const ARRIVING = 'Opening the picture…';
async function open(source, label = source?.name || 'Pasted image', name = label.replace(/\.[^.]+$/, '')) { // a file, or the text of an SVG
  if (!source || $('editor').hidden) return;
  const onWalls = tab === 'walls' && side === 'lid', s = onWalls ? plateNear() : side; // what is dropped in Outer walls is not for the lid
  if (!s || !pictured().length) { say(`Give a wall a faceplate first, under Outer walls${onWalls ? '. To change the picture on the lid, open Lid' : set.lid ? ', or the lid a picture, under Lid' : ''}.`, true); return; }
  if (s !== side) { edit(s); turnToFace(s); }
  const f = faces[s], coming = f.coming = { label, from: f.plateFrom };
  named(); $('placed').textContent = ''; say(ARRIVING);
  const { canvas, note: more, message } = await pictures.fromFile(source).catch(e => e);
  if (f.coming !== coming) return; // another picture was chosen for this face, or another design opened
  f.coming = null;
  if (canvas) use(s, canvas, name, label, f.plateFrom !== coming.from && f.plateFrom); else { named(); say(message, true); }
  if (canvas && pictured().includes(s) && !isText(f)) $('placed').textContent = `The ${designs.placeOf(s)} now has ${label}.`;
  if (more) note(`${label} ${more}`);
}
const named = () => { $('name').textContent = face().coming ? `Opening ${face().coming.label}…` : face().label; };
const newKey = was => (was && designs.isSample(was) ? 'sample-' : '') + Math.random().toString(36).slice(2);
function use(s, canvas, name, label, from) { // the face shows it, unless `from` says otherwise, as when text was chosen meanwhile
  const twin = FACES.map(s => faces[s]).find(f => f.picture && pictures.same(f.picture, canvas)); // on another face already
  Object.assign(faces[s], PER_IMAGE, { picture: twin?.picture || canvas, name, label, id: twin?.id || newKey(), overrides: {}, shifts: [], order: [], ...from && { plateFrom: from } });
  if (s === side) edit(s); else drawGallery();
  library.keep(); run();
}
let drawnSample = null;
const balloon = () => drawnSample ||= { picture: sample(), name: 'sample', label: 'Showing a sample picture', id: newKey('sample') };
function lend(s) { // a new faceplate or lid starts with a picture already in use
  const f = faces[s], from = faces[side].picture ? faces[side] : FACES.map(k => faces[k]).find(k => k.picture);
  if (!f.picture) { const { picture, name, label, id } = from || balloon(); Object.assign(f, { picture, name, label, id }); }
}
function sample() { // a balloon, in colours that are not in the filament list
  const c = Object.assign(document.createElement('canvas'), { width: 1600, height: 1000 }), g = c.getContext('2d');
  const blob = (colour, draw) => { g.fillStyle = colour; g.beginPath(); draw(); g.fill(); };
  g.fillStyle = '#8fd0ea'; g.fillRect(0, 0, 1600, 1000);
  for (const [x, y, s] of [[250, 250, 1], [1300, 200, 1.2], [1420, 520, .8], [120, 560, .7]]) blob('#ffffff', () => { for (const [dx, dy, r] of [[-70, 10, 45], [0, -15, 65], [70, 10, 48], [0, 25, 40]]) { g.moveTo(x + (dx + r) * s, y + dy * s); g.arc(x + dx * s, y + dy * s, r * s, 0, 7); } });
  blob('#5da34a', () => { g.moveTo(0, 860); g.bezierCurveTo(300, 700, 500, 780, 800, 850); g.bezierCurveTo(1100, 920, 1350, 720, 1600, 780); g.lineTo(1600, 1000); g.lineTo(0, 1000); });
  const balloon = () => { g.moveTo(735, 690); g.bezierCurveTo(660, 560, 520, 500, 520, 350); g.bezierCurveTo(520, 30, 1080, 30, 1080, 350); g.bezierCurveTo(1080, 500, 940, 560, 865, 690); };
  blob('#d9402f', balloon);
  g.save(); g.beginPath(); balloon(); g.clip();
  for (const [a, b] of [[-190, -95], [95, 190]]) blob('#f6c344', () => { g.moveTo(800 + a * .2, 700); g.bezierCurveTo(800 + a * 1.5, 480, 800 + a * 1.5, 260, 800 + a * .3, 100); g.lineTo(800 + b * .3, 100); g.bezierCurveTo(800 + b * 1.5, 260, 800 + b * 1.5, 480, 800 + b * .2, 700); });
  g.restore();
  g.strokeStyle = '#4a2c1a'; g.lineWidth = 10; g.beginPath(); g.moveTo(745, 690); g.lineTo(765, 790); g.moveTo(855, 690); g.lineTo(835, 790); g.stroke();
  blob('#4a2c1a', () => g.roundRect(750, 780, 100, 80, 12));
  return c;
}
$('file').onchange = e => { open(e.target.files[0]); e.target.value = ''; };
const gallery = makePictureGallery();
$('fromGallery').onclick = async e => {
  const chosen = await gallery.choose({ ...opening(), space: `the ${designs.placeOf(side)}`, picked: face().label, from: e.target });
  if (chosen) open(chosen.svg, chosen.label, chosen.name);
};
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); open(e.dataTransfer.files[0]); });
// Words copied from some programs come with a picture of them. In a field for words, those are what is wanted.
addEventListener('paste', e => {
  if (e.target.matches?.('textarea, input[type=text], input[type=number]') && e.clipboardData.getData('text/plain')) return;
  const f = [...e.clipboardData.files].find(pictures.isPicture); if (f) { e.preventDefault(); open(f); }
});

// ---------- controls ----------
const FIELDS = SETTINGS.map(s => s.name);
const PULLING = { // how to open the lid with each pull
  ridge: 'Pull the ridge on top to open it.',
  scoop: 'Put a thumb in the hollow and pull its front edge to open it.',
  notch: 'Hook a fingertip in the notch and pull to open it.',
  none: 'It has nothing to pull on, so push it open with a flat hand.',
};
const home = id => id in PER_FACE ? face() : id in TRAY_START ? tray() : set;
// As many colours as there are filaments ticked can be chosen for a picture.
function counts() {
  const most = set.inks.filter(f => f.on).length;
  for (const s of FACES) {
    const fewer = designs.fewColours(s, faces[s].colours, most), change = () => { faces[s].colours = most; };
    if (fewer && pictured().includes(s)) loosen(change, fewer); else if (fewer) change();
  }
  $('colours').innerHTML = '<option value="0">Fewest that work</option>' + Array.from({ length: Math.min(8, most) }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
  $('colours').value = face().colours;
}
function fillIn() {
  counts(); steady();
  $('boxInk').innerHTML = set.inks.map(f => `<option value="${f.id}"></option>`).join('');
  [...$('boxInk').options].forEach((o, i) => { o.textContent = set.inks[i].name; });
  $('lidInk').innerHTML = '<option value="">As the box</option>' + $('boxInk').innerHTML;
  [...$('lidInk').options].slice(1).forEach((o, i) => { o.textContent = set.inks[i].name; });
  $('lidFont').innerHTML = $('plateFont').innerHTML = ['sans-serif', ...FONTS].map((f, i) => `<option value="${f}">${i ? f : 'Standard'}</option>`).join('');
  if (set.lidFont !== 'sans-serif' && !FONTS.includes(set.lidFont)) set.lidFont = 'sans-serif';
  if (!inkOf(set.boxInk)) set.boxInk = set.inks[0].id;
  if (!inkOf(set.lidInk)) set.lidInk = '';
  for (const id of FIELDS) $(id).type === 'checkbox' ? $(id).checked = home(id)[id] : $(id).value = home(id)[id];
  named();
  notes(); inks(); drawBox(); drawGallery(); offers();
}
function notes() {
  const t = onLayer(set.thickness, 2), s = onLayer(set.step);
  const b = boxOf(), z = measures(b), inside = boxParts.insideOf(b), sections = inside.sections, fits = [...inside.columns, ...inside.rows].every(line => line.size > 0) && [b.width, b.depth, b.height].every(v => v > 0);
  for (const e of document.querySelectorAll('[data-when]')) e.hidden = !RULES[e.dataset.when](set, wall, face(), side);
  for (const e of document.querySelectorAll('[data-title=picture]')) e.textContent = !RULES.lidPicture(set) ? 'Faceplates' : RULES.plates(set) ? 'Faceplates and lid' : 'Lid picture';
  const out = s => ({ plate: z.slot + b.lip, ribs: b.ribDepth, plain: 0 })[set.walls[s]] ?? b.pattern.depth;
  const more = around(), by = k => `${number(k('width'))} × ${number(k('depth'))} × ${number(k('height'))} mm`;
  for (const s of SETTINGS.filter(s => s.name in more)) { const [least, most] = limitsOf(set, s); $(s.name).min = Math.ceil(least); $(s.name).max = most < least ? '' : Math.floor(most); } // whole, as the arrows of the field count from there
  $('sizeNote').textContent = fits ? set.sizeBy === 'outside' ? `Inside, it is ${by(k => b[k] - more[k])}.` : `The outside of its walls is ${by(k => b[k])}.` : `The ${set.sizeBy === 'outside' ? 'inside' : 'outside'} follows once every size makes sense.`; // never empty, or the fields below would move
  $('boxNote').textContent = fits ? `With its walls’ frames and patterns the box is ${number(b.width + out('left') + out('right'))} × ${number(b.depth + out('front') + out('back'))} × ${number(b.height)} mm overall.` : '';
  $('recessNote').textContent = b.recess && Number.isFinite(b.recess.radius + b.recess.depth) ? `Each recess is made ${number(2 * b.recess.radius)} mm wide and ${number(b.recess.depth)} mm deep, so that what you stick in it fits. For a magnet that lies flush, enter its thickness as the depth. For a rubber foot, enter less, so that it stands out. No supports are needed.` : '';
  const filled = b.trays?.on === 'floor', under = set.trays.length > 1 ? 'trays' : 'tray', high = filled ? `the ${under} on its floor` : `${number(Math.max(0, z.sectionHeight))} mm high${b.trays ? ` under the ${under}` : ''}${z.raised ? ` (${number(z.raisedHeight)} mm in the raised front row)` : ''}`;
  const spaces = [...new Set(sections.map(s => `${number(s.x1 - s.x0)} × ${number(s.y1 - s.y0)} mm`))], low = b.raise > 0 && sections.some(s => !s.row && s.down > 1);
  $('insideNote').textContent = !fits || !Number.isFinite(z.sectionHeight) || b.trays && !filled && !typedRight() ? sections.length > 1 ? `${sections.length} sections` : '' : `${sections.length === 1 ? `One open space, ${spaces[0]}${filled ? ', with' : ' and'}` : spaces.length > 1 ? `${sections.length} sections of different sizes,` : `${sections.length} sections, each ${spaces[0]} and`} ${high}.${low ? ' A section that goes further back than the front row is not raised.' : ''}`;
  const lists = { widths: set.columnWidths, depths: set.rowDepths, merged: set.mergedSections, cutouts: set.cutouts, floorHoles: set.floorHoles, looseDividers: set.looseDividers, liftingFloors: set.liftingFloors };
  plan.show(inside, lists, RULES.asWhole(set)); sectionSizes.show({ columns: inside.columns.length, rows: inside.rows.length }, lists);
  $('heightNote').textContent = `The height is the usable one, from the floor to ${b.trays && !filled ? `the underside of the ${set.trays.length > 1 ? 'lowest ' : ''}tray` : b.lid ? 'the underside of the lid' : 'the rim'}${filled ? `, with the ${under}` : ''}.${z.raisedHeight > 0 && z.raised ? ` In the raised front row it is ${number(z.raisedHeight)} mm.` : ''}`;
  const leftOut = (count, one, why, those) => count === 1 ? ` One ${one} is left out, as its ${why}.` : count ? ` ${count} ${one}s are left out, as their ${those}.` : '';
  const kept = set.cutouts.length - inside.edges.filter(e => set.cutouts.includes(e.id) && boxParts.cutoutBar(b, e) !== 'plate').length; // a lid does not leave them out: they are refused
  $('cutoutNote').textContent = `The depth is measured from the top of the wall or divider.${leftOut(kept, 'cutout', 'wall or divider is not there now or cannot have one', 'walls or dividers are not there now or cannot have one')}`;
  $('floorHoleNote').textContent = `Each is in the middle of its section, to push what is in there up from below.${leftOut(set.floorHoles.filter(id => !sections.some(s => s.id === id)).length, 'hole', 'section is not there now', 'sections are not there now')}`; // one in a raised section is refused
  const loose = b.loose && boxParts.looseIn(b), free = loose && boxParts.looseIn({ ...b, lifts: null }), spare = loose?.places.length || 0, fewer = loose && (spare < free.places.length || loose.room !== free.room);
  const extra = !RULES.spareSlots(set) || !loose || b.loose.every === null ? '' : `${spare ? ` The extra slots give ${spare === 1 ? 'one more place' : `${spare} more places`} for one.` : loose.room ? ' At this spacing there is no other place for one.' : ` There is no other place for one${fewer ? '' : ' in this box'}.`}${fewer ? ' A section with a lifting floor has none, as a divider there would stand on it.' : ''}`;
  $('looseNote').textContent = `${loose ? 'Each stands on the floor and slides out of its slots from above. Print the fit test first, as the gap in the slots is set under Print and download.' : ''}${extra}${leftOut(set.looseDividers.filter(id => !inside.edges.some(e => e.id === id)).length, 'removable divider', 'place is not there now', 'places are not there now')}`.trim();
  const lifting = set.liftingFloors.filter(id => sections.some(s => s.id === id)).length;
  $('liftNote').textContent = `${lifting ? 'Each is a loose plate with two upright tabs. Lift both tabs to raise everything on it. Pick its section to see how much room it leaves. Print the fit test first, as the gap around it is set under Print and download.' : ''}${leftOut(set.liftingFloors.length - lifting, 'lifting floor', 'section is not there now', 'sections are not there now')}`.trim();
  $('leftOff').textContent = b.trays || b.lid ? `The preview leaves the ${[b.trays && under, b.lid && 'lid'].filter(Boolean).join(' and the ')} off while you work in here.` : '';
  trayNotes(b, z);
  for (const o of document.querySelectorAll('[data-plate]')) { o.hidden = !pictured().includes(o.dataset.plate); o.setAttribute('aria-pressed', o.dataset.plate === side); }
  const o = opening();
  const words = wording(side);
  $('plateNote').textContent = words ? `The text is ${number(words.width)} × ${number(words.height)} mm and goes in the middle. The frame leaves ${number(o.width)} × ${number(o.height)} mm in view.` : '';
  $('opening').textContent = o.width > 0 && o.height > 0 ? `The picture is ${number(o.width)} × ${number(o.height)} mm ${side === 'lid' ? `on the lid, clear of its edges${set.lidPull === 'none' ? '' : ' and its pull'}` : 'inside the frame'}.` : '';
  $('pullNote').textContent = PULLING[set.lidPull];
  const text = lettering();
  $('textNote').textContent = text ? `The text is ${number(text.width)} × ${number(text.height)} mm and sits in the middle of the lid.${!b.lidPattern ? '' : b.text.depth < 0 ? ' It is sunk into a smooth panel, as deep as the pattern is high.' : ' It stands out as far as the pattern, which stops short of it.'}` : '';
  const own = set.lidText.trim().replace(/\s+/g, ' ');
  $('lidPictureNote').textContent = `The lid itself is the lowest filament of the picture, and each of the others stands ${Number.isFinite(s) ? `${number(s)} mm ` : ''}higher.${set.lidPull === 'ridge' ? ' The ridge changes colour at the same heights.' : ''} A lid has a picture or text, not both.${own && ` Your text “${own}” is kept for when you take the picture off.`}`;
  $('snapped').textContent = Number.isFinite(s + (side === 'lid' ? b.lid : t)) ? `${side === 'lid' ? `The lid prints as ${number(b.lid)}` : `Prints as ${number(t)}`} mm plus ${number(s)} mm per colour, so every filament change lands exactly between two layers. Use the same height for your first layer.` : '';
}
// Whether every number of the box and its trays is one it may be.
const typedRight = () => SETTINGS.every(s => s.type !== 'number' || s.each === 'face' || s.when && !RULES[s.when](set) || (s.each ? set.trays : [set]).every(of => { const [least, most] = limitsOf(set, s); return of[s.name] >= least && of[s.name] <= most; }));
// What the trays take and leave. What a ledge takes is said before they are switched on, as
// the sections may have been made to measure.
const REACH = 80, HAND = 90; // how far down a finger still lifts a tray, and the room a hand needs to go in, in mm
function trayNotes(b, z) {
  const ledge = number(ledgeWidth(set)), both = number(2 * ledgeWidth(set)), known = typedRight() && [b.width, b.depth, b.height].every(v => v > 0), bySection = RULES.bySection(set), open = undivided(set);
  const many = set.trays.length > 1, [they, them, s] = many ? ['trays', 'them', ''] : ['tray', 'it', 's'], narrower = `makes ${bySection ? 'the box' : 'the space for the sections'} ${both} mm ${bySection ? 'wider' : 'narrower'}`;
  $('trayRest').options[0].text = open ? 'The floor' : 'The dividers';
  if (!b.trays) { $('trayNote').textContent = `Shallow trays with sections of their own, as wide and deep as the box, that lift out one after the other.${known && set.trayRest === 'ledge' ? ` The ledge they rest on ${narrower}.` : ''}`; return; }
  const all = boxParts.traysIn(b), t = all[level], { sections, columns, rows } = t.inside, fits = known && [...columns, ...rows].every(line => line.size > 0), stack = boxParts.stackOf(b), { on, below } = b.trays;
  const rest = boxParts.restOf(b), top = b.height - b.lid, spare = top - rest - stack, end = b.lid ? 'lid' : 'rim', takes = `The ${they} take${s} ${number(stack)} mm with ${many ? 'their floors' : 'its floor'}`;
  const fit = known && z.raisedHeight > -1e-6 && spare > 0; // or the reason that they do not says enough
  $('trayNote').textContent = !known ? 'How much height is left follows once every size makes sense.'
    : !fit ? `${takes}.` : on === 'floor' ? `${takes}, and ${number(spare)} mm of height is left above ${them}.`
    : `There is ${number(z.sectionHeight)} mm of height left under the ${they}${z.raised ? `, and ${number(z.raisedHeight)} mm in the raised front row` : ''}. ${takes}, and end${s} ${number(spare)} mm below the ${end}.`;
  const heavy = known && z.sectionHeight > 0 ? `, which takes at most ${grams(2 * b.trays.ledge * (b.depth - 2 * b.wall) * z.sectionHeight)} g` : '', held = known && (open || boxParts.trayHeld({ ...b, trays: { ...b.trays, on: 'dividers' } }));
  $('restNote').textContent = on === 'floor' ? `The box is not divided, so the ${they} stand${s} on its floor. A ledge would hold ${them} up, to keep larger things below.` : on === 'dividers' ? held ? `The fixed dividers end where the ${they} begin${s} and hold ${them} up.` : ''
    : `The ledge runs along the left and the right wall, ${known ? `${ledge} mm wide and ` : ''}solid down to the floor${heavy}.${known ? ` It ${narrower}.` : ''}${held && !open ? ` The dividers of this box reach far enough to hold the ${they} without one.` : ''}`;
  // Where the lowest finger holds are, and what would bring them within reach. Each is tried.
  // Trays that hang from the top come nearer if there are fewer or they are lower. Others only
  // do in a lower box or on a ledge, and maybe not even then.
  const depthOf = b => { const low = boxParts.traysIn(b).at(-1); return b.height - low.at[2] - low.high; }, down = depthOf(b), across = Math.min(b.width, b.depth) - 2 * b.wall, helps = changes => { const next = { ...set, ...changes }; return depthOf(boxFrom(next)) <= REACH && !problem(next); };
  const far = fit && down > REACH && across < HAND, hung = on === 'ledge' || on === 'dividers' && b.dividerHeight === null, lower = Math.ceil((set.height - spare + below) * 100 - 1e-4) / 100;
  const nearer = !far ? [] : hung ? ['fewer or lower trays'] : [helps({ height: lower }) && 'a lower box', helps({ trayRest: 'ledge' }) && 'a ledge'].filter(Boolean); if (far && !nearer.length) nearer.push('fewer or lower trays on a ledge');
  $('reachNote').textContent = far ? `The finger holds of the ${many ? 'lowest ' : ''}tray are ${number(down)} mm down, which is further than most fingers reach, and the box is too narrow for a hand. You can tip the box to get it out. ${nearer.join(', ').replace(/^./, c => c.toUpperCase())} or ${HAND} mm of room both ways inside would bring it within reach.` : '';
  // How big the sections are, what takes part of some, and why walls are not at their thinnest.
  const each = [...new Set(sections.map(s => `${number(s.x1 - s.x0)} × ${number(s.y1 - s.y0)} mm`))], part = sections.filter(s => t.fills.some(([x0, y0, x1, y1]) => x0 < s.x1 - 1e-6 && x1 > s.x0 + 1e-6 && y0 < s.y1 - 1e-6 && y1 > s.y0 + 1e-6)).length;
  const { wall, divider } = b.trays, deep = trayThick(Math.max(...set.trays.map(t => t.trayDepth))), thickest = [divider > TRAY.divider && 'dividers', wall > TRAY.wall && wall === deep && 'walls'].filter(Boolean), of = many ? 'all trays' : 'the tray';
  const thick = `${thickest.length ? ` The ${thickest.join(' and ')} of ${of} are ${number(deep)} mm thick, because ${many ? 'of the deepest one' : 'it is this deep'}.` : ''}${wall > TRAY.wall && wall > deep ? ` The walls of ${of} are ${number(wall)} mm thick, because of the gap setting.` : ''}`;
  $('traySizes').textContent = !fits ? '' : `${sections.length === 1 ? `One open space, ${each[0]}` : each.length > 1 ? `${sections.length} sections of different sizes` : `${sections.length} sections, each ${each[0]}`}. The finger holds take part of ${sections.length === 1 ? 'it' : part === 1 ? 'one' : part === sections.length ? part === 2 ? 'both' : 'all of them' : `${part} of them`}.${thick}`;
  listTrays(all);
  trayPlan.show(t.inside, { widths: tray().trayColumnWidths, depths: tray().trayRowDepths, merged: tray().trayMergedSections }, true, t.blocks);
}
// What each lifting floor leaves of its section, and how its tabs are held, by the id of
// the section. Nothing for one that does not fit, as the reason for that says enough.
function liftNotes() {
  return Object.fromEntries(boxParts.liftsIn(boxOf()).filter(l => l.fits && l.high >= boxParts.liftTab.grip).map(({ section, along, tabs, between, room }) => {
    const flat = between - 2 * boxParts.liftTab.foot, [wide, deep] = [section.x1 - section.x0, section.y1 - section.y0].map((v, i) => number((along === 'x') === !i ? flat : v)), names = along === 'x' ? ['left', 'right'] : ['front', 'back'];
    const HELD = { cutout: 'right against its wall, and a finger reaches it through the cutout', top: 'right against the divider, and a finger reaches it over the top of that', null: `${boxParts.liftTab.finger} mm clear of its wall, for a finger to go behind it` };
    const held = tabs[0].open === tabs[1].open ? `Each tab stands ${HELD[tabs[0].open]}.` : tabs.map((t, i) => `The ${names[i]} tab stands ${HELD[t.open]}.`).join(' ');
    return [section.id, `It leaves ${number(room)} mm of height, and ${wide} × ${deep} mm between its tabs for things to lie flat. ${held}`];
  }));
}
// What cannot be chosen for the box as it is, each with what it would need. Not
// `disabled`, so that the keyboard still reaches it and its reason is read out.
function offers() {
  const tell = (control, line, needs, text) => {
    control.setAttribute('aria-disabled', !!needs); line.hidden = !needs; line.textContent = needs && text;
    if (needs) control.setAttribute('aria-describedby', line.id); else if (control.getAttribute('aria-describedby') === line.id) control.removeAttribute('aria-describedby');
  };
  for (const b of $('gallery').children) { const needs = checks.styleNeeds(set, [wall], b.dataset.style); tell(b, b.lastChild, needs, `Needs ${needs}`); }
  const every = checks.styleNeeds(set, SIDES, set.walls[wall]), lid = set.lid ? '' : checks.lidNeeds(set); // one that is on can always be taken off
  tell($('everyWall'), $('everyNeeds'), every, `To have this style on every wall, the box needs ${every}.`);
  tell($('lid'), $('lidNeeds'), lid, `A sliding lid does not fit. The box needs ${lid}.`);
}
const offered = control => control.getAttribute('aria-disabled') !== 'true';
function summaries() {
  const b = boxOf(), n = boxParts.insideOf(b).sections.length, put = (id, text) => { $('sum-' + id).textContent = text; };
  put('box', `${number(b.width)} × ${number(b.depth)} × ${number(b.height)} mm`);
  put('inside', n > 1 ? `${n} sections` : 'One open space');
  const trays = boxParts.traysIn(b), each = [...new Set(set.trays.map((_, i) => trayText(trays, i)))]; put('tray', !b.trays ? 'None' : trays.length === 1 ? each[0] : `${trays.length} trays${each.length > 1 ? '' : `, ${sectionsIn(trays[0])} each`}`);
  put('lid', !set.lid ? 'None' : ['Sliding', b.lidPattern && STYLES[set.lidPattern].toLowerCase(), b.lidPicture && 'picture', b.text && `“${set.lidText.trim().replace(/\s+/g, ' ')}”`].filter(Boolean).join(', '));
  put('walls', [...new Set(SIDES.map(s => STYLES[set.walls[s]]))].join(', '));
  put('picture', !plated().length ? 'On the lid' : (plated().length === 4 ? ['all four walls', ...pictured().slice(4)] : pictured()).map((s, i) => i ? s : s[0].toUpperCase() + s.slice(1)).join(' and '));
  put('filaments', `${set.inks.filter(f => f.on).length} to choose from`);
  put('save', $('designName').value.trim() || 'Not named yet');
  if (!wrong && PARTS.length) put('print', `Ready, ${PARTS.length} part${PARTS.length === 1 ? '' : 's'}`);
}
// ---------- walls ----------
// Little pictures of each style, lit from the top left like the preview.
let drawn = '';
// The style in use, shown even while the gallery is folded away.
function now() { $('styleName').textContent = STYLES[set.walls[wall]]; $('styleNow').getContext('2d').drawImage($('gallery').querySelector(`[data-style=${set.walls[wall]}] canvas`), 0, 0); }
function drawGallery() {
  const hex = (inkOf(set.boxInk) || set.inks[0]).hex, W = 156, H = 104, perMm = 4, key = hex + set.patternSwap;
  if (!$('gallery').children.length) $('gallery').innerHTML = Object.entries(STYLES).map(([id, name]) => `<button data-style="${id}" aria-labelledby="style-${id}"><canvas width="${W}" height="${H}"></canvas><span id="style-${id}">${name}</span><span class="needs" id="needs-${id}"></span></button>`).join('');
  for (const b of $('gallery').children) b.setAttribute('aria-pressed', b.dataset.style === set.walls[wall]);
  for (const b of document.querySelectorAll('[data-wall]')) b.setAttribute('aria-pressed', b.dataset.wall === wall);
  const canvasOf = id => $('gallery').querySelector(`[data-style=${id}] canvas`).getContext('2d');
  const text = wording(wall), picture = faces[wall].picture || faces[side].picture, g = canvasOf('plate');
  g.fillStyle = hex; g.fillRect(0, 0, W, H);
  if (isText(faces[wall])) {
    g.fillStyle = (inkOf(faces[wall].plateGround) || set.inks[0]).hex; g.fillRect(12, 12, W - 24, H - 24);
    if (text) { const s = Math.min((W - 36) / text.W, (H - 36) / text.H), [w, h] = [text.W * s, text.H * s]; g.drawImage(letters.picture(text, (inkOf(faces[wall].plateInk) || set.inks[0]).hex), (W - w) / 2, (H - h) / 2, w, h); }
  } else if (picture) { const s = Math.max((W - 24) / picture.width, (H - 24) / picture.height); g.drawImage(picture, picture.width / 2 - (W - 24) / 2 / s, picture.height / 2 - (H - 24) / 2 / s, (W - 24) / s, (H - 24) / s, 12, 12, W - 24, H - 24); }
  if (key === drawn) { now(); return; }
  drawn = key;
  const rgb = [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16)), [w, h] = [W / perMm, H / perMm];
  for (const id in STYLES) {
    if (id === 'plate') continue;
    const at = id === 'plain' ? () => 0 : id === 'ribs' ? u => Math.min(1.2, Math.max(0, 2.4 - Math.abs(u - w / 2 - 6 * Math.round((u - w / 2) / 6)))) : patternHeight(id, { size: 10, line: 1.6, depth: 1.2, swap: set.patternSwap }, w, h, -4);
    const d = Float32Array.from({ length: (W + 1) * (H + 1) }, (_, i) => at((i % (W + 1)) / perMm, h - Math.floor(i / (W + 1)) / perMm)), px = new ImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * (W + 1) + x, dx = (d[i] - d[i + 1]) * perMm, dy = (d[i + W + 1] - d[i]) * perMm * -1, n = Math.hypot(dx, dy, 1);
      const light = 0.5 + 0.5 * Math.max(0, (dx * -0.5 + dy * 0.55 + 0.67) / n) / 0.67 + d[i] * 0.06;
      px.data.set([...rgb.map(c => c * light), 255], (y * W + x) * 4);
    }
    canvasOf(id).putImageData(px, 0, 0);
  }
  now();
}
const TURNS = { front: 0, right: -Math.PI / 2, back: Math.PI, left: Math.PI / 2 };
// How the box is turned to show what each section changes. Print and download
// changes nothing, but starts from the usual angle.
const VIEWS = {
  box: () => [-0.55, 0.45], inside: () => [-0.35, 1.0], tray: () => [-0.35, 1.0], lid: () => [-0.3, 0.85], walls: () => [TURNS[wall] - 0.45, 0.35],
  picture: () => side === 'lid' ? VIEWS.lid() : [TURNS[side] - 0.25, 0.15], print: () => [-0.55, 0.45],
};
const turnTo = section => viewer?.look(...(VIEWS[section] || VIEWS.box)());
const turnToFace = s => { preview.pickWall(s); if (!preview.lying) turnTo(s === 'lid' ? 'lid' : 'walls'); };
function edit(s) { side = s; drawPicture(); fillIn(); showFace(); } // the face whose picture, colours and print order can be changed
const pick = s => { if (s !== 'lid') wall = s; edit(s); };
function choose(s) { pick(s); turnToFace(s); }
// Once a face has come into use or gone out of it, what is edited is `first`, or else one that is in use.
function settle(first) {
  const now = pictured();
  side = [first, side, ...now].find(s => now.includes(s)) || (side === 'lid' ? wall : side);
  if (face().picture) drawPicture();
  fillIn(); showFace();
}
function restyle(style, sides) {
  for (const s of sides) { set.walls[s] = style; if (style === 'plate') lend(s); }
  settle(wall); library.keep(); run();
}
function inks() {
  $('inks').innerHTML = set.inks.map((f, i) => `<li class="ink"><input type="checkbox" id="on${i}" data-ink="${i}" data-key="on" aria-label="Available"${f.on ? ' checked' : ''}><input type="color" id="hex${i}" data-ink="${i}" data-key="hex" aria-label="Colour" value="${f.hex}"><input type="text" id="ink${i}" data-ink="${i}" data-key="name" aria-label="Name"><button class="plain" data-drop="${i}" aria-label="Remove this filament">×</button></li>`).join('');
  set.inks.forEach((f, i) => { $('ink' + i).value = f.name; });
  $('add').disabled = set.inks.length >= 16;
}
// The list of filaments without some it had. Colours matched with those are seen to by finish.
function relist(inks) {
  const known = set.inks; set.inks = inks; steady(known);
  library.forced(() => {
    for (const s of FACES) {
      const f = faces[s], order = f.order.filter(inkOf), gone = f.order.length && !inkOf(f.order[0]);
      if (pictured().includes(s) && order.length < f.order.length) note(gone ? designs.orderGone(s) : `The print order of the ${s} picture is without the filament that is no longer in your list.`);
      f.order = gone ? [] : order;
    }
    for (const [ink, what] of [['boxInk', 'box'], ['lidInk', 'lid']]) if (set[ink] && !inkOf(set[ink])) note(`The filament of the ${what} is no longer in your list, so its colour is ${what === 'box' ? `“${set.inks[0].name}”` : 'that of the box'}.`);
    fillIn();
  });
}
let shared = null; // the sizes of the columns and rows as they were before the box was measured by section, some of them automatic
document.querySelector('.side').addEventListener('input', e => {
  const t = e.target;
  if (BED.some(s => s.name === t.id)) return; // it changes no part
  if (t.id) changed = t.id;
  if (t.id === 'sizeBy') { // the same box, measured another way
    const { columnWidths, rowDepths } = set; if (RULES.asWhole(set)) shared = { columnWidths, rowDepths };
    Object.assign(set, remeasured(set, t.value, boxParts.insideOf, shared)); fillIn();
  } else if (FIELDS.includes(t.id)) {
    if (t.id in TRAY_START) set.trays = set.trays.map((of, i) => i === level ? { ...of } : of); // which may be shared with a design that is kept
    home(t.id)[t.id] = t.type === 'checkbox' ? t.checked : t.type === 'number' || t.type === 'range' ? t.valueAsNumber : t.value;
    if (t.id === 'colours') face().colours = Number(t.value);
    if (['columns', 'rows', 'dividers'].includes(t.id)) Object.assign(set, relined(set, t.id));
    if (t.id === 'lid' || t.id === 'lidDecor') { // which may give the lid a picture, or take it off
      const on = RULES.lidPicture(set);
      if (on) lend('lid');
      if (on || side === 'lid') settle(on ? 'lid' : wall);
    }
    notes(); offers(); drawBox();
    if (t.id === 'plateFrom') { if (!face().plateText) startInks(face()); steady(); showFace(); }
    if (t.id === 'patternSwap' || t.id === 'boxInk' || t.id.startsWith('plate')) drawGallery();
    if (t.id === 'recesses') { if (t.checked) lookUnder(); else if (!preview.lying) turnTo('box'); }
    if (t.id === 'boxInk' || t.id === 'lidInk') { library.keep(); listParts(); return; }
  } else if (t.dataset.match && current()) {
    const { overrides } = face(), hex = t.dataset.match, { chosen } = current().colours.find(c => c.hex === hex) || {};
    if (chosen !== hex) delete overrides[chosen]; // for the same colour, when it was another shade
    overrides[hex] = t.value; face().shifts = face().shifts.filter(shade => shade !== chosen && shade !== hex);
  } else if (t.dataset.ink) {
    set.inks[t.dataset.ink][t.dataset.key] = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.key === 'on') counts();
    steady();
  } else return;
  library.keep(); later();
});
document.addEventListener('click', e => {
  const m = e.target.closest('[data-move]'), d = e.target.closest('[data-drop]');
  const w = e.target.closest('[data-wall]'), style = e.target.closest('[data-style]'), p = e.target.closest('[data-plate]'), go = e.target.closest('[data-go]');
  if (w) { wall = w.dataset.wall; if (set.walls[wall] === 'plate') choose(wall); else { notes(); drawGallery(); offers(); turnToFace(wall); } explain(); }
  if (style && offered(style)) restyle(style.dataset.style, [wall]);
  if (p) { choose(p.dataset.plate); explain(); }
  if (go) { const s = go.dataset.face || wall; if (go.dataset.go === 'picture' && pictured().includes(s)) choose(s); openTab(go.dataset.go, true); }
  const result = m && current();
  if (result) {
    const [i, by] = m.dataset.move.split(',').map(Number), ids = result.levels.map(l => l.filament);
    if (isText(face())) { face().plateTextStyle = face().plateTextStyle === 'raised' ? 'inset' : 'raised'; fillIn(); } else { [ids[i], ids[i + by]] = [ids[i + by], ids[i]]; face().order = ids; }
    library.keep(); run();
  }
  if (d && set.inks.length > 1) { relist(set.inks.filter((_, i) => i !== Number(d.dataset.drop))); library.keep(); later(); }
});
$('add').onclick = () => { set.inks.push({ id: 'f' + Date.now(), name: 'New filament', hex: '#c8372d', on: true }); fillIn(); library.keep(); later(); };
$('rematch').onclick = () => { Object.assign(face(), { overrides: {}, shifts: [] }); library.keep(); run(); };
$('reorder').onclick = () => { face().order = []; library.keep(); run(); };
$('everyWall').onclick = () => { if (offered($('everyWall'))) restyle(set.walls[wall], SIDES); };
$('lid').onclick = e => { if (!offered(e.target)) e.preventDefault(); }; // which leaves the switch off
$('reset').onclick = () => { relist(copy(DEFAULTS.inks)); library.keep(); later(); };
$('lidText').onfocus = () => { preview.openSection('lid'); viewer?.look(0, 1.1); }; // see the lid from above
// The recesses are seen from below, so the preview turns there when they are being set,
// unless it shows the box from there already. Then it stays as it was turned by hand.
function lookUnder() {
  const there = !preview.lying && viewer?.tilt < -0.3;
  preview.openSection('box'); if (!there) viewer?.look(-0.55, -0.8);
}
for (const id of ['recessWidth', 'recessDepth', 'recessInset']) $(id).onfocus = lookUnder;
$('toParts').onclick = () => preview.open(true);

// ---------- trays ----------
const sectionsIn = t => t.inside.sections.length > 1 ? `${t.inside.sections.length} sections` : 'one open space', trayText = (all, i) => { const deep = set.trays[i].trayDepth, [least, most] = limitsOf(set, SETTINGS.find(s => s.name === 'trayDepth')); return all[i] ? `${deep >= least && deep <= most ? `${number(deep)} mm deep, ` : ''}${sectionsIn(all[i])}` : ''; };
// The list of trays, in the order they lie in the box. The buttons in it are only made
// again if there are more or fewer, so that the keyboard keeps its place.
function listTrays(all) {
  const list = $('trayList'), many = all.length > 1, may = (id, can) => $(id).setAttribute('aria-disabled', !can);
  if (list.children.length !== all.length) list.replaceChildren(...all.map((_, i) => Object.assign(document.createElement('button'), { innerHTML: `<b>Tray ${i + 1}</b><span></span>`, onclick: () => pickTray(i) })));
  all.forEach((_, i) => { const row = list.children[i]; row.lastChild.textContent = trayText(all, i); row.setAttribute('aria-pressed', i === level); });
  const which = many ? `Tray ${level + 1} of ${all.length}` : 'The tray'; if ($('whichTray').textContent !== which) $('whichTray').textContent = which;
  may('addTray', all.length < MOST_TRAYS); may('dropTray', many); may('raiseTray', level > 0); may('lowerTray', level < all.length - 1); for (const id of ['raiseTray', 'lowerTray']) $(id).hidden = !many;
  $('sameTrays').hidden = new Set(set.trays.map(t => JSON.stringify(t))).size < 2; if (!$('sameTrays').hidden) $('alikeNow').textContent = '';
}
function markTrays() {
  [...$('trayList').children].forEach((row, i) => { const bad = !!wrong?.tray && wrong.at === i; row.classList.toggle('bad', bad); row.setAttribute('aria-label', `${row.firstChild.textContent}, ${row.lastChild.textContent}${bad ? ', needs a change' : ''}`); });
}
function pickTray(i) { level = i; trayPlan.forget(); fillIn(); explain(); preview.openSection(tab); } // which leaves off those above it
function changeTrays(trays, i) { set.trays = trays; changed = 'trayList'; pickTray(i); library.keep(); run(); }
for (const [id, change] of Object.entries({
  addTray: all => [all.toSpliced(level + 1, 0, copy(all[level])), level + 1],
  dropTray: all => [all.toSpliced(level, 1), Math.min(level, all.length - 2)],
  raiseTray: all => [all.with(level - 1, all[level]).with(level, all[level - 1]), level - 1],
  lowerTray: all => [all.with(level + 1, all[level]).with(level, all[level + 1]), level + 1],
  sameTrays: all => [all.map(() => copy(all[level])), level],
})) $(id).onclick = () => {
  if (!offered($(id))) return;
  changeTrays(...change(set.trays));
  if (id === 'sameTrays') { $('trayList').children[level].focus(); $('alikeNow').textContent = 'All trays are alike now.'; } else $('alikeNow').textContent = ''; // that button is gone then
};

// ---------- sections ----------
const narrow = matchMedia('(max-width: 900px)'), turned = () => document.querySelector('.tabs').setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical');
narrow.onchange = turned; turned();
const TABS = [...document.querySelectorAll('[data-tab]')];
function openTab(name, focus) {
  tab = name;
  const here = { lid: 'lid', walls: wall }[name]; // a picture that is dropped there goes to what the section is about
  if (here && here !== side && pictured().includes(here)) edit(here);
  for (const t of TABS) {
    const on = t.dataset.tab === name;
    t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $('panel-' + t.dataset.tab).hidden = !on;
    if (on && focus) t.focus({ preventScroll: true });
  }
  document.querySelector('.side').scrollTop = 0; if (narrow.matches) { scrollTo(0, 0); $('tab-' + name).scrollIntoView({ inline: 'center', block: 'nearest' }); }
  preview.open(false); preview.openSection(name);
  if (name in VIEWS && !preview.lying) turnTo(name); // to what is being changed
  if (name === 'load') library.refresh();
  summaries(); explain();
  drawBox();
}
for (const t of TABS) t.onclick = () => openTab(t.dataset.tab);
document.querySelector('.tabs').addEventListener('keydown', e => {
  const seen = TABS.filter(t => t.offsetParent), i = seen.findIndex(t => t.dataset.tab === tab), to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: seen.length - 1 }[e.key];
  if (to !== undefined) { e.preventDefault(); openTab(seen[(to + seen.length) % seen.length].dataset.tab, true); }
});

// ---------- the start screen ----------
$('presets').innerHTML = PRESETS.map((p, i) => `<li><button data-preset="${i}"><img alt="" src="../images/presets/${p.id}.png" width="640" height="400"><b>${p.name}</b><span>${p.note}</span></button></li>`).join('');
function starting(on) {
  $('start').hidden = !on; $('editor').hidden = on; scrollTo(0, 0);
  if (!on) return;
  const b = boxOf();
  $('lastNote').textContent = `${number(b.width)} × ${number(b.depth)} × ${number(b.height)} mm`;
  $('ask').focus({ preventScroll: true });
}
const begin = async (name, changes, notes) => { await ready; library.openPreset({ name, set: { ...DEFAULTS, ...changes }, notes }); };
$('presets').onclick = e => { const b = e.target.closest('[data-preset]'); if (b) { const p = PRESETS[b.dataset.preset]; begin(p.name, p.set); } };
makeItemForm({
  at: { form: $('items'), list: $('itemList'), count: $('itemCount'), assumes: $('itemAssumes'), result: $('itemResult') },
  describe: changes => {
    const b = boxFrom({ ...DEFAULTS, ...changes }), n = boxParts.insideOf(b).sections.length;
    return `This makes ${n === 1 ? 'one section' : `${n} sections`}, in a box of ${number(b.width)} × ${number(b.depth)} × ${number(b.height)} mm on the outside.`;
  },
  begin: (item, count) => begin(item.name, itemSettings(item, count), [itemNote(item)].filter(Boolean)),
});
$('again').onclick = () => { $('resume').hidden = $('carryOn').hidden = false; starting(true); };
// What was said while the editor was hidden has not been read out. The line is
// emptied and filled again a moment later, as only a change is read out. If it is no
// longer empty by then, that is newer.
function sayAgain() {
  for (const line of [$('status'), $('told')]) {
    const said = [...line.childNodes];
    line.replaceChildren(); setTimeout(() => { if (!line.hasChildNodes()) line.append(...said); }, 100);
  }
  preview.sayAgain();
}
const resume = async name => { await ready; starting(false); openTab(name, true); if (made) sayAgain(); else run(); };
$('carryOn').onclick = () => resume('box');
$('startLoad').onclick = () => resume('load');

// ---------- designs ----------
// Things to know about the design just opened, above the settings of every section.
let told = [];
function tell(lines) {
  told = lines; $('toldOk').hidden = !lines.length;
  $('told').replaceChildren(...lines.map(text => Object.assign(document.createElement('p'), { textContent: text })));
}
const note = (text, on = true) => { if (told.includes(text) !== on) tell(on ? [...told, text] : told.filter(line => line !== text)); };
$('toldOk').onclick = () => { tell([]); $('tab-' + tab).focus(); };
const library = makeLibrary({
  at: { list: $('designs'), none: $('noDesigns'), loadNote: $('loadNote'), savedNote: $('savedNote'), where: document.querySelectorAll('.unkept'), name: $('designName'), save: $('saveDesign'), toFile: $('exportDesign'), fromFile: $('openDesign'), question: $('question') },
  designs, shelf: makeShelf('box-maker-designs', designs.picturesOf), pictures, LAST: 'pen-holder-maker', BEFORE: 'box-maker-before',
  now: () => {
    const design = designs.describe($('designName').value, set, faces), away = pictured().filter(s => designs.isAway(faces[s]));
    const canvases = Object.fromEntries(pictured().filter(s => !away.includes(s)).map(s => [faces[s].id, faces[s].picture]));
    return { design, canvases, own: Object.keys(canvases).some(key => !designs.isSample(key)), away };
  },
  inks: () => set.inks, place, tell, note, newKey, download: save,
  placed: () => { const away = $('editor').hidden; starting(false); openTab('box', true); run(); if (away) sayAgain(); }, // or a note about it would not be read out
  listed: n => { $('sum-load').textContent = n === null ? 'Not available now' : n ? `${n} saved` : 'None saved yet'; },
});
// Puts a design on the page, in place of the one there. Filaments stay. A face whose
// picture is not among the canvases shows the sample. If it is the sample's, everything
// about it is as it was. If it could not be read, the sample only stands in for it.
function place(design, canvases) {
  set = { ...copy(design.set), inks: set.inks }; $('designName').value = design.name;
  for (const s of FACES) {
    const { picture: id = null, matches = {}, ...kept } = design.faces[s] || {}, f = Object.assign(faces[s], blank()), canvas = canvases[id] || (id && designs.isSample(id) ? balloon().picture : null);
    if (canvas) Object.assign(f, kept, { id, picture: canvas, overrides: matches });
    else if (design.faces[s]) { Object.assign(f, id ? designs.textOf(kept) : kept, balloon()); if (id) designs.standIn(f, design.faces[s]); }
  }
  wall = plated()[0] || 'front'; side = pictured()[0] || wall; level = 0;
  lend(side); // which is shown even if it has no faceplate
  made = null; PARTS = []; preview.use(PARTS); preview.choose('together');
  plan.forget(); trayPlan.forget(); shared = null; edit(side);
}
$('designName').oninput = () => { library.keep(); summaries(); };
addEventListener('focus', () => library.refresh()); // another window may have changed them

set.inks = library.filaments();
for (const s of plated()) lend(s);
edit(side); openTab('box'); starting(true); library.refresh();
const ready = library.restore().then(({ last, error }) => {
  $('resume').hidden = !last && !error; $('carryOn').hidden = !last;
  if (error) $('lastNote').textContent = error; else if (last && $('editor').hidden) { starting(true); run(); } // so that it is ready by the time it is carried on with
});
}
