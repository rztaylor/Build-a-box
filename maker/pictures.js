// Turns picture files into canvases, and canvases into bytes that can be kept and turned
// back into exactly the same picture. The original file is never kept: a photo can hold
// where and when it was taken, which would travel with a design passed to someone else.
// What may be kept, and whether it is sound, is decided in designs.js.
//
//   MOST_SIDE, barePng   from makeDesigns: the most pixels wide or high that a picture
//             in a design may be, and a PNG without anything but the picture
function makePictures({ MOST_SIDE, barePng }) {
  const kept = new WeakMap(); // the bytes of each canvas that has been turned into them
  // Draws a picture file, no bigger than a design may hold. Fails if it is not one that
  // this browser can open. One from a design comes with the size that was found in it,
  // and is not unfolded if the browser finds another.
  async function draw(file, said) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      await new Promise((done, fail) => { img.onload = done; img.onerror = () => fail(new Error('The browser cannot open the picture')); img.src = url; });
      const size = [img.naturalWidth, img.naturalHeight].join();
      if (said && size !== [said.width, said.height].join() && size !== [said.height, said.width].join()) throw new Error('The picture is not the size it says it is'); // the other way round, for a photo with a note that it was taken on its side
      await img.decode();
      // An SVG without a size reports none, so draw it at a sensible one.
      const c = document.createElement('canvas'), w = img.naturalWidth || 1600, h = img.naturalHeight || 1000;
      const most = Math.max(w, h), big = Math.min(MOST_SIDE / most, file.type === 'image/svg+xml' ? Math.max(1, 2400 / most) : 1);
      c.width = Math.max(1, Math.round(w * big)); c.height = Math.max(1, Math.round(h * big));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }
  async function bytesOf(canvas) {
    if (!kept.has(canvas)) {
      const file = await new Promise(done => canvas.toBlob(done, 'image/png')), bytes = file && barePng(new Uint8Array(await file.arrayBuffer()));
      if (!bytes) throw new Error('The browser could not turn the picture into a file');
      kept.set(canvas, bytes);
    }
    return kept.get(canvas);
  }
  // The picture as those bytes give it. Drawing it again may differ in the faintest
  // way where it is see-through, so the bytes stay with it and are never made anew.
  async function fromBytes({ type, bytes, width, height }) {
    const canvas = await draw(new Blob([bytes], { type }), { width, height });
    if (type === 'image/png') { kept.set(canvas, bytes); return canvas; }
    return again(canvas);
  }
  const again = async canvas => fromBytes({ type: 'image/png', bytes: await bytesOf(canvas), width: canvas.width, height: canvas.height });
  return {
    bytesOf, fromBytes,
    fromFile: async file => again(await draw(file)),
    same: (a, b) => { const [p, q] = [kept.get(a), kept.get(b)]; return !!p && !!q && p.length === q.length && p.every((v, i) => v === q[i]); },
  };
}
