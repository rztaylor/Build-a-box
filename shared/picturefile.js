// Opens a picture, from a file or from the text of an SVG, as a canvas both pages can
// use, or says in words why it cannot be used. An SVG is only ever drawn as the browser
// draws an image, where nothing in it can run and nothing outside it is fetched. It is
// never put on the page, not even to measure it.
const MOST_SIDE = 4000; // pixels: a bigger picture is made smaller, and a design holds none that is wider or higher

function makePictureFiles() {
  const LEAST_SVG = 2400; // pixels along the longer side, as lines drawn smaller than that would show steps
  const NS = 'http://www.w3.org/2000/svg', TYPE = 'image/svg+xml';
  const isSvg = file => /^image\//.test(file.type) ? file.type.startsWith(TYPE) : /\.svgz?$/i.test(file.name || ''); // some computers give an SVG no type, or that of a text
  const isPicture = file => file.type.startsWith('image/') || isSvg(file);
  const refusal = why => Object.assign(new Error(why), { why });

  // `said` is the size that the picture is known to have. If the browser finds another,
  // it is not unfolded.
  async function load(url, said) {
    const img = new Image();
    await new Promise((done, fail) => { img.onload = done; img.onerror = () => fail(new Error('The browser cannot open the picture')); img.src = url; });
    const size = [img.naturalWidth, img.naturalHeight].join();
    if (said && size !== [said.width, said.height].join() && size !== [said.height, said.width].join()) throw new Error('The picture is not the size it says it is'); // the other way round, for a photo with a note that it was taken on its side
    await img.decode();
    return img;
  }
  const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
  // How many pixels to draw a picture with, at least `least` along its longer side.
  function pixels(w, h, least = 0) {
    const most = Math.max(w, h), big = Math.min(MOST_SIDE / most, Math.max(1, least / most));
    return [w, h].map(v => Math.max(1, Math.round(v * big)));
  }
  function draw(img, [width, height]) {
    const canvas = canvasOf(width, height);
    canvas.getContext('2d').drawImage(img, 0, 0, width, height);
    return canvas;
  }
  // Looks at a copy, a band at a time, since most pictures have something at the top.
  function isEmpty(canvas) {
    const band = canvasOf(canvas.width, Math.min(256, canvas.height)), g = band.getContext('2d', { willReadFrequently: true });
    for (let y = 0; y < canvas.height; y += band.height) {
      g.clearRect(0, 0, band.width, band.height); g.drawImage(canvas, 0, -y);
      if (g.getImageData(0, 0, band.width, band.height).data.some((v, i) => i % 4 === 3 && v)) return false;
    }
    return true;
  }

  // ---------- reading an SVG ----------
  // As text, in the encoding that it names.
  async function textOf(file) {
    const bytes = new Uint8Array(await file.arrayBuffer()), start = String.fromCharCode(...bytes.subarray(0, 200));
    if (start.startsWith('\x1f\x8b')) throw refusal('That SVG is compressed. Save it as a plain SVG, not as SVGZ.');
    const named = /^<\?xml[^>]*encoding\s*=\s*["']([^"']+)/.exec(start)?.[1] || 'utf-8';
    const encoding = start.startsWith('\xff\xfe') ? 'utf-16le' : start.startsWith('\xfe\xff') ? 'utf-16be' : /^utf-?16/i.test(named) ? 'utf-8' : named; // one that can be read this far is not UTF-16
    try { return new TextDecoder(encoding).decode(bytes); } catch { return new TextDecoder().decode(bytes); }
  }
  // As a document of its own, which loads and runs nothing.
  function parse(text) {
    const doc = new DOMParser().parseFromString(text, TYPE), wrong = doc.querySelector('parsererror'), root = doc.documentElement;
    if (wrong) {
      const line = /line(?: number)? (\d+)/i.exec(wrong.textContent)?.[1];
      throw refusal(`That SVG is damaged or incomplete. It cannot be read ${line ? `past line ${line}` : 'to the end'}.`);
    }
    if (root.localName !== 'svg') throw refusal('That file is named as an SVG, but there is no SVG in it.');
    if (root.namespaceURI !== NS) throw refusal(`That SVG does not say that it is one. Its first tag needs xmlns="${NS}".`);
    return doc;
  }
  // Takes the addresses of anything outside it off its elements, as some browsers draw a
  // sign for a missing picture in its place. Says whether it needs anything that is not
  // in it, a font or a style sheet included. A link to click on is nothing to draw.
  function closeOff(doc) {
    const isOutside = v => !/^\s*(#|data:|$)/i.test(v), inStyle = v => /url\((?!\s*["']?\s*(?:#|data:))|@import/i.test(v.replace(/@namespace[^;]*;/gi, ''));
    let more = [...doc.childNodes].some(n => n.target === 'xml-stylesheet' && isOutside(/href\s*=\s*["']([^"']*)/.exec(n.data)?.[1] || ''));
    for (const el of doc.querySelectorAll('*')) {
      if (['a', 'script'].includes(el.localName)) continue;
      if (el.localName === 'style' && inStyle(el.textContent)) more = true;
      for (const a of [...el.attributes]) {
        const address = ['href', 'src'].includes(a.localName);
        if (address ? isOutside(a.value) : inStyle(a.value)) { more = true; if (address) el.removeAttributeNode(a); }
      }
    }
    return more;
  }

  // ---------- the size of an SVG ----------
  const UNITS = { '': 1, px: 1, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, q: 96 / 101.6, pt: 4 / 3, pc: 16, em: 16, rem: 16, ex: 8, ch: 8 };
  // A length in pixels, or 0 if there is none to go by. A percentage is one of the page
  // it would be on, so it says nothing here.
  function lengthOf(text) {
    const [, number, unit = ''] = /^\s*\+?([\d.]+(?:e[+-]?\d+)?)([a-z]*)\s*$/i.exec(text || '') || [], v = number * UNITS[unit.toLowerCase()];
    return v > 0 && v < Infinity ? v : 0;
  }
  // The size that it states, and the part of the drawing to show in it. None if it
  // does not say.
  function statedSize(root) {
    const [w, h] = ['width', 'height'].map(side => lengthOf(root.style[side] || root.getAttribute(side)));
    const box = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number), [, , across, down] = box;
    const boxed = box.length === 4 && box.every(Number.isFinite) && across > 0 && down > 0;
    if (w && h) return { w, h, box: boxed ? box : [0, 0, w, h] };
    return boxed ? { w: w || (h || down) * across / down, h: h || (w || across) * down / across, box } : null;
  }
  // Its style may give it a size too, so the one to use goes there as well.
  function resize(svg, w, h) {
    for (const [side, v] of [['width', w], ['height', h]]) {
      svg.setAttribute(side, v); svg.style.setProperty(side, v + 'px', 'important');
      svg.style.setProperty('min-' + side, '0', 'important'); svg.style.setProperty('max-' + side, 'none', 'important');
    }
  }
  // As an image. The doctype is left out: what it defines is filled in by now, and the
  // rest is only the address of a file outside. It is in a data URL, because Chromium and
  // WebKit let nobody read the pixels of one with a foreignObject from a blob.
  async function imageOf(doc) {
    const write = new XMLSerializer(), text = [...doc.childNodes].filter(n => n.nodeType !== Node.DOCUMENT_TYPE_NODE).map(n => write.serializeToString(n)).join('');
    return load(await new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => fail(r.error); r.readAsDataURL(new Blob([text], { type: TYPE })); }));
  }

  // Finds how far the drawing reaches in an SVG that does not say, by drawing it and
  // looking where there is anything. So lines, letters, effects and what is hidden all
  // count as they are seen. The SVG is put inside another one, whose view can be moved
  // over it. That one is the document from then on.
  async function measuredSize(doc) {
    const N = 1024, g = canvasOf(N, N).getContext('2d', { willReadFrequently: true });
    const root = doc.documentElement, outer = doc.createElementNS(NS, 'svg'), relative = /\d%/.test(new XMLSerializer().serializeToString(root));
    // The style sheet of the SVG counts for this one too. What the drawing inherits from
    // it, such as a colour, is right. What changes the whole of it would be done twice.
    for (const name of ['background', 'border', 'transform', 'translate', 'rotate', 'scale', 'filter', 'clip-path', 'mask']) outer.style.setProperty(name, 'none', 'important');
    outer.style.setProperty('opacity', 1, 'important');
    for (const name of ['margin', 'padding']) outer.style.setProperty(name, 0, 'important');
    doc.replaceChild(outer, root); outer.append(root);
    for (const name of ['x', 'y', 'viewBox']) root.removeAttribute(name); // a view of no size would hide it all
    root.style.setProperty('overflow', 'visible', 'important');
    outer.setAttribute('preserveAspectRatio', 'none'); resize(outer, N, N);
    // The left, top, right and bottom edge of what is seen through a view, and the
    // size of a pixel, within which the true edges are. Nothing if it is empty.
    async function seen([x, y, w, h]) {
      outer.setAttribute('viewBox', [x, y, w, h].join(' '));
      const img = await imageOf(doc);
      g.clearRect(0, 0, N, N); g.drawImage(img, 0, 0, N, N);
      const { data } = g.getImageData(0, 0, N, N);
      let [left, top, right, bottom] = [N, N, 0, 0];
      for (let i = 3, at = 0; i < data.length; i += 4, at++) if (data[i]) {
        const across = at % N, down = at / N | 0;
        left = Math.min(left, across); right = Math.max(right, across + 1); top = Math.min(top, down); bottom = down + 1;
      }
      return right ? { edges: [x + left * w / N, y + top * h / N, x + right * w / N, y + bottom * h / N], pixel: [w / N, h / N] } : null;
    }
    // Looks from close by and from ever further away, as a far view misses what is
    // small and a near one what is far off. Then closes in on all of that.
    async function reach() {
      const views = [];
      for (let s = 16; s < 2e6; s *= 4) { const found = await seen([-s, -s, 2 * s, 2 * s]); if (found) views.push(found.edges); }
      if (!views.length) return null;
      let edges = [0, 1, 2, 3].map(i => Math[i < 2 ? 'min' : 'max'](...views.map(v => v[i]))), pixel;
      for (let i = 0, filled = false; i < 6 && !filled; i++) {
        const w = edges[2] - edges[0], h = edges[3] - edges[1], found = await seen([edges[0] - w / 100, edges[1] - h / 100, w * 1.02, h * 1.02]);
        if (!found) break;
        ({ edges, pixel } = found); filled = edges[2] - edges[0] > w * 0.9 && edges[3] - edges[1] > h * 0.9;
      }
      return pixel ? edges.map((edge, i) => roundest(edge, pixel[i % 2] * (i < 2 ? 1 : -1))) : null;
    }
    // Percentages are of a page that is not there. One as big as the drawing takes a few
    // steps to find, as those parts then move. If it only grows, or everything is in
    // percentages, they are of a page like the sample picture.
    const page = async (w, h) => { resize(root, w, h); return reach(); };
    let edges = await page(1, 1);
    if (edges && relative) {
      let [w, h] = [1, 1], settled = false;
      for (let i = 0; i < 8 && !settled; i++) {
        const [right, bottom] = [edges[2], edges[3]].map(v => Math.max(1, v));
        settled = Math.abs(right / w - 1) < 0.04 && Math.abs(bottom / h - 1) < 0.04;
        if (!settled) { [w, h] = [right, bottom]; edges = await page(w, h); }
      }
      if (!settled || w === 1 && h === 1) edges = await page(1600, 1000);
    }
    outer.style.background = root.style.background || root.style.backgroundColor; // it only shows on the outer one. If there is none here, that of the style sheet does
    return edges && { w: edges[2] - edges[0], h: edges[3] - edges[1], box: [edges[0], edges[1], edges[2] - edges[0], edges[3] - edges[1]] };
  }
  // The number with the fewest digits that is no further inwards than a pixel. Most
  // drawings end on one, and a sliver of nothing along the edge would be printed.
  function roundest(edge, inwards) {
    const [low, high] = [edge - inwards / 4, edge + inwards].sort((a, b) => a - b);
    for (let unit = 1e6; unit > 1e-9; unit /= 10) { const v = Math.round((low + high) / 2 / unit) * unit; if (v >= low && v <= high) return Number(v.toPrecision(12)); }
    return edge;
  }

  // ---------- opening ----------
  async function fromSvg(text) {
    const doc = parse(text), more = closeOff(doc), size = statedSize(doc.documentElement) || await measuredSize(doc);
    const nothing = () => refusal(more ? 'That SVG needs pictures or other files that are not in it, and they are never fetched. Without them there is nothing to see. Save it with everything in it.' : 'There is nothing to see in that SVG, so there is nothing to print.');
    if (!size) throw nothing();
    const { w, h, box } = size, at = pixels(w, h, LEAST_SVG), svg = doc.documentElement;
    svg.setAttribute('viewBox', box.join(' '));
    // An image is a whole number of pixels, which is another shape if it is small. If the
    // drawing is to fill it, it is stretched to it, and back again on the canvas. Otherwise
    // it would leave a strip along the edges, or be out of shape itself.
    const fills = Math.abs(w / h * box[3] / box[2] - 1) < 0.005, exact = Number.isInteger(w) && Number.isInteger(h);
    if (fills) svg.setAttribute('preserveAspectRatio', 'none');
    resize(svg, ...Math.max(w, h) > MOST_SIDE || !fills && !exact ? at : [w, h].map(v => Math.max(1, Math.round(v))));
    const canvas = draw(await imageOf(doc), at);
    if (isEmpty(canvas)) throw nothing();
    return { canvas, note: more ? 'needs pictures, fonts or other files that are not in it. They are never fetched, so parts of it may be missing or look different.' : '' };
  }
  async function fromImage(file, said) {
    const url = URL.createObjectURL(file);
    try { const img = await load(url, said); return { canvas: draw(img, pixels(img.naturalWidth, img.naturalHeight)), note: '' }; } finally { URL.revokeObjectURL(url); }
  }
  // Opens a picture file, or the text of an SVG. Gives its `canvas` and a `note`, the
  // end of a sentence that starts with its name, if there is something to know about
  // it. If it cannot be used, the error's message is the reason, for the page to show.
  async function open(source, said) {
    const svg = typeof source === 'string' || isSvg(source);
    try { return await (svg ? fromSvg(typeof source === 'string' ? source : await textOf(source)) : fromImage(source, said)); } catch (e) {
      throw e.why ? e : refusal(svg ? 'This browser cannot draw that SVG. Save it as a PNG and use that instead.' : 'That file is not an image this browser can open. Try a PNG, JPEG or SVG.');
    }
  }
  return { isPicture, open };
}
