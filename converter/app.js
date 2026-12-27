// The page: reads the controls, sends the framed image to the engine in a
// worker, and shows and saves the result. Nothing leaves this computer.
{
const $ = id => document.getElementById(id);
const STORE = 'image-to-faceplate';
const DEFAULTS = {
  colours: 0, fit: 'fill', zoom: 1, panX: 0.5, panY: 0.5, behind: '#ffffff',
  smoothing: 0.3, minimum: 0.8, speck: 0.6,
  width: 160, height: 100, layer: 0.2, thickness: 3, step: 1,
  magnets: true, magnetWidth: 10, magnetDepth: 0.5, magnetInset: 15,
  inks: [['Blue', '#1f55a5'], ['Green', '#2f8049'], ['White', '#f3f2ec'], ['Black', '#1c1c1f'], ['Silver', '#b7bcc2'], ['Grey', '#747a80'], ['Brown', '#754a2b']]
    .map(([name, hex], i) => ({ id: 'f' + i, name, hex, on: true })),
};
const PER_IMAGE = { colours: 0, zoom: 1, panX: 0.5, panY: 0.5 };
const copy = v => JSON.parse(JSON.stringify(v));
let set = copy(DEFAULTS);
try { set = { ...set, ...JSON.parse(localStorage.getItem(STORE)) }; } catch {}
Object.assign(set, PER_IMAGE);
let picture = null, pictureName = 'sample', pictureId = 0, overrides = {}, order = [], result = null;

// The plate is seen from the front, so it can't be turned right round.
const viewer = makeViewer($('view'), {
  turnLimit: 1.4, tiltLimit: 1.4,
  frame: ({ size: [w, h], aspect, turn, tilt }) => ({
    centre: [w / 2, h / 2, 2],
    reach: Math.max(h / 2, w / 2 / aspect) * (1.05 + 0.12 * Math.abs(Math.sin(turn)) + 0.08 * Math.abs(Math.sin(tilt))),
  }),
});
const say = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'bad' : ''; };
if (!viewer) say('This browser cannot show the 3D preview, but the STL still works.', true);

// ---------- engine ----------
const worker = new Worker(URL.createObjectURL(new Blob([`${engineText()}
  const engine = makeEngine();
  onmessage = ({ data }) => {
    try {
      const out = engine.convert(data);
      postMessage({ id: data.id, out }, [out.positions.buffer, out.map.buffer]);
    } catch (e) { postMessage({ id: data.id, error: String(e && e.message || e) }); }
  };`], { type: 'text/javascript' })));
let sent = 0, busy = false, again = false, timer = 0;
worker.onmessage = ({ data }) => {
  busy = false;
  if (again) { again = false; run(); return; }
  if (data.error) { say('That could not be converted: ' + data.error, true); return; }
  finish(data.out);
};
worker.onerror = e => { busy = false; say('That could not be converted: ' + e.message, true); };

const onLayer = (v, least = 1) => Math.round(Math.max(least, Math.round(v / set.layer)) * set.layer * 1000) / 1000;
const inkOf = id => set.inks.find(f => f.id === id);
const number = v => String(Math.round(v * 100) / 100);

