// The page: reads the controls, sends the framed images to the engine in a
// worker, and shows and saves the result. Nothing leaves this computer.
{
const $ = id => document.getElementById(id);
const STORE = 'pen-holder-maker', SHELF = 'box-maker-designs', BEFORE = 'box-maker-before';
const stored = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
const DEFAULTS = { ...Object.fromEntries(SETTINGS.filter(s => !s.each).map(s => [s.name, s.initial])), ...OTHER };
const copy = v => JSON.parse(JSON.stringify(v));
let set = copy(DEFAULTS);
{
  const { ribs, name, ...kept } = stored(STORE) || {};
  $('designName').value = name || '';
  set = { ...set, ...kept };
  if (ribs === false && !kept.walls) set.walls = { front: 'plate', back: 'plain', left: 'plain', right: 'plain' }; // from before walls had styles
}
// Each wall with a faceplate has its own picture, crop and colours.
const { fit, behind, ...PER_PICTURE } = Object.fromEntries(SETTINGS.filter(s => s.each).map(s => [s.name, s.initial]));
const PER_IMAGE = { ...PER_PICTURE, panX: 0.5, panY: 0.5 }, PER_FACE = { ...PER_IMAGE, fit, behind };
const { list: PATTERNS, height: patternHeight } = makePatterns();
const { sizes: measures, lidRoom, onSide, sides: SIDES } = makeBoxParts();
const faces = Object.fromEntries(SIDES.map(s => [s, { ...PER_FACE, fit: set.fit || 'fill', behind: set.behind || '#ffffff', picture: null, name: '', label: '', id: 0, overrides: {}, order: [], key: '', out: null, result: null }]));
for (const k in PER_FACE) if (!['fit', 'behind'].includes(k)) delete set[k];
let showing = 'together', partShown = '', tab = 'box', wall = 'front', side = 'front', pictures = 0, made = null, pending = null;
const plated = (walls = set.walls) => SIDES.filter(s => walls[s] === 'plate');
const face = () => faces[side];

// ---------- the controls ----------
// Each one is a label holding its control, whose id is the setting's name.
for (const s of SETTINGS) {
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
// Only fonts this computer has are offered, since none are fetched.
const FONTS = ['American Typewriter', 'Arial', 'Arial Black', 'Arial Rounded MT Bold', 'Avenir Next', 'Baskerville', 'Bradley Hand', 'Brush Script MT', 'Chalkboard SE', 'Comic Sans MS', 'Cooper Black', 'Copperplate', 'Courier New', 'Didot', 'Futura', 'Georgia', 'Gill Sans', 'Helvetica Neue', 'Impact', 'Marker Felt', 'Optima', 'Palatino', 'Papyrus', 'Rockwell', 'Segoe Print', 'Segoe UI', 'Snell Roundhand', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'].filter(name => {
  const g = document.createElement('canvas').getContext('2d'), width = font => { g.font = '72px ' + font; return g.measureText('Wimgl 0129').width; };
  return ['monospace', 'serif'].some(other => width(`"${name}", ${other}`) !== width(other));
});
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
  $('zoom').value = face().zoom; face().overrides = {}; drawBox(); later();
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
  $('recrop').onclick = () => { Object.assign(face(), { zoom: 1, panX: 0.5, panY: 0.5 }); fillIn(); later(); };
}

