// The styles of the walls: a little picture of each to choose from, and giving one to a wall.
function pageWalls({
  $, STYLES, state, inkOf, wording, faces, isText, letters, patternHeight, lend, run, offered,
  SIDES,
}, page) {
  // Little pictures of each style, lit from the top left like the preview.
  let drawn = '';
  // The style in use, shown even while the gallery is folded away.
  function now() { $('styleName').textContent = STYLES[state.set.walls[state.wall]]; $('styleNow').getContext('2d').drawImage($('gallery').querySelector(`[data-style=${state.set.walls[state.wall]}] canvas`), 0, 0); }
  function drawGallery() {
    const hex = (inkOf(state.set.boxInk) || state.set.inks[0]).hex, W = 156, H = 104, perMm = 4, key = hex + state.set.patternSwap;
    if (!$('gallery').children.length) $('gallery').innerHTML = Object.entries(STYLES).map(([id, name]) => `<button data-style="${id}" aria-labelledby="style-${id}"><canvas width="${W}" height="${H}"></canvas><span id="style-${id}">${name}</span><span class="needs" id="needs-${id}"></span></button>`).join('');
    for (const b of $('gallery').children) b.setAttribute('aria-pressed', b.dataset.style === state.set.walls[state.wall]);
    for (const b of document.querySelectorAll('[data-wall]')) b.setAttribute('aria-pressed', b.dataset.wall === state.wall);
    const canvasOf = id => $('gallery').querySelector(`[data-style=${id}] canvas`).getContext('2d');
    const text = wording(state.wall), picture = faces[state.wall].picture || faces[state.side].picture, g = canvasOf('plate');
    g.fillStyle = hex; g.fillRect(0, 0, W, H);
    if (isText(faces[state.wall])) {
      g.fillStyle = (inkOf(faces[state.wall].plateGround) || state.set.inks[0]).hex; g.fillRect(12, 12, W - 24, H - 24);
      if (text) { const s = Math.min((W - 36) / text.W, (H - 36) / text.H), [w, h] = [text.W * s, text.H * s]; g.drawImage(letters.picture(text, (inkOf(faces[state.wall].plateInk) || state.set.inks[0]).hex), (W - w) / 2, (H - h) / 2, w, h); }
    } else if (picture) { const s = Math.max((W - 24) / picture.width, (H - 24) / picture.height); g.drawImage(picture, picture.width / 2 - (W - 24) / 2 / s, picture.height / 2 - (H - 24) / 2 / s, (W - 24) / s, (H - 24) / s, 12, 12, W - 24, H - 24); }
    if (key === drawn) { now(); return; }
    drawn = key;
    const rgb = [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16)), [w, h] = [W / perMm, H / perMm];
    for (const id in STYLES) {
      if (id === 'plate') continue;
      const at = id === 'plain' ? () => 0 : id === 'ribs' ? u => Math.min(1.2, Math.max(0, 2.4 - Math.abs(u - w / 2 - 6 * Math.round((u - w / 2) / 6)))) : patternHeight(id, { size: 10, line: 1.6, depth: 1.2, swap: state.set.patternSwap }, w, h, -4);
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
  function restyle(style, sides) {
    for (const s of sides) { state.set.walls[s] = style; if (style === 'plate') lend(s); }
    page.settle(state.wall); page.library.keep(); run();
  }
  $('everyWall').onclick = () => { if (offered($('everyWall'))) restyle(state.set.walls[state.wall], SIDES); };

  return { drawGallery, restyle };
}