function frame() { // the image as it sits on the plate, 10 pixels per mm
  const perMm = Math.min(10, 1800 / Math.max(set.width, set.height));
  const W = Math.round(set.width * perMm), H = Math.round(set.height * perMm);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = set.behind; g.fillRect(0, 0, W, H);
  const [w, h] = [picture.width, picture.height];
  const scale = Math[set.fit === 'fill' ? 'max' : 'min'](W / w, H / h) * (set.fit === 'fill' ? set.zoom : 1);
  g.imageSmoothingEnabled = !(scale >= 4 && w <= 256); // keep pixel art crisp
  g.imageSmoothingQuality = 'high';
  g.drawImage(picture, (W - w * scale) * set.panX, (H - h * scale) * set.panY, w * scale, h * scale);
  const s = $('source'); s.width = W / 2; s.height = H / 2; s.getContext('2d').drawImage(c, 0, 0, W / 2, H / 2);
  return { img: g.getImageData(0, 0, W, H).data, W, H };
}
// ---------- cropping ----------
// The crop is stored as a zoom (1 is the largest box that fits) and how far
// along its free travel the box sits, so it survives a change of plate size.
const ratio = () => set.width / set.height || 1;
function cropBox() { // in image pixels
  const w = Math.min(picture.width, picture.height * ratio()) / set.zoom, h = w / ratio();
  return { w, h, x: (picture.width - w) * set.panX, y: (picture.height - h) * set.panY };
}
function setBox({ x, y, w }) {
  const most = Math.min(picture.width, picture.height * ratio());
  w = Math.min(most, Math.max(most / 8, w));
  const h = w / ratio(), part = (v, room) => room < 0.5 ? 0.5 : Math.min(1, Math.max(0, v / room));
  set.zoom = most / w; set.panX = part(x, picture.width - w); set.panY = part(y, picture.height - h);
  $('zoom').value = set.zoom; overrides = {}; drawBox(); later();
}
function drawPicture() {
  const c = $('whole'), s = Math.min(1, 800 / Math.max(picture.width, picture.height));
  c.width = Math.max(1, picture.width * s); c.height = Math.max(1, picture.height * s);
  c.getContext('2d').drawImage(picture, 0, 0, c.width, c.height);
}
function drawBox() {
  const crop = set.fit === 'fill', box = $('box');
  box.hidden = !crop; $('zoom').closest('label').hidden = $('recrop').hidden = !crop; $('behindRow').hidden = crop;
  if (!picture || !(set.width > 0 && set.height > 0)) return;
  const b = cropBox(), pc = (v, of) => 100 * v / of + '%';
  Object.assign(box.style, { left: pc(b.x, picture.width), top: pc(b.y, picture.height), width: pc(b.w, picture.width), height: pc(b.h, picture.height) });
  const shape = picture.width / picture.height / ratio(), used = Math.round(100 * b.w * b.h / picture.width / picture.height);
  const why = Math.abs(shape - 1) < 0.01 ? 'The image is the same shape as the plate.' : `The image is ${shape > 1 ? 'wider' : 'taller'} than the plate.`;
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
    const s = picture.width / $('whole').clientWidth, dx = (e.clientX - grab.x) * s, dy = (e.clientY - grab.y) * s, { b, corner } = grab;
    if (!corner) { setBox({ ...b, x: b.x + dx, y: b.y + dy }); return; }
    // The opposite corner stays put, and the box may not grow past the image.
    const [cx, cy] = corner, across = cx ? dx : -dx, down = (cy ? dy : -dy) * ratio();
    const room = Math.min(cx ? picture.width - b.x : b.x + b.w, (cy ? picture.height - b.y : b.y + b.h) * ratio());
    const least = Math.min(picture.width, picture.height * ratio()) / 8;
    const w = Math.max(least, Math.min(room, b.w + (Math.abs(across) > Math.abs(down) ? across : down)));
    setBox({ w, x: cx ? b.x : b.x + b.w - w, y: cy ? b.y : b.y + b.h - w / ratio() });
  });
  for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, () => { grab = null; });
  box.addEventListener('keydown', e => {
    const b = cropBox(), n = picture.width / (e.shiftKey ? 20 : 100);
    const move = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] }[e.key];
    const size = { '+': 1 / 1.05, '=': 1 / 1.05, '-': 1.05 }[e.key];
    if (move) setBox({ ...b, x: b.x + move[0], y: b.y + move[1] });
    else if (size) { const w = b.w * size; setBox({ w, x: b.x + (b.w - w) / 2, y: b.y + (b.h - w / ratio()) / 2 }); }
    else return;
    e.preventDefault();
  });
  $('recrop').onclick = () => { Object.assign(set, { zoom: 1, panX: 0.5, panY: 0.5 }); fillIn(); later(); };
}

