// The page: reads the controls, sends the framed images to the engine in a
// worker, and saves the result. Whether a box can be made is decided in checks.js.
// What the parts are is in parts.js, showing and listing them in preview.js, the
// size of the printer's bed in bed.js, and keeping designs in library.js. Nothing
// leaves this computer.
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
// Only fonts this computer has are offered, since none are fetched.
const FONTS = ['American Typewriter', 'Arial', 'Arial Black', 'Arial Rounded MT Bold', 'Avenir Next', 'Baskerville', 'Bradley Hand', 'Brush Script MT', 'Chalkboard SE', 'Comic Sans MS', 'Cooper Black', 'Copperplate', 'Courier New', 'Didot', 'Futura', 'Georgia', 'Gill Sans', 'Helvetica Neue', 'Impact', 'Marker Felt', 'Optima', 'Palatino', 'Papyrus', 'Rockwell', 'Segoe Print', 'Segoe UI', 'Snell Roundhand', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'].filter(name => {
  const g = document.createElement('canvas').getContext('2d'), width = font => { g.font = '72px ' + font; return g.measureText('Wimgl 0129').width; };
  return ['monospace', 'serif'].some(other => width(`"${name}", ${other}`) !== width(other));
});
const designs = makeDesigns({ sides: SIDES, styles: Object.keys(STYLES), fonts: FONTS }), pictures = makePictures(designs);
// Each wall with a faceplate has its own picture, crop and colours.
const PER_FACE = designs.faceStart, { fit, behind, ...PER_IMAGE } = PER_FACE;
const blank = () => ({ ...PER_FACE, picture: null, name: '', label: '', id: null, coming: null, away: null, overrides: {}, shifts: [], order: [], key: '', out: null, result: null });
const faces = Object.fromEntries(SIDES.map(s => [s, blank()]));
let tab = 'box', wall = 'front', side = 'front', made = null, pending = null, PARTS = [];
const plated = (walls = set.walls) => SIDES.filter(s => walls[s] === 'plate');
const face = () => faces[side];

// ---------- the controls ----------
// Each one is a label holding its control, whose id is the setting's name. The size
// of the printer's bed has controls like any other, but bed.js looks after them.
for (const s of [...SETTINGS, ...BED]) {
  const row = document.createElement('label'), tag = { choice: 'select', text: 'textarea' }[s.type] || 'input', control = document.createElement(tag), place = document.querySelector(`[data-slot=${s.slot}]`);
  row.append(s.label, control); control.id = s.name;
  if (tag === 'input') control.type = { switch: 'checkbox', colour: 'color' }[s.type] || s.type;
  if (tag === 'textarea') { control.rows = 2; control.placeholder = s.hint; }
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
  hidden: () => tab === 'inside' ? ['lid'] : [],
  picked: p => { if (p.wall && set.walls[p.wall] === 'plate') { wall = p.wall; edit(wall); explain(); } }, // so that what is on show is what is edited
});
if (!viewer) say('This browser cannot show the 3D preview, but the STL still works.', true);

