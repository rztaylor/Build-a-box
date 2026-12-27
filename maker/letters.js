// Draws text with the computer's own fonts, for the lid and for faceplates, and measures
// it. What the text says and whether it fits are decided elsewhere. Only fonts that this
// computer has are offered, since none are fetched.
//
// It gives:
//   fonts    the names of those fonts
//   write    turns text into letters: a map of ones and zeros, bottom row first and trimmed
//            to the ink, so that it can be centred by its edges. `W` and `H` are the size of
//            the map and `mm` that of one dot, `width` and `height` the size of the ink in
//            mm. Nothing if there is nothing to print. The text is an object with its `words`,
//            `font`, `bold` and `size`, which is the height of a capital in mm, and `eachWay` if
//            each line is to run the way that its first letter does, not always from the
//            left. The second value is the most dots to a mm
//   picture  the letters as a canvas, in one colour, and see-through round them
function makeLetters() {
  const canvas = () => { const c = document.createElement('canvas'); return [c, c.getContext('2d', { willReadFrequently: true })]; };
  const fonts = ['American Typewriter', 'Arial', 'Arial Black', 'Arial Rounded MT Bold', 'Avenir Next', 'Baskerville', 'Bradley Hand', 'Brush Script MT', 'Chalkboard SE', 'Comic Sans MS', 'Cooper Black', 'Copperplate', 'Courier New', 'Didot', 'Futura', 'Georgia', 'Gill Sans', 'Helvetica Neue', 'Impact', 'Marker Felt', 'Optima', 'Palatino', 'Papyrus', 'Rockwell', 'Segoe Print', 'Segoe UI', 'Snell Roundhand', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'].filter(name => {
    const [, g] = canvas(), width = font => { g.font = '72px ' + font; return g.measureText('Wimgl 0129').width; };
    return ['monospace', 'serif'].some(other => width(`"${name}", ${other}`) !== width(other));
  });
  const LEFTWARD = /^\P{L}*(?=\p{L})[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/u; // the first letter is Hebrew, Arabic or the like
  const MOST = 8, written = new Map(); // the last few, as the same text is asked for again and again
  function write(text, dots = 10) {
    const key = JSON.stringify([text, dots]), letters = written.has(key) ? written.get(key) : draw(text, dots);
    written.delete(key); written.set(key, letters);
    if (written.size > MOST) written.delete(written.keys().next().value);
    return letters;
  }
  function draw(text, dots) {
    if (!text || !(text.size > 0 && text.size < Infinity) || !(dots > 0)) return null;
    const [c, g] = canvas(), lines = text.words.split('\n');
    const pick = px => { g.font = `${text.bold ? 700 : 400} ${px}px ${text.font === 'sans-serif' ? '' : `"${text.font}", `}sans-serif`; };
    pick(100);
    const em = text.size / (g.measureText('H').actualBoundingBoxAscent / 100); // the size is the height of a capital
    const wide = em * (Math.max(...lines.map(l => g.measureText(l).width)) / 100 + 2), high = em * (lines.length * 1.25 + 2); // room for swashes
    const perMm = Math.min(dots, 3000 / Math.max(wide, high)), W = c.width = Math.ceil(wide * perMm), H = c.height = Math.ceil(high * perMm);
    pick(em * perMm); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    lines.forEach((l, i) => { g.direction = text.eachWay && LEFTWARD.test(l) ? 'rtl' : 'ltr'; g.fillText(l, W / 2, em * perMm * (i * 1.25 + 2)); });
    const { data } = g.getImageData(0, 0, W, H);
    let [x0, y0, x1, y1] = [W, H, -1, -1];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 127) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = y; }
    if (x1 < 0) return null;
    const edge = 2, w = x1 - x0 + 1 + 2 * edge, h = y1 - y0 + 1 + 2 * edge, map = new Uint8Array(w * h);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (data[(y * W + x) * 4 + 3] > 127) map[(h - 1 - edge - (y - y0)) * w + x - x0 + edge] = 1;
    return { map, W: w, H: h, mm: 1 / perMm, width: (x1 - x0 + 1) / perMm, height: (y1 - y0 + 1) / perMm };
  }
  function picture({ map, W, H }, hex) {
    const [c, g] = canvas(), dots = new ImageData(W, H), colour = [...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), 255];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map[(H - 1 - y) * W + x]) dots.data.set(colour, (y * W + x) * 4);
    c.width = W; c.height = H; g.putImageData(dots, 0, 0);
    return c;
  }
  return { fonts, write, picture };
}