const magnetPocket = () => pocketFor(set.magnetWidth, set.magnetDepth);
function problem() {
  for (const id of ['width', 'height', 'layer', 'thickness', 'step', 'magnetWidth', 'magnetDepth', 'magnetInset', 'smoothing', 'minimum', 'speck']) {
    if (!$(id).checkValidity() && !$(id).validity.stepMismatch || !Number.isFinite(set[id])) return `Check “${$(id).closest('label').firstChild.textContent.trim()}”.`;
  }
  if (!set.inks.some(f => f.on)) return 'Tick at least one filament.';
  if (set.magnets) {
    if (magnetPocket().depth > onLayer(set.thickness) - 0.8) return 'The magnet pockets are too deep for this plate. Make the plate thicker.';
    // Both count in the 0.3 mm that pocketFor adds, so a change there is one here too.
    if (set.magnetInset <= set.magnetWidth / 2 + 0.95) return 'The magnet pockets run off the edge. Move them further in.';
    if (2 * set.magnetInset + set.magnetWidth + 1 > Math.min(set.width, set.height)) return 'The magnet pockets overlap. Move them closer to the edges or make the plate bigger.';
  }
  return '';
}
function run() {
  if (!picture) return;
  const wrong = problem();
  $('stl').disabled = $('png').disabled = true;
  if (wrong) { say(wrong, true); return; }
  if (busy) { again = true; return; }
  busy = true; say('Working…');
  const { img, W, H } = frame(), i = set.magnetInset, { radius, depth } = magnetPocket();
  const options = {
    colours: set.colours, filaments: set.inks.filter(f => f.on).map(({ id, hex }) => ({ id, hex })), overrides, order,
    smoothing: set.smoothing, minimum: set.minimum, speck: set.speck, width: set.width, height: set.height,
    thickness: onLayer(set.thickness, 2), step: onLayer(set.step),
    pockets: set.magnets ? [[i, i], [set.width - i, i], [i, set.height - i], [set.width - i, set.height - i]].map(p => [...p, radius]) : [],
    pocketDepth: set.magnets ? depth : 0,
    keepDrawn: true,
  };
  const imageKey = [pictureId, set.fit, set.zoom, set.panX, set.panY, set.behind, set.width, set.height].join();
  worker.postMessage({ id: ++sent, img, W, H, imageKey, options }, [img.buffer]);
}
const later = () => { clearTimeout(timer); timer = setTimeout(run, 180); };

