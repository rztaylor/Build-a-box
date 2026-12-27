// What has been made: the list of parts, how much filament they take, and the files to save them in.
function pageResults({
  isText, state, inkOf, plated, faces, measures, preview, say, FACES, $, viewer,
}, page) {
  // What the file of a faceplate begins with: the name of its picture, or its text.
  const fileFor = f => isText(f) ? [...f.plateText.trim().replace(/[\s\\/:*?"<>|.]+/g, '-')].slice(0, 40).join('') || 'plain' : f.name;
  // The list of parts, from what was last made and the colours chosen since.
  function listParts() {
    if (!state.made) return;
    const { parts: meshes, box } = state.made, hex = (inkOf(state.set.boxInk) || state.set.inks[0]).hex;
    const plates = Object.fromEntries(plated(box.walls).map(s => [s, { name: fileFor(faces[s]), mesh: faces[s].result, text: isText(faces[s]) }]));
    state.PARTS = describeParts({ box, meshes, plates, picture: box.lidPicture && faces.lid.result.levels, colours: { box: hex, lid: (inkOf(state.set.lidInk) || { hex }).hex }, layer: state.set.layer, sizes: measures });
    preview.use(state.PARTS);
  }
  function report() { // what the status line and the list of sections say about them
    const { parts, box } = state.made, sides = plated(box.walls), gaps = wordsForGaps(state.PARTS);
    const inside = (key, one) => { const those = state.PARTS.filter(p => p.key.startsWith(key)), many = those.reduce((n, p) => n + p.at.length, 0); return many ? `, ${grams(those.reduce((v, p) => v + p.mesh.volume * p.at.length, 0))} g for the ${one}${many > 1 ? 's' : ''}` : ''; };
    page.summaries();
    say(gaps || (FACES.some(s => faces[s].coming) ? page.ARRIVING : 'Ready to print'), !!gaps);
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

  return { save, stl, listParts, report };
}