// ---------- engine ----------
const worker = new Worker(URL.createObjectURL(new Blob([`${makeEngine}
${makePatterns}
${makeBoxParts}
  const engine = makeEngine(), boxParts = makeBoxParts(engine.solid, makePatterns());
  onmessage = ({ data }) => {
    try {
      const plates = data.jobs.map(job => ({ on: job.on, out: engine.convert(job) })), parts = data.box && boxParts.make(data.box);
      postMessage({ plates, parts }, [...plates.flatMap(({ out }) => [out.positions, out.map]), ...Object.values(parts || {}).map(p => p.positions)].map(a => a.buffer));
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
const opening = (s = side) => { const z = measures(boxOf(), s); return { width: z.pictureWidth, height: z.pictureHeight }; };

function frame(s) { // a wall's image as it sits in the frame, 10 pixels per mm
  const f = faces[s], { picture } = f, o = opening(s), perMm = Math.min(10, 1800 / Math.max(o.width, o.height));
  const W = Math.round(o.width * perMm), H = Math.round(o.height * perMm);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = f.behind; g.fillRect(0, 0, W, H);
  const [w, h] = [picture.width, picture.height];
  const scale = Math[f.fit === 'fill' ? 'max' : 'min'](W / w, H / h) * (f.fit === 'fill' ? f.zoom : 1);
  g.imageSmoothingEnabled = !(scale >= 4 && w <= 256); // keep pixel art crisp
  g.imageSmoothingQuality = 'high';
  g.drawImage(picture, (W - w * scale) * f.panX, (H - h * scale) * f.panY, w * scale, h * scale);
  return { img: g.getImageData(0, 0, W, H).data, W, H };
}
// ---------- text on the lid ----------
let written = {};
// The text as a map of ones and zeros, bottom row first and trimmed to the ink,
// so that it can be centred by its edges. Nothing if there is nothing to print.
function lettering() {
  const { text } = boxOf(), key = JSON.stringify(text);
  if (written.key === key) return written.letters;
  written = { key, letters: null };
  if (!text || !(text.size > 0 && text.size < Infinity)) return null;
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), lines = text.words.split('\n');
  const pick = px => { g.font = `${text.bold ? 700 : 400} ${px}px ${text.font === 'sans-serif' ? '' : `"${text.font}", `}sans-serif`; };
  pick(100);
  const em = text.size / (g.measureText('H').actualBoundingBoxAscent / 100); // the size is the height of a capital
  const wide = em * (Math.max(...lines.map(l => g.measureText(l).width)) / 100 + 2), high = em * (lines.length * 1.25 + 2); // room for swashes
  const perMm = Math.min(10, 3000 / Math.max(wide, high)), W = c.width = Math.ceil(wide * perMm), H = c.height = Math.ceil(high * perMm);
  pick(em * perMm); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  lines.forEach((l, i) => g.fillText(l, W / 2, em * perMm * (i * 1.25 + 2)));
  const { data } = g.getImageData(0, 0, W, H);
  let [x0, y0, x1, y1] = [W, H, -1, -1];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 127) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = y; }
  if (x1 < 0) return null;
  const edge = 2, w = x1 - x0 + 1 + 2 * edge, h = y1 - y0 + 1 + 2 * edge, map = new Uint8Array(w * h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (data[(y * W + x) * 4 + 3] > 127) map[(h - 1 - edge - (y - y0)) * w + x - x0 + edge] = 1;
  return written.letters = { map, W: w, H: h, mm: 1 / perMm, width: (x1 - x0 + 1) / perMm, height: (y1 - y0 + 1) / perMm };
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
  const why = Math.abs(shape - 1) < 0.01 ? 'The image is the same shape as the opening.' : `The image is ${shape > 1 ? 'wider' : 'taller'} than the opening.`;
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
const problem = () => checks.faults(set, lettering())[0] || null;
let wrong = null, changed = '';
// Puts the reason beside the control concerned, in the open section if it is
// there, marks that section in the list, and fades the preview, which is old.
function explain() {
  document.querySelectorAll('.tabs .warn').forEach(e => e.classList.remove('warn'));
  document.querySelectorAll('[aria-describedby=why]').forEach(e => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
  document.body.classList.toggle('stale', !!wrong);
  if (!wrong) { $('why')?.remove(); return; }
  const panelOf = id => $(id).closest('.panel'), away = id => $(id).closest('[hidden]:not(.panel)'); // away: not for the wall being worked on
  const id = [changed, ...wrong.ids].find(id => wrong.ids.includes(id) && !away(id)) || wrong.ids[0], name = panelOf(id).id.slice(6), t = $('tab-' + name);
  const place = $(id).closest('.size') || $(id).closest('label') || $(id).closest('details') || $(id), folded = $(id).closest('details');
  if (folded) folded.open = true;
  if ($('why')?.textContent !== wrong.text || place.nextElementSibling !== $('why')) { // once, so it is read out once
    $('why')?.remove();
    const p = Object.assign(document.createElement('p'), { className: 'wrong', id: 'why', textContent: wrong.text });
    p.setAttribute('role', 'alert'); place.after(p);
  }
  $(id).setAttribute('aria-invalid', 'true'); $(id).setAttribute('aria-describedby', 'why');
  t.classList.add('warn'); $('sum-' + name).textContent = 'Needs a change';
  $('sum-print').textContent = 'Waiting for a change';
  say(name === tab ? 'This can’t be made yet. The reason is beside the setting.' : wrong.text + ' ', true);
  if (name !== tab) $('status').append(Object.assign(document.createElement('button'), { textContent: `Go to ${t.querySelector('b').textContent}`, onclick: () => openTab(name, true) }));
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
  for (const s of plated()) {
    const f = faces[s], z = measures(box, s);
    const options = {
      colours: f.colours, filaments: set.inks.filter(k => k.on).map(({ id, hex }) => ({ id, hex })), overrides: f.overrides, order: f.order, keepDrawn: true, placeNew: true,
      smoothing: set.smoothing, minimum: set.minimum, speck: set.speck, width: z.pictureWidth, height: z.pictureHeight,
      thickness: box.plate, step: box.step, side: z.reach, below: z.reach + box.gap,
    };
    const imageKey = [f.id, f.fit, f.zoom, f.panX, f.panY, f.behind, z.pictureWidth, z.pictureHeight].join(), key = imageKey + JSON.stringify(options);
    if (key !== f.key) jobs.push({ on: s, key, imageKey, options, ...frame(s) });
  }
  pending = { box, boxKey, keys: Object.fromEntries(jobs.map(j => [j.on, j.key])) };
  worker.postMessage({ jobs, box: made?.key === boxKey ? null : { ...box, letters: lettering() } }, jobs.map(j => j.img.buffer));
}
const later = () => { clearTimeout(timer); timer = setTimeout(run, 180); };

// What the filaments chosen by hand and the number of colours cannot be kept for. They
// last until they no longer fit, whatever else is changed, and it is said when they go.
function loosen(change, text) {
  library.forced(change); library.keep(); note(text);
}
function finish({ plates, parts }) {
  for (const { on: s, out } of plates) Object.assign(faces[s], { out, key: pending.keys[s] });
  for (const s of timer ? [] : plated()) { // not while there is a newer change, which may put it right
    const f = faces[s], gone = f.out.unmatched.filter(hex => hex in f.overrides);
    for (const { hex, chosen, shifted } of f.out.colours) if (shifted && !f.shifts.includes(chosen)) { f.shifts.push(chosen); // said once, until another choice is made for it
       note(`The ${s} picture no longer has a colour you chose a filament for, so the colour closest to it has that filament. Check it under Colours and print order.`); }
    if (gone.length) loosen(() => { for (const hex of gone) delete f.overrides[hex]; }, `A filament you chose for the ${s} picture is no longer ticked, or its colour is no longer in the picture, so the colour is matched automatically.`);
  }
  if (parts) made = { parts, box: pending.box, key: pending.boxKey };
  for (const s of plated(made.box.walls)) {
    const f = faces[s];
    f.result = { ...f.out, layer: set.layer, levels: f.out.levels.map(l => ({ ...l, ...inkOf(l.filament), from: l.from })) };
  }
  listParts(); report(); showFace();
  preview.ready(true); $('png').disabled = !viewer;
}
function showFace() { // the colours and print order of the chosen faceplate
  const { out, result, overrides, order } = face();
  if (set.walls[side] !== 'plate' || !result) return;
  const choices = id => set.inks.filter(k => k.on).map(k => `<option value="${k.id}"${k.id === id ? ' selected' : ''}></option>`).join('');
  $('matches').innerHTML = out.colours.map((c, i) => `<li class="pick"><span class="sw" style="background:${c.hex}"></span><span class="small">${Math.max(1, Math.round(c.share * 100))}%</span>
    <select id="match${i}" data-match="${c.hex}" aria-label="Filament for this colour">${choices(c.filament)}</select></li>`).join('');
  $('levels').innerHTML = result.levels.map((l, i) => `<li class="level"><span class="sw" style="background:${l.hex}"></span><span><b></b><br><span class="small">${i ? `Change at ${number(l.from)} mm, after layer ${Math.round(l.from / set.layer)}` : 'Start with this'}</span></span>
    <button class="plain" id="up${i}" data-move="${i},-1" aria-label="Print earlier"${i ? '' : ' disabled'}>↑</button><button class="plain" id="down${i}" data-move="${i},1" aria-label="Print later"${i < result.levels.length - 1 ? '' : ' disabled'}>↓</button></li>`).join('');
  document.querySelectorAll('#matches option').forEach(o => { o.textContent = inkOf(o.value).name; });
  document.querySelectorAll('#levels b').forEach((b, i) => { b.textContent = result.levels[i].name; });
  $('rematch').hidden = !Object.keys(overrides).length; $('reorder').hidden = !order.length;
}
// The list of parts, from what was last made and the colours chosen since.
function listParts() {
  if (!made) return;
  const { parts: meshes, box } = made, hex = (inkOf(set.boxInk) || set.inks[0]).hex;
  const plates = Object.fromEntries(plated(box.walls).map(s => [s, { name: faces[s].name, mesh: faces[s].result }]));
  PARTS = describeParts({ box, meshes, plates, colours: { box: hex, lid: (inkOf(set.lidInk) || { hex }).hex }, layer: set.layer, sizes: measures });
  preview.use(PARTS);
}
function report() { // what the status line and the list of sections say about them
  const { parts, box } = made, sides = plated(box.walls), gaps = PARTS.some(p => p.mesh.open);
  summaries();
  say(gaps ? 'One of the parts has gaps in it. Try more smoothing.' : SIDES.some(s => faces[s].coming) ? ARRIVING : 'Ready to print', gaps);
  $('facts').textContent = `At most ${grams(parts.box.volume + (parts.lid?.volume || 0))} g of PLA for the box${parts.lid ? ' and lid' : ''}${sides.length ? `, ${grams(sides.reduce((v, s) => v + faces[s].out.volume, 0))} g for the faceplate${sides.length > 1 ? 's' : ''}` : ''}.`;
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
  const { result } = face();
  if (!result) return;
  const text = result.levels.map((l, i) => i ? `Change to ${l.name} at ${number(l.from)} mm (after layer ${Math.round(l.from / set.layer)})` : `Start with ${l.name}, ${number(set.layer)} mm layers`).join('\n');
  try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Copying was blocked'; }
  setTimeout(() => { $('copy').textContent = 'Copy filament changes'; }, 1800);
};

// ---------- pictures ----------
// A big one takes a moment, in which another wall may be chosen. So it goes to the wall
// that was shown when it was chosen, unless something newer has come there meanwhile.
const ARRIVING = 'Opening the picture…';
async function open(file) {
  if (!file || $('editor').hidden) return;
  if (!plated().length) { say('Give a wall a faceplate first, under Outer walls.', true); return; }
  const s = side, f = faces[s], label = file.name || 'Pasted image', coming = f.coming = { label };
  named(); say(ARRIVING);
  const canvas = await pictures.fromFile(file).catch(() => null);
  if (f.coming !== coming) return; // another picture was chosen for this wall, or another design opened
  f.coming = null;
  if (canvas) use(s, canvas, label.replace(/\.[^.]+$/, ''), label); else { named(); say('That file is not an image this browser can open. Try a PNG or JPEG.', true); }
}
const named = () => { $('name').textContent = face().coming ? `Opening ${face().coming.label}…` : face().label; };
const newKey = was => (was && designs.isSample(was) ? 'sample-' : '') + Math.random().toString(36).slice(2);
function use(s, canvas, name, label) {
  const twin = SIDES.map(s => faces[s]).find(f => f.picture && pictures.same(f.picture, canvas)); // on another wall already
  Object.assign(faces[s], PER_IMAGE, { picture: twin?.picture || canvas, name, label, id: twin?.id || newKey(), overrides: {}, shifts: [], order: [] });
  if (s === side) { drawPicture(); fillIn(); } else drawGallery();
  library.keep(); run();
}
let drawnSample = null;
const balloon = () => drawnSample ||= { picture: sample(), name: 'sample', label: 'Showing a sample picture', id: newKey('sample') };
function lend(s) { // a new faceplate starts with a picture already in use
  const f = faces[s], from = faces[side].picture ? faces[side] : SIDES.map(k => faces[k]).find(k => k.picture);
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
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); open(e.dataTransfer.files[0]); });
addEventListener('paste', e => { const f = [...e.clipboardData.files].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); open(f); } });

// ---------- controls ----------
const FIELDS = SETTINGS.map(s => s.name);
const PULLING = { // how to open the lid with each pull
  ridge: 'Pull the ridge on top to open it.',
  scoop: 'Put a thumb in the hollow and pull its front edge to open it.',
  notch: 'Hook a fingertip in the notch and pull to open it.',
  none: 'It has nothing to pull on, so push it open with a flat hand.',
};
const home = id => id in PER_FACE ? face() : set;
// As many colours as there are filaments ticked can be chosen for a picture.
function counts() {
  const most = set.inks.filter(f => f.on).length;
  for (const s of SIDES) {
    const fewer = designs.fewColours(s, faces[s].colours, most), change = () => { faces[s].colours = most; };
    if (fewer && set.walls[s] === 'plate') loosen(change, fewer); else if (fewer) change();
  }
  $('colours').innerHTML = '<option value="0">Fewest that work</option>' + Array.from({ length: Math.min(8, most) }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
  $('colours').value = face().colours;
}
function fillIn() {
  counts();
  $('boxInk').innerHTML = set.inks.map(f => `<option value="${f.id}"></option>`).join('');
  [...$('boxInk').options].forEach((o, i) => { o.textContent = set.inks[i].name; });
  $('lidInk').innerHTML = '<option value="">As the box</option>' + $('boxInk').innerHTML;
  [...$('lidInk').options].slice(1).forEach((o, i) => { o.textContent = set.inks[i].name; });
  $('lidFont').innerHTML = ['sans-serif', ...FONTS].map((f, i) => `<option value="${f}">${i ? f : 'Standard'}</option>`).join('');
  if (set.lidFont !== 'sans-serif' && !FONTS.includes(set.lidFont)) set.lidFont = 'sans-serif';
  if (!inkOf(set.boxInk)) set.boxInk = set.inks[0].id;
  if (!inkOf(set.lidInk)) set.lidInk = '';
  for (const id of FIELDS) $(id).type === 'checkbox' ? $(id).checked = home(id)[id] : $(id).value = home(id)[id];
  named();
  notes(); inks(); drawBox(); drawGallery(); offers();
}
function notes() {
  const t = onLayer(set.thickness, 2), s = onLayer(set.step);
  const b = boxOf(), z = measures(b), whole = b.columns * b.rows, fits = z.sectionWidth > 0 && z.sectionDepth > 0;
  for (const e of document.querySelectorAll('[data-when]')) e.hidden = !RULES[e.dataset.when](set, wall);
  const out = s => ({ plate: z.slot + b.lip, ribs: b.ribDepth, plain: 0 })[set.walls[s]] ?? b.pattern.depth;
  const more = around(), by = k => `${number(k('width'))} × ${number(k('depth'))} × ${number(k('height'))} mm`;
  for (const s of SETTINGS.filter(s => s.name in more)) [$(s.name).min, $(s.name).max] = limitsOf(set, s);
  $('boxNote').textContent = fits ? `${set.sizeBy === 'inside' ? `The outside of its walls is ${by(k => b[k])}` : `Inside, it is ${by(k => b[k] - more[k])}`}. With its walls’ frames and patterns the box is ${number(b.width + out('left') + out('right'))} × ${number(b.depth + out('front') + out('back'))} × ${number(b.height)} mm overall.` : '';
  const high = `${number(z.sectionHeight)} mm high${b.raise ? ` (${number(z.raisedHeight)} mm in the raised front row)` : ''}`;
  $('insideNote').textContent = !fits ? '' : `${whole > 1 ? `${whole} sections, each` : 'One open space,'} ${number(z.sectionWidth)} × ${number(z.sectionDepth)} mm and ${high}.`;
  for (const o of document.querySelectorAll('[data-plate]')) { o.hidden = set.walls[o.dataset.plate] !== 'plate'; o.setAttribute('aria-pressed', o.dataset.plate === side); }
  const o = opening();
  $('opening').textContent = o.width > 0 && o.height > 0 ? `The picture is ${number(o.width)} × ${number(o.height)} mm inside the frame.` : '';
  $('pullNote').textContent = PULLING[set.lidPull];
  const text = lettering();
  $('textNote').textContent = text ? `The text is ${number(text.width)} × ${number(text.height)} mm and sits in the middle of the lid.` : '';
  $('snapped').textContent = Number.isFinite(t + s) ? `Prints as ${number(t)} mm plus ${number(s)} mm per colour, so every filament change lands exactly between two layers. Use the same height for your first layer.` : '';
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
  const b = boxOf(), n = b.columns * b.rows, put = (id, text) => { $('sum-' + id).textContent = text; };
  put('box', `${number(b.width)} × ${number(b.depth)} × ${number(b.height)} mm`);
  put('inside', n > 1 ? `${n} sections` : 'One open space');
  put('lid', !set.lid ? 'None' : set.lidText.trim() ? `Sliding, “${set.lidText.trim().replace(/\s+/g, ' ')}”` : 'Sliding');
  put('walls', [...new Set(SIDES.map(s => STYLES[set.walls[s]]))].join(', '));
  put('picture', plated().length === 4 ? 'All four walls' : plated().map((s, i) => i ? s : s[0].toUpperCase() + s.slice(1)).join(' and '));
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
  const picture = faces[wall].picture || faces[side].picture, g = canvasOf('plate');
  g.fillStyle = hex; g.fillRect(0, 0, W, H);
  if (picture) { const s = Math.max((W - 24) / picture.width, (H - 24) / picture.height); g.drawImage(picture, picture.width / 2 - (W - 24) / 2 / s, picture.height / 2 - (H - 24) / 2 / s, (W - 24) / s, (H - 24) / s, 12, 12, W - 24, H - 24); }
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
  box: () => [-0.55, 0.45], inside: () => [-0.35, 1.0], lid: () => [-0.3, 0.85], walls: () => [TURNS[wall] - 0.45, 0.35],
  picture: () => [TURNS[side] - 0.25, 0.15], print: () => [-0.55, 0.45],
};
const turnTo = section => viewer?.look(...(VIEWS[section] || VIEWS.box)());
const faceWall = () => { preview.pickWall(wall); if (!preview.lying) turnTo('walls'); };
function edit(s) { side = s; drawPicture(); fillIn(); showFace(); } // the faceplate whose picture, colours and print order can be changed
function choose(s) { wall = s; edit(s); faceWall(); }
function restyle(style, sides) {
  for (const s of sides) { set.walls[s] = style; if (style === 'plate') lend(s); }
  const now = plated();
  side = now.includes(wall) ? wall : now.includes(side) ? side : now[0] || side;
  if (face().picture) drawPicture();
  fillIn(); library.keep(); run();
}
function inks() {
  $('inks').innerHTML = set.inks.map((f, i) => `<li class="ink"><input type="checkbox" id="on${i}" data-ink="${i}" data-key="on" aria-label="Available"${f.on ? ' checked' : ''}><input type="color" id="hex${i}" data-ink="${i}" data-key="hex" aria-label="Colour" value="${f.hex}"><input type="text" id="ink${i}" data-ink="${i}" data-key="name" aria-label="Name"><button class="plain" data-drop="${i}" aria-label="Remove this filament">×</button></li>`).join('');
  set.inks.forEach((f, i) => { $('ink' + i).value = f.name; });
  $('add').disabled = set.inks.length >= 16;
}
// The list of filaments without some it had. Colours matched with those are seen to by finish.
const relist = inks => library.forced(() => {
  set.inks = inks;
  for (const s of SIDES) {
    const f = faces[s], order = f.order.filter(inkOf), gone = f.order.length && !inkOf(f.order[0]);
    if (set.walls[s] === 'plate' && order.length < f.order.length) note(gone ? designs.orderGone(s) : `The print order of the ${s} picture is without the filament that is no longer in your list.`);
    f.order = gone ? [] : order;
  }
  for (const [ink, what] of [['boxInk', 'box'], ['lidInk', 'lid']]) if (set[ink] && !inkOf(set[ink])) note(`The filament of the ${what} is no longer in your list, so its colour is ${what === 'box' ? `“${set.inks[0].name}”` : 'that of the box'}.`);
  fillIn();
});
document.querySelector('.side').addEventListener('input', e => {
  const t = e.target;
  if (BED.some(s => s.name === t.id)) return; // it changes no part
  if (t.id) changed = t.id;
  if (t.id === 'sizeBy') { // the same box, measured the other way
    const more = around(), way = t.value === 'inside' ? -1 : 1;
    if (t.value !== set.sizeBy) for (const k in more) set[k] = Math.round((set[k] + way * more[k]) * 1000) / 1000 || set[k];
    set.sizeBy = t.value; fillIn();
  } else if (FIELDS.includes(t.id)) {
    home(t.id)[t.id] = t.type === 'checkbox' ? t.checked : t.type === 'number' || t.type === 'range' ? t.valueAsNumber : t.value;
    if (t.id === 'colours') face().colours = Number(t.value);
    notes(); offers(); drawBox();
    if (t.id === 'patternSwap' || t.id === 'boxInk') drawGallery();
    if (t.id === 'boxInk' || t.id === 'lidInk') { library.keep(); listParts(); return; }
  } else if (t.dataset.match) {
    const { out, overrides } = face(), hex = t.dataset.match, { chosen } = out.colours.find(c => c.hex === hex) || {};
    if (chosen !== hex) delete overrides[chosen]; // for the same colour, when it was another shade
    overrides[hex] = t.value; face().shifts = face().shifts.filter(shade => shade !== chosen && shade !== hex);
  } else if (t.dataset.ink) {
    set.inks[t.dataset.ink][t.dataset.key] = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.key === 'on') counts();
  } else return;
  library.keep(); later();
});
document.addEventListener('click', e => {
  const m = e.target.closest('[data-move]'), d = e.target.closest('[data-drop]');
  const w = e.target.closest('[data-wall]'), style = e.target.closest('[data-style]'), p = e.target.closest('[data-plate]'), go = e.target.closest('[data-go]');
  if (w) { wall = w.dataset.wall; if (set.walls[wall] === 'plate') choose(wall); else { notes(); drawGallery(); offers(); faceWall(); } explain(); }
  if (style && offered(style)) restyle(style.dataset.style, [wall]);
  if (p) choose(p.dataset.plate);
  if (go) { if (go.dataset.go === 'picture' && set.walls[wall] === 'plate') choose(wall); openTab(go.dataset.go, true); }
  const { result } = face();
  if (m && result) {
    const [i, by] = m.dataset.move.split(',').map(Number), ids = result.levels.map(l => l.filament);
    [ids[i], ids[i + by]] = [ids[i + by], ids[i]]; face().order = ids; library.keep(); run();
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
$('toParts').onclick = () => preview.open(true);

// ---------- sections ----------
const narrow = matchMedia('(max-width: 900px)'), turned = () => document.querySelector('.tabs').setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical');
narrow.onchange = turned; turned();
const TABS = [...document.querySelectorAll('[data-tab]')];
function openTab(name, focus) {
  tab = name;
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
$('presets').onclick = async e => { const b = e.target.closest('[data-preset]'); if (b) { await ready; const p = PRESETS[b.dataset.preset]; library.openPreset({ name: p.name, set: { ...DEFAULTS, ...p.set } }); } };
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
    const design = designs.describe($('designName').value, set, faces), away = plated().filter(s => designs.isAway(faces[s]));
    const canvases = Object.fromEntries(plated().filter(s => !away.includes(s)).map(s => [faces[s].id, faces[s].picture]));
    return { design, canvases, own: Object.keys(canvases).some(key => !designs.isSample(key)), away };
  },
  inks: () => set.inks, place, tell, note, newKey, download: save,
  placed: () => { starting(false); openTab('box', true); run(); },
  listed: n => { $('sum-load').textContent = n === null ? 'Not available now' : n ? `${n} saved` : 'None saved yet'; },
});
// Puts a design on the page, in place of the one there. Filaments stay. A wall whose
// picture is not among the canvases shows the sample. If it is the sample's, everything
// about it is as it was. If it could not be read, the sample only stands in for it.
function place(design, canvases) {
  set = { ...copy(design.set), inks: set.inks }; $('designName').value = design.name;
  for (const s of SIDES) {
    const { picture: id = null, matches = {}, ...kept } = design.faces[s] || {}, f = Object.assign(faces[s], blank()), canvas = canvases[id] || (id && designs.isSample(id) ? balloon().picture : null);
    if (canvas) Object.assign(f, kept, { id, picture: canvas, overrides: matches });
    else if (design.faces[s]) { Object.assign(f, id ? {} : kept, balloon()); if (id) designs.standIn(f, design.faces[s]); }
  }
  side = wall = plated()[0] || 'front';
  lend(side); // which is shown even if it has no faceplate
  made = null; PARTS = []; preview.use(PARTS); preview.choose('together');
  drawPicture(); fillIn();
}
$('designName').oninput = () => { library.keep(); summaries(); };
addEventListener('focus', () => library.refresh()); // another window may have changed them

set.inks = library.filaments();
for (const s of plated()) lend(s);
drawPicture(); fillIn(); openTab('box'); starting(true); library.refresh();
const ready = library.restore().then(({ last, error }) => {
  $('resume').hidden = !last && !error; $('carryOn').hidden = !last;
  if (error) $('lastNote').textContent = error; else if (last && $('editor').hidden) { starting(true); run(); } // so that it is ready by the time it is carried on with
});
}