function finish(out) {
  result = { ...out, width: set.width, height: set.height, layer: set.layer, levels: out.levels.map(l => ({ ...l, ...inkOf(l.filament), from: l.from })) };
  viewer?.show([{ ...result, size: [set.width, set.height], shift: [0, 0, 0] }]);
  const f = $('flat'), g = f.getContext('2d'), px = new ImageData(out.W, out.H);
  const rgb = result.levels.map(l => [1, 3, 5].map(k => parseInt(l.hex.slice(k, k + 2), 16)));
  out.map.forEach((l, i) => { px.data.set(rgb[l], i * 4); px.data[i * 4 + 3] = 255; });
  f.width = out.W; f.height = out.H; g.putImageData(px, 0, 0);

  const choices = id => set.inks.filter(k => k.on).map(k => `<option value="${k.id}"${k.id === id ? ' selected' : ''}></option>`).join('');
  $('matches').innerHTML = out.colours.map((c, i) => `<li class="pick"><span class="sw" style="background:${c.hex}"></span><span class="small">${Math.max(1, Math.round(c.share * 100))}%</span>
    <select id="match${i}" data-match="${c.hex}" aria-label="Filament for this colour">${choices(c.filament)}</select></li>`).join('');
  $('levels').innerHTML = result.levels.map((l, i) => `<li class="level"><span class="sw" style="background:${l.hex}"></span><span><b></b><br><span class="small">${i ? `Change at ${number(l.from)} mm, after layer ${Math.round(l.from / set.layer)}` : 'Start with this'}</span></span>
    <button class="plain" id="up${i}" data-move="${i},-1" aria-label="Print earlier"${i ? '' : ' disabled'}>↑</button><button class="plain" id="down${i}" data-move="${i},1" aria-label="Print later"${i < result.levels.length - 1 ? '' : ' disabled'}>↓</button></li>`).join('');
  document.querySelectorAll('#matches option').forEach(o => { o.textContent = inkOf(o.value).name; });
  document.querySelectorAll('#levels b').forEach((b, i) => { b.textContent = result.levels[i].name; });
  $('rematch').hidden = !Object.keys(overrides).length; $('reorder').hidden = !order.length;
  const top = result.levels[result.levels.length - 1].to, swaps = result.levels.length - 1;
  const sound = isSound(out);
  say(sound ? `Ready: ${swaps} filament change${swaps === 1 ? '' : 's'}` : 'This plate has gaps in it. Try more smoothing, or a slightly different size.', !sound);
  $('facts').textContent = `${number(set.width)} × ${number(set.height)} × ${number(top)} mm, ${Math.round(out.volume / 1000)} cm³ if solid`;
  $('stl').disabled = !sound; $('png').disabled = !viewer;
}

// ---------- saving ----------
function save(blob, ending) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: pictureName + ending });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('stl').onclick = () => {
  const p = result.positions, n = p.length / 9, out = new DataView(new ArrayBuffer(84 + n * 50));
  out.setUint32(80, n, true);
  for (let t = 0; t < n; t++) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.subarray(t * 9, t * 9 + 9), o = 84 + t * 50;
    const [ux, uy, uz, vx, vy, vz] = [bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az];
    const m = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], len = Math.hypot(...m) || 1;
    m.forEach((v, i) => out.setFloat32(o + i * 4, v / len, true));
    for (let i = 0; i < 9; i++) out.setFloat32(o + 12 + i * 4, p[t * 9 + i], true);
  }
  save(new Blob([out], { type: 'model/stl' }), '.stl');
};
$('png').onclick = async () => save(await viewer.picture(), '-render.png');
$('copy').onclick = async () => {
  if (!result) return;
  const text = result.levels.map((l, i) => i ? `Change to ${l.name} at ${number(l.from)} mm (after layer ${Math.round(l.from / set.layer)})` : `Start with ${l.name}, ${number(set.layer)} mm layers`).join('\n');
  try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Copying was blocked'; }
  setTimeout(() => { $('copy').textContent = 'Copy filament changes'; }, 1800);
};

// ---------- pictures ----------
const { isPicture, open: openPicture } = makePictureFiles();
let coming = 0;
async function open(source, label = source?.name || 'Pasted image', name = (source?.name || 'pasted image').replace(/\.[^.]+$/, '')) { // a file, or the text of an SVG
  if (!source) return;
  const mine = ++coming, { canvas, note, message } = await openPicture(source).catch(e => e);
  if (mine !== coming) return; // another picture was chosen meanwhile
  // What is wrong goes beside the button, as the last picture is still there and ready.
  $('told').textContent = canvas ? note && `${label} ${note}` : message; $('told').className = canvas ? 'small' : 'bad';
  if (canvas) { $('name').textContent = label; use(canvas, name); }
}
function use(canvas, name) {
  picture = canvas; pictureName = name; pictureId++; overrides = {}; order = [];
  Object.assign(set, PER_IMAGE); drawPicture(); fillIn(); run();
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
  const chosen = await gallery.choose({ width: set.width, height: set.height, space: 'this plate', picked: $('name').textContent, from: e.target });
  if (chosen) open(chosen.svg, chosen.label, chosen.name);
};
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); open(e.dataTransfer.files[0]); });
addEventListener('paste', e => { const f = [...e.clipboardData.files].find(isPicture); if (f) { e.preventDefault(); open(f); } });

