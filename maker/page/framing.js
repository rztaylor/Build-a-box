// The picture or the text of each face as it goes to the engine: how much room there is for it, how it
// sits in there, and the filaments its text is made in.
function pageFraming({
  state, boxParts, boxOf, measures, faces, letters, designs, inkOf, plated, $, face,
}, page) {
  // The size of the picture there is room for on a face.
  const opening = (s = state.side) => { if (s === 'lid') return boxParts.pictureRoom(boxOf()); const z = measures(boxOf(), s); return { width: z.pictureWidth, height: z.pictureHeight }; };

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
    for (const [key, other] of designs.TEXT_INKS) if (!inkOf(f[key])?.on) f[key] = (designs.otherInk(null, state.set.inks, f[other]) || { id: f[key] }).id;
  }
  // Text on a faceplate must have filaments that are ticked. One that no longer is makes way
  // for the closest, which is said. `known` has the filaments there were until now. Where
  // there is no text, that waits until there is.
  function steady(known = state.set.inks) {
    const list = state.set.inks.filter(k => k.on).map(k => `<option value="${k.id}"></option>`).join('');
    for (const s of plated()) {
      const f = faces[s];
      if (isText(f) || f.plateText) for (const [key, other, part] of designs.TEXT_INKS) {
        const was = known.find(k => k.id === f[key]), now = !inkOf(f[key])?.on && designs.otherInk(was, state.set.inks, f[other]);
        if (now) page.loosen(() => { f[key] = now.id; }, designs.inkChanged(s, part, inkOf(f[key]) ? designs.notTicked(was) : designs.notHere(was), now));
      }
    }
    for (const [key] of designs.TEXT_INKS) {
      $(key).innerHTML = list; for (const o of $(key).options) o.textContent = inkOf(o.value).name;
      $(key).value = face()[key];
    }
  }

  return { opening, lettering, wording, frame, isText, sourceOf, steady, startInks };
}