const isPattern = style => style in PATTERNS;
function problem() { // what is wrong, and the controls that could put it right
  const at = (ids, text) => ({ ids: ids.split(' '), text });
  for (const { name: id } of SETTINGS.filter(s => s.type === 'number' && (!s.when || RULES[s.when](set)))) {
    if (!$(id).checkValidity() && !$(id).validity.stepMismatch || !Number.isFinite(home(id)[id])) return at(id, `Choose a number from ${$(id).min} to ${$(id).max}.`);
  }
  if (!set.inks.some(f => f.on)) return at('inks', 'Tick at least one filament.');
  const b = boxOf(), z = measures(b), run = s => onSide(b, s).run;
  if (b.columns % 1 || b.rows % 1) return at('columns', 'The number of sections must be whole.');
  if (Math.min(z.sectionWidth, z.sectionDepth) < 12) return set.dividers ? at('columns width divider', 'The sections would be less than 12 mm across. Use fewer, or a bigger box.') : at('width wall', 'There would be less than 12 mm of room inside. Make the box bigger or its walls thinner.');
  if (b.floor + b.raise > b.height - b.lid - 10) return b.raise ? at('raise height', 'The raised front row is nearly as high as the box. Raise it less.') : at('floor height', 'The floor is nearly as high as the box. Make it thinner.');
  if (b.dividerHeight !== null && set.dividers && b.columns * b.rows > 1 && b.dividerHeight <= b.raise) return at('dividerHeight raise', 'The dividers would not reach above the raised front row. Make them taller or raise it less.');
  if (b.lid && b.wall < 3) return at('lid wall', 'A sliding lid needs outer walls at least 3 mm thick. Those are under Box dimensions, Fine-tune.');
  if (b.lid && b.depth < 30) return at('lid depth', 'A sliding lid needs a box at least 30 mm deep on the outside.');
  if (b.lid && b.walls.front === 'plate' && b.frame - b.lid < 2) return at('lid lidThickness frame', 'The frame must be at least 2 mm wider than the lid is thick, to leave room for the front cap. Make the lid thinner or the frame wider.');
  if (b.text) {
    const t = lettering(), room = lidRoom(b);
    if (t && (t.width > room.width || t.height > room.height)) return at('lidText width', room.height < 3 ? 'The box is not deep enough for text on its lid.' : `The text is ${number(t.width)} × ${number(t.height)} mm, but the lid has room for ${number(room.width)} × ${number(room.height)} mm. Make the text smaller.`);
    if (b.lid + b.text.depth < 0.8) return at('lidTextStyle lidThickness', 'Inset text must leave at least 0.8 mm of lid below it. Make the text shallower or the lid thicker.');
  }
  for (const s of plated()) {
    const o = opening(s);
    if (Math.min(o.width, o.height) < 20) return at('gallery width', `The frame leaves too little room for the ${s} picture. Make the frame narrower, the box bigger, or give that wall another style.`);
  }
  const ribbed = SIDES.filter(s => set.walls[s] === 'ribs'), patterned = SIDES.filter(s => isPattern(set.walls[s]));
  if (ribbed.length && b.ribPitch < b.ribWidth + 0.4) return at('ribPitch', 'The ribs run into each other. Space them further apart.');
  if (ribbed.some(s => b.ribWidth > run(s) - 8)) return at('ribWidth width', 'The ribs are too wide for this box.');
  if (patterned.length && b.pattern.line > b.pattern.size * 0.7) return at('patternLine', 'The pattern’s lines are too wide for its size. Make them thinner or the pattern bigger.');
  if (patterned.some(s => run(s) < 20)) return at('gallery width', 'The box is too small for a pattern on every wall chosen.');
  return null;
}
let wrong = null, changed = '';
// Puts the reason beside the control concerned, in the open section if it is
// there, marks that section in the list, and fades the preview, which is old.
function explain() {
  document.querySelectorAll('.tabs .warn').forEach(e => e.classList.remove('warn'));
  document.querySelectorAll('[aria-invalid]').forEach(e => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
  document.body.classList.toggle('stale', !!wrong);
  if (!wrong) { $('why')?.remove(); return; }
  const panelOf = id => $(id).closest('.panel'), id = wrong.ids.includes(changed) ? changed : wrong.ids[0], name = panelOf(id).id.slice(6), t = $('tab-' + name);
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
  wrong = problem(); summaries(); explain();
  document.querySelectorAll('[data-get], #png').forEach(b => { b.disabled = true; });
  if (wrong) return;
  if (busy) { again = true; return; }
  busy = true; say('Working…'); if (!made) $('sum-print').textContent = 'Working…';
  // Only what has changed since last time is made again.
  const box = boxOf(), boxKey = JSON.stringify(box), jobs = [];
  for (const s of plated()) {
    const f = faces[s], z = measures(box, s);
    const options = {
      colours: f.colours, filaments: set.inks.filter(k => k.on).map(({ id, hex }) => ({ id, hex })), overrides: f.overrides, order: f.order, keepDrawn: true,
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

function finish({ plates, parts }) {
  for (const { on: s, out } of plates) Object.assign(faces[s], { out, key: pending.keys[s] });
  if (parts) made = { parts, box: pending.box, key: pending.boxKey };
  for (const s of plated(made.box.walls)) {
    const f = faces[s];
    f.result = { ...f.out, layer: set.layer, levels: f.out.levels.map(l => ({ ...l, ...inkOf(l.filament), from: l.from })) };
  }
  listParts(); showParts(); showFace();
}
function showFace() { // the colours and print order of the chosen faceplate
  const { out, result, overrides, order } = face();
  if (set.walls[side] !== 'plate' || !result) return;
  const choices = id => set.inks.filter(k => k.on).map(k => `<option value="${k.id}"${k.id === id ? ' selected' : ''}></option>`).join('');
  $('matches').innerHTML = out.colours.map((c, i) => `<li class="pick"><span class="sw" style="background:${c.hex}"></span><span class="small">${Math.max(1, Math.round(c.share * 100))}%</span>
    <select id="match${i}" data-match="${i}" aria-label="Filament for this colour">${choices(c.filament)}</select></li>`).join('');
  $('levels').innerHTML = result.levels.map((l, i) => `<li class="level"><span class="sw" style="background:${l.hex}"></span><span><b></b><br><span class="small">${i ? `Change at ${number(l.from)} mm, after layer ${Math.round(l.from / set.layer)}` : 'Start with this'}</span></span>
    <button class="plain" id="up${i}" data-move="${i},-1" aria-label="Print earlier"${i ? '' : ' disabled'}>↑</button><button class="plain" id="down${i}" data-move="${i},1" aria-label="Print later"${i < result.levels.length - 1 ? '' : ' disabled'}>↓</button></li>`).join('');
  document.querySelectorAll('#matches option').forEach(o => { o.textContent = inkOf(o.value).name; });
  document.querySelectorAll('#levels b').forEach((b, i) => { b.textContent = result.levels[i].name; });
  $('rematch').hidden = !Object.keys(overrides).length; $('reorder').hidden = !order.length;
}
let PARTS = [];
function listParts() {
  const { parts, box } = made, sides = plated(box.walls), many = sides.length > 1, grams = v => Math.round(v / 1000 * 1.24);
  const caps = [['cap', ['front', 'back'], 'box-cap'], ['sideCap', ['left', 'right'], 'box-side-cap'], ['frontCap', ['front'], 'box-front-cap']].filter(([key]) => parts[key]), list = [];
  const bounds = p => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; p.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }); return hi.map((v, i) => number(Math.round((v - lo[i]) * 10) / 10)).join(' × '); };
  const add = (title, note, file, mesh, key = Object.keys(parts).find(k => parts[k] === mesh)) => list.push({ title, note: `${bounds(mesh.positions)} mm, at most ${Math.max(1, grams(mesh.volume))} g${note ? '. ' + note : ''}`, file, mesh, key, plate: SIDES.includes(key) && key });
  add('Box', '', 'box', parts.box);
  if (parts.lid) add('Sliding lid', '', 'box-lid', parts.lid);
  for (const s of sides) {
    const f = faces[s], swaps = f.result.levels.length - 1;
    add(many ? `${s[0].toUpperCase() + s.slice(1)} faceplate` : 'Faceplate', `${swaps} filament change${swaps === 1 ? '' : 's'}`, `${f.name}${many ? '-' + s : ''}-faceplate`, f.out, s);
  }
  for (const [key, pair, file] of caps) {
    const on = pair.filter(s => sides.includes(s) && measures(box, s).lidded === (key === 'frontCap')), where = on.join(' and ');
    add(caps.length > 1 ? where[0].toUpperCase() + where.slice(1) + ' cap' : 'Cap', key === 'frontCap' ? 'Goes under the lid' : on.length > 1 ? 'Print two' : '', file, parts[key]);
  }
  if (parts.fitTest) add('Fit test', '', 'box-fit-test', parts.fitTest);
  PARTS = list; $('sum-print').textContent = `Ready, ${list.length} part${list.length === 1 ? '' : 's'}`;
  $('parts').innerHTML = list.map((p, i) => `<li><span><b></b><span class="small"></span></span><button data-view="${p.key}" aria-pressed="${showing === 'part' && partShown === p.key}">View</button><button class="main" data-get="${i}"${p.mesh.open ? ' disabled' : ''}>Download</button></li>`).join('');
  [...$('parts').children].forEach((li, i) => {
    li.querySelector('b').textContent = list[i].title; li.querySelector('.small').textContent = list[i].note;
    const b = li.querySelector('[data-get]'), look = li.querySelector('[data-view]');
    look.setAttribute('aria-label', `View ${list[i].title} on its own`);
    look.onclick = () => { // a second press goes back to the whole box
      const on = showing === 'part' && partShown === list[i].key;
      partShown = list[i].key; show(on ? 'together' : 'part');
      if (!on) viewer?.look(...list[i].plate ? [-0.3, 0.2] : [-0.55, 0.6]);
      showParts();
    };
    b.setAttribute('aria-label', `Download ${list[i].title}`);
    b.onclick = () => save(stl(list[i].mesh.positions), list[i].file + '.stl');
  });
  const gaps = list.some(p => p.mesh.open);
  say(gaps ? 'One of the parts has gaps in it. Try more smoothing.' : 'Ready to print', gaps);
  $('facts').textContent = `At most ${grams(parts.box.volume + (parts.lid?.volume || 0))} g of PLA for the box${parts.lid ? ' and lid' : ''}${sides.length ? `, ${grams(sides.reduce((v, s) => v + faces[s].out.volume, 0))} g for the faceplate${many ? 's' : ''}` : ''}.`;
  $('png').disabled = !viewer;
}
// Which way each wall faces: the cosine and sine of its turn, and its left end.
const FACING = { front: [1, 0, 0, 0], right: [0, 1, 1, 0], back: [-1, 0, 1, 1], left: [0, -1, 0, 1] };
function showParts() {
  if (!made || !viewer) return;
  const { parts, box: b } = made, hex = (inkOf(set.boxInk) || set.inks[0]).hex, plain = { levels: [{ to: 1e3, hex }], layer: set.layer }, sides = plated(b.walls);
  for (const o of document.querySelectorAll('[data-show]')) o.hidden = !sides.length && !b.lid;
  if (showing === 'apart' && document.querySelector('[data-show=apart]').hidden) show('together');
  const lift = showing === 'apart' ? b.height * 0.75 : 0;
  const plateOf = s => { const z = measures(b, s); return { ...faces[s].result, size: [z.tongueWidth, z.tongueHeight] }; };
  const one = showing === 'part' && PARTS.find(p => p.key === partShown);
  if (showing === 'part' && !one) show('together');
  if (one) { viewer.show([one.plate ? { ...plateOf(one.plate), shift: [0, 0, 0] } : { ...plain, ...one.key === 'lid' ? { levels: [{ to: 1e3, hex: (inkOf(set.lidInk) || { hex }).hex }], mark: b.text && [b.lid + b.text.depth, b.text.depth > 0 ? 1.35 : 0.75] } : {}, ...one.key === 'box' ? { body: [b.width, b.depth, b.height] } : {}, positions: one.mesh.positions, upright: true, shift: [0, 0, 0] }]); return; }
  const list = [{ ...plain, positions: parts.box.positions, upright: true, body: [b.width, b.depth, b.height], shift: [0, 0, 0] }];
  for (const s of sides) {
    const z = measures(b, s), [c, n, right, far] = FACING[s], out = b.gap / 2; // the plate rests midway in its slot
    const put = up => ({ spin: [c, n], shift: [c * z.left + n * out + right * b.width, up, c * out - n * z.left - far * b.depth] });
    list.push({ ...plateOf(s), ...put(z.bottom + lift) });
    list.push({ ...plain, positions: (z.lidded ? parts.frontCap : ['front', 'back'].includes(s) ? parts.cap : parts.sideCap).positions, ...put(z.capAt + lift * 1.35) });
  }
  if (b.lid && !(tab === 'inside' && showing === 'together')) list.push({ ...plain, levels: [{ to: 1e3, hex: (inkOf(set.lidInk) || { hex }).hex }], mark: b.text && [b.lid + b.text.depth, b.text.depth > 0 ? 1.35 : 0.75], positions: parts.lid.positions, upright: true, shift: [parts.lid.at[0], parts.lid.at[2] + lift * (parts.frontCap ? 1.6 : 1.35), -parts.lid.at[1]] });
  viewer.show(list);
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
async function open(file) {
  if (!file || $('editor').hidden) return;
  if (!plated().length) { say('Give a wall a faceplate first, under Outer walls.', true); return; }
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url; await img.decode();
    // An SVG without a size reports none, so draw it at a sensible one.
    const c = document.createElement('canvas'), w = img.naturalWidth || 1600, h = img.naturalHeight || 1000;
    const big = file.type === 'image/svg+xml' ? Math.max(1, 2400 / Math.max(w, h)) : Math.min(1, 4000 / Math.max(w, h));
    c.width = Math.max(1, Math.round(w * big)); c.height = Math.max(1, Math.round(h * big));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    use(c, (file.name || 'pasted image').replace(/\.[^.]+$/, ''), file.name || 'Pasted image');
  } catch { say('That file is not an image this browser can open. Try a PNG or JPEG.', true); }
  URL.revokeObjectURL(url);
}
function use(canvas, name, label) {
  Object.assign(face(), PER_IMAGE, { picture: canvas, name, label, id: ++pictures, overrides: {}, order: [] });
  drawPicture(); fillIn(); run();
}
function lend(s) { // a new faceplate starts with a picture already in use
  const f = faces[s], from = faces[side].picture ? faces[side] : SIDES.map(k => faces[k]).find(k => k.picture);
  if (!f.picture) Object.assign(f, from ? { picture: from.picture, name: from.name, label: from.label, id: from.id } : { picture: sample(), name: 'sample', label: 'Showing a sample picture', id: ++pictures });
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
const home = id => id in PER_FACE ? face() : set;
function fillIn() {
  $('colours').innerHTML = '<option value="0">Fewest that work</option>' + Array.from({ length: Math.min(8, set.inks.filter(f => f.on).length) }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
  $('boxInk').innerHTML = set.inks.map(f => `<option value="${f.id}"></option>`).join('');
  [...$('boxInk').options].forEach((o, i) => { o.textContent = set.inks[i].name; });
  $('lidInk').innerHTML = '<option value="">As the box</option>' + $('boxInk').innerHTML;
  [...$('lidInk').options].slice(1).forEach((o, i) => { o.textContent = set.inks[i].name; });
  $('lidFont').innerHTML = ['sans-serif', ...FONTS].map((f, i) => `<option value="${f}">${i ? f : 'Standard'}</option>`).join('');
  if (set.lidFont !== 'sans-serif' && !FONTS.includes(set.lidFont)) set.lidFont = 'sans-serif';
  if (!inkOf(set.boxInk)) set.boxInk = set.inks[0].id;
  if (!inkOf(set.lidInk)) set.lidInk = '';
  for (const id of FIELDS) $(id).type === 'checkbox' ? $(id).checked = home(id)[id] : $(id).value = home(id)[id];
  $('name').textContent = face().label;
  notes(); inks(); drawBox(); drawGallery();
}
function notes() {
  const t = onLayer(set.thickness, 2), s = onLayer(set.step);
  const b = boxOf(), z = measures(b), whole = b.columns * b.rows, fits = z.sectionWidth > 0 && z.sectionDepth > 0;
  for (const e of document.querySelectorAll('[data-when]')) e.hidden = !RULES[e.dataset.when](set, wall);
  const out = s => ({ plate: z.slot + b.lip, ribs: b.ribDepth, plain: 0 })[set.walls[s]] ?? b.pattern.depth;
  const more = around(), by = k => `${number(k('width'))} × ${number(k('depth'))} × ${number(k('height'))} mm`;
  for (const [k, least, most] of [['width', 50, 400], ['depth', 20, 400], ['height', 40, 400]]) { // the same limits on the box either way
    const less = set.sizeBy === 'inside' ? more[k] : 0;
    $(k).min = Math.max(1, Math.floor(least - less)); $(k).max = Math.ceil(most - less);
  }
  $('boxNote').textContent = fits ? `${set.sizeBy === 'inside' ? `The outside of its walls is ${by(k => b[k])}` : `Inside, it is ${by(k => b[k] - more[k])}`}. With its walls’ frames and patterns the box is ${number(b.width + out('left') + out('right'))} × ${number(b.depth + out('front') + out('back'))} × ${number(b.height)} mm overall.` : '';
  const tall = b.height - more.height, high = `${number(tall)} mm high${b.raise ? ` (${number(tall - b.raise)} mm in the raised front row)` : ''}`;
  $('insideNote').textContent = !fits ? '' : `${whole > 1 ? `${whole} sections, each` : 'One open space,'} ${number(z.sectionWidth)} × ${number(z.sectionDepth)} mm and ${high}.`;
  for (const o of document.querySelectorAll('[data-plate]')) { o.hidden = set.walls[o.dataset.plate] !== 'plate'; o.setAttribute('aria-pressed', o.dataset.plate === side); }
  const o = opening();
  $('opening').textContent = o.width > 0 && o.height > 0 ? `The picture is ${number(o.width)} × ${number(o.height)} mm inside the frame.` : '';
  const text = lettering();
  $('textNote').textContent = text ? `The text is ${number(text.width)} × ${number(text.height)} mm and sits in the middle of the lid.` : '';
  $('snapped').textContent = Number.isFinite(t + s) ? `Prints as ${number(t)} mm plus ${number(s)} mm per colour, so every filament change lands exactly between two layers. Use the same height for your first layer.` : '';
}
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
const STYLES = { plate: 'Faceplate', plain: 'Plain', ribs: 'Ribs', ...Object.fromEntries(Object.entries(PATTERNS).map(([id, [name]]) => [id, name])) };
let drawn = '';
// The style in use, shown even while the gallery is folded away.
function now() { $('styleName').textContent = STYLES[set.walls[wall]]; $('styleNow').getContext('2d').drawImage($('gallery').querySelector(`[data-style=${set.walls[wall]}] canvas`), 0, 0); }
function drawGallery() {
  const hex = (inkOf(set.boxInk) || set.inks[0]).hex, W = 156, H = 104, perMm = 4, key = hex + set.patternSwap;
  if (!$('gallery').children.length) $('gallery').innerHTML = Object.entries(STYLES).map(([id, name]) => `<button data-style="${id}"><canvas width="${W}" height="${H}"></canvas>${name}</button>`).join('');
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
const lookAt = s => { if (showing !== 'part') viewer?.look(TURNS[s] - 0.45, 0.35); };
function choose(s) { // the faceplate whose picture, colours and print order are on show
  side = s; drawPicture(); fillIn(); showFace(); if (showing === 'part') showParts(); else lookAt(s);
}
function restyle(style, sides) {
  for (const s of sides) { set.walls[s] = style; if (style === 'plate') lend(s); }
  const now = plated();
  side = now.includes(wall) ? wall : now.includes(side) ? side : now[0] || side;
  if (face().picture) drawPicture();
  fillIn(); keep(); run();
}
function inks() {
  $('inks').innerHTML = set.inks.map((f, i) => `<li class="ink"><input type="checkbox" id="on${i}" data-ink="${i}" data-key="on" aria-label="Available"${f.on ? ' checked' : ''}><input type="color" id="hex${i}" data-ink="${i}" data-key="hex" aria-label="Colour" value="${f.hex}"><input type="text" id="ink${i}" data-ink="${i}" data-key="name" aria-label="Name"><button class="plain" data-drop="${i}" aria-label="Remove this filament">×</button></li>`).join('');
  set.inks.forEach((f, i) => { $('ink' + i).value = f.name; });
  $('add').disabled = set.inks.length >= 16;
}
const rematchAll = () => { for (const s of SIDES) Object.assign(faces[s], { overrides: {}, order: [], colours: 0 }); };
const keep = () => store(STORE, { ...set, name: $('designName').value });
document.querySelector('.side').addEventListener('input', e => {
  const t = e.target;
  if (t.id) changed = t.id;
  if (t.id === 'sizeBy') { // the same box, measured the other way
    const more = around(), way = t.value === 'inside' ? -1 : 1;
    if (t.value !== set.sizeBy) for (const k in more) set[k] = Math.round((set[k] + way * more[k]) * 1000) / 1000 || set[k];
    set.sizeBy = t.value; fillIn();
  } else if (FIELDS.includes(t.id)) {
    home(t.id)[t.id] = t.type === 'checkbox' ? t.checked : t.type === 'number' || t.type === 'range' ? t.valueAsNumber : t.value;
    if (t.id === 'colours') Object.assign(face(), { colours: Number(t.value), overrides: {}, order: [] });
    if (['fit', 'behind'].includes(t.id)) set[t.id] = t.value; // the next visit starts with the same choice
    if (['fit', 'zoom', 'behind'].includes(t.id)) face().overrides = {};
    if (['width', 'depth', 'height', 'frame', 'gap', 'lid', 'lidThickness', ...set.sizeBy === 'inside' ? ['wall', 'floor'] : []].includes(t.id)) for (const s of SIDES) faces[s].overrides = {};
    notes(); drawBox();
    if (t.id === 'patternSwap' || t.id === 'boxInk') drawGallery();
    if (t.id === 'boxInk' || t.id === 'lidInk') { keep(); showParts(); return; }
  } else if (t.dataset.match) face().overrides[t.dataset.match] = t.value;
  else if (t.dataset.ink) {
    set.inks[t.dataset.ink][t.dataset.key] = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.key === 'on') { rematchAll(); fillIn(); }
  } else return;
  keep(); later();
});
document.addEventListener('click', e => {
  const m = e.target.closest('[data-move]'), d = e.target.closest('[data-drop]');
  const w = e.target.closest('[data-wall]'), style = e.target.closest('[data-style]'), p = e.target.closest('[data-plate]'), go = e.target.closest('[data-go]');
  if (w) { wall = w.dataset.wall; if (set.walls[wall] === 'plate') choose(wall); else { notes(); drawGallery(); lookAt(wall); } explain(); }
  if (style) restyle(style.dataset.style, [wall]);
  if (p) { wall = p.dataset.plate; choose(wall); }
  if (go) { if (go.dataset.go === 'picture' && set.walls[wall] === 'plate') choose(wall); openTab(go.dataset.go, true); }
  const { result } = face();
  if (m && result) {
    const [i, by] = m.dataset.move.split(',').map(Number), ids = result.levels.map(l => l.filament);
    [ids[i], ids[i + by]] = [ids[i + by], ids[i]]; face().order = ids; run();
  }
  if (d && set.inks.length > 1) { set.inks.splice(d.dataset.drop, 1); rematchAll(); fillIn(); keep(); later(); }
});
$('add').onclick = () => { set.inks.push({ id: 'f' + Date.now(), name: 'New filament', hex: '#c8372d', on: true }); fillIn(); keep(); later(); };
$('rematch').onclick = () => { face().overrides = {}; run(); };
$('reorder').onclick = () => { face().order = []; run(); };
$('everyWall').onclick = () => restyle(set.walls[wall], SIDES);
$('reset').onclick = () => { set.inks = copy(DEFAULTS.inks); rematchAll(); fillIn(); keep(); later(); };
$('lidText').onfocus = () => { if (showing !== 'part') viewer?.look(0, 1.1); }; // see the lid from above
$('front').onclick = () => viewer?.look(0, 0);
$('angle').onclick = () => viewer?.look(-0.55, 0.45);
function show(what) {
  showing = what;
  document.querySelectorAll('[data-view]').forEach(o => o.setAttribute('aria-pressed', what === 'part' && o.dataset.view === partShown));
  document.querySelectorAll('[data-show]').forEach(o => o.setAttribute('aria-pressed', o.dataset.show === what));
}
for (const b of document.querySelectorAll('[data-show]')) b.onclick = () => { show(b.dataset.show); showParts(); };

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
  if (showing === 'part' && name !== 'print') show('together');
  if (showing !== 'part') { // turn to what is being changed
    if (name === 'inside') viewer?.look(-0.35, 1.0); else if (name === 'lid') viewer?.look(-0.3, 0.85);
    else if (name === 'walls') lookAt(wall); else if (name === 'picture') viewer?.look(TURNS[side] - 0.25, 0.15); else if (['box', 'print'].includes(name)) viewer?.look(-0.55, 0.45);
  }
  showParts(); summaries(); explain();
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
  $('resume').hidden = !stored(STORE); $('lastNote').textContent = `${number(b.width)} × ${number(b.depth)} × ${number(b.height)} mm`;
  $('ask').focus({ preventScroll: true });
}
// Puts a ready-made box or a saved design in place of the current one. Filaments
// stay. A box that has been worked on is kept, in case this was a mistake.
let began = '';
const settled = (from = set) => { const { inks, ...rest } = from; return JSON.stringify(rest); };
const untouched = () => [began, ...[...PRESETS, ...shelf()].map(d => settled({ ...DEFAULTS, ...d.set }))].includes(settled());
function begin(changes, name) {
  if (stored(STORE) && !untouched()) store(BEFORE, { name: $('designName').value.trim(), set: JSON.parse(settled()) });
  set = { ...copy(DEFAULTS), ...copy(changes), inks: set.inks }; $('designName').value = name; $('savedNote').textContent = '';
  for (const s of SIDES) Object.assign(faces[s], PER_FACE, { fit: set.fit || fit, behind: set.behind || behind, picture: null, result: null, out: null, key: '', overrides: {}, order: [] });
  side = wall = plated()[0] || 'front';
  for (const s of plated().length ? plated() : ['front']) lend(s);
  made = null; PARTS = []; $('parts').innerHTML = '';
  show('together'); drawPicture(); fillIn(); keep(); began = settled(); listDesigns();
  starting(false); openTab('box', true); run();
}
$('presets').onclick = e => { const b = e.target.closest('[data-preset]'); if (b) { const p = PRESETS[b.dataset.preset]; begin(p.set, p.name); } };
$('again').onclick = () => starting(true);
const resume = name => { starting(false); openTab(name, true); if (!made) run(); };
$('carryOn').onclick = () => resume('box');
$('startLoad').onclick = () => resume('load');

// ---------- saved designs ----------
// A design is its name and settings. Filaments belong to the printer, not to it.
const shelf = () => { const list = stored(SHELF); return Array.isArray(list) ? list : []; };
const design = () => ({ version: 1, name: $('designName').value.trim() || 'My box', set: JSON.parse(settled()) });
// Only settings that make sense are taken from a file: anything else keeps its default.
function sound(given) {
  if (!given || typeof given !== 'object' || !SETTINGS.some(s => s.name in given)) return null;
  const has = { boxInk: inkOf, lidInk: v => !v || inkOf(v), lidFont: v => v === 'sans-serif' || FONTS.includes(v) }; // here, on this computer
  const fits = (s, v) => typeof v === typeof s.initial && (!has[s.name] || has[s.name](v)) && (s.type !== 'number' || Number.isFinite(v)) && (s.type !== 'colour' || /^#[0-9a-f]{6}$/i.test(v)) && (!s.options || s.options.some(o => o[0] === v));
  const taken = Object.fromEntries(SETTINGS.filter(s => s.name in given && !(s.name in PER_IMAGE) && fits(s, given[s.name])).map(s => [s.name, given[s.name]]));
  return { ...taken, walls: Object.fromEntries(SIDES.map(s => [s, Object.hasOwn(STYLES, given.walls?.[s]) ? given.walls[s] : OTHER.walls[s]])) };
}
function listDesigns() {
  const list = shelf(), before = stored(BEFORE);
  $('noDesigns').hidden = list.length > 0; $('sum-load').textContent = list.length ? `${list.length} saved` : 'None saved yet';
  $('designs').innerHTML = list.map((_, i) => `<li><b></b><button data-open="${i}">Open</button><button class="plain" data-forget="${i}">×</button></li>`).join('') + (before ? '<li><b></b><button data-open="before">Open</button></li>' : '');
  [...$('designs').children].forEach((li, i) => {
    const name = i < list.length ? String(list[i].name) : `The box before this one${before.name ? ` (${before.name})` : ''}`;
    li.querySelector('b').textContent = name; li.children[1].setAttribute('aria-label', `Open ${name}`); li.children[2]?.setAttribute('aria-label', `Delete ${name}`);
  });
}
function reopen(d) {
  const good = sound(d?.set);
  $('loadNote').textContent = good ? '' : 'That is not a design the box maker can open.';
  if (good) begin(good, String(d.name || '').slice(0, 60));
}
$('designs').onclick = e => {
  const o = e.target.closest('[data-open]')?.dataset.open, f = e.target.closest('[data-forget]')?.dataset.forget, list = shelf();
  if (o) reopen(o === 'before' ? stored(BEFORE) : list[o]);
  if (f && confirm(`Delete “${list[f].name}”? This cannot be undone.`)) { store(SHELF, list.filter((_, i) => i !== Number(f))); listDesigns(); $('tab-load').focus(); }
};
$('saveDesign').onclick = () => {
  const d = design(), kept = store(SHELF, [...shelf().filter(x => x.name !== d.name), d]);
  $('designName').value = d.name; keep(); listDesigns(); summaries();
  $('savedNote').textContent = kept ? `Saved as “${d.name}”.` : 'This browser would not keep it. Save it to a file instead.';
};
$('exportDesign').onclick = () => { const d = design(); save(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }), d.name.replace(/[\\/:*?"<>|]/g, '-') + '.json'); };
$('openDesign').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  let d = null;
  try { d = JSON.parse(await file.text()); } catch {} // not a design; reopen says so
  reopen(d);
};
$('designName').oninput = () => { keep(); summaries(); };

side = plated()[0] || 'front';
for (const s of plated().length ? plated() : ['front']) lend(s);
drawPicture(); fillIn(); listDesigns(); openTab('box'); starting(true);
if (stored(STORE)) run(); // ready by the time it is carried on with
}