// ---------- controls ----------
const FIELDS = Object.keys(DEFAULTS).filter(k => !['inks', 'panX', 'panY'].includes(k));
function fillIn() {
  $('colours').innerHTML = '<option value="0">Fewest that work</option>' + Array.from({ length: Math.min(8, set.inks.filter(f => f.on).length) }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
  for (const id of FIELDS) $(id).type === 'checkbox' ? $(id).checked = set[id] : $(id).value = set[id];
  notes(); inks(); drawBox();
}
function notes() {
  const t = onLayer(set.thickness, 2), s = onLayer(set.step);
  $('snapped').textContent = Number.isFinite(t + s) ? `Prints as ${number(t)} mm plus ${number(s)} mm per colour, so every filament change lands exactly between two layers. Use the same height for your first layer.` : '';
}
function inks() {
  $('inks').innerHTML = set.inks.map((f, i) => `<li class="ink"><input type="checkbox" id="on${i}" data-ink="${i}" data-key="on" aria-label="Available"${f.on ? ' checked' : ''}><input type="color" id="hex${i}" data-ink="${i}" data-key="hex" aria-label="Colour" value="${f.hex}"><input type="text" id="ink${i}" data-ink="${i}" data-key="name" aria-label="Name"><button class="plain" data-drop="${i}" aria-label="Remove this filament">×</button></li>`).join('');
  set.inks.forEach((f, i) => { $('ink' + i).value = f.name; });
  $('add').disabled = set.inks.length >= 16;
}
const keep = () => { try { localStorage.setItem(STORE, JSON.stringify(set)); } catch {} };
document.querySelector('.side').addEventListener('input', e => {
  const t = e.target;
  if (FIELDS.includes(t.id)) {
    set[t.id] = t.type === 'checkbox' ? t.checked : t.type === 'number' || t.type === 'range' || t.id === 'colours' ? t.valueAsNumber ?? Number(t.value) : t.value;
    if (t.id === 'colours') { set.colours = Number(t.value); overrides = {}; order = []; }
    if (['fit', 'zoom', 'behind', 'width', 'height'].includes(t.id)) overrides = {};
    notes(); drawBox();
  } else if (t.dataset.match) overrides[t.dataset.match] = t.value;
  else if (t.dataset.ink) {
    set.inks[t.dataset.ink][t.dataset.key] = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.key === 'on') { overrides = {}; order = []; set.colours = 0; fillIn(); }
  } else return;
  keep(); later();
});
document.addEventListener('click', e => {
  const m = e.target.closest('[data-move]'), d = e.target.closest('[data-drop]');
  if (m && result) {
    const [i, by] = m.dataset.move.split(',').map(Number), ids = result.levels.map(l => l.filament);
    [ids[i], ids[i + by]] = [ids[i + by], ids[i]]; order = ids; run();
  }
  if (d && set.inks.length > 1) { set.inks.splice(d.dataset.drop, 1); overrides = {}; order = []; set.colours = 0; fillIn(); keep(); later(); }
});
$('add').onclick = () => { set.inks.push({ id: 'f' + Date.now(), name: 'New filament', hex: '#c8372d', on: true }); fillIn(); keep(); later(); };
$('rematch').onclick = () => { overrides = {}; run(); };
$('reorder').onclick = () => { order = []; run(); };
$('reset').onclick = () => { set = copy(DEFAULTS); overrides = {}; order = []; fillIn(); keep(); run(); };
$('front').onclick = () => viewer?.look(0, 0);
$('angle').onclick = () => viewer?.look(-0.5, -0.45);
viewer?.look(-0.3, -0.3);
use(sample(), 'sample');
}
