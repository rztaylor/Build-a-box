// Turns the canvas of a picture into bytes that can be kept, and those back into exactly
// the same picture. The original file is never kept: a photo can hold where and when it
// was taken, which would travel with a design passed to someone else. Opening the file is
// done in shared/picturefile.js. What may be kept, and whether it is sound, is decided
// in designs.js.
//
//   barePng   from makeDesigns: a PNG without anything but the picture
function makePictures({ barePng }) {
  const { isPicture, open } = makePictureFiles();
  const kept = new WeakMap(); // the bytes of each canvas that has been turned into them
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
    const { canvas } = await open(new Blob([bytes], { type }), { width, height });
    if (type === 'image/png') { kept.set(canvas, bytes); return canvas; }
    return again(canvas);
  }
  const again = async canvas => fromBytes({ type: 'image/png', bytes: await bytesOf(canvas), width: canvas.width, height: canvas.height });
  return {
    isPicture, bytesOf, fromBytes,
    fromFile: async file => { const { canvas, note } = await open(file); return { canvas: await again(canvas), note }; },
    same: (a, b) => { const [p, q] = [kept.get(a), kept.get(b)]; return !!p && !!q && p.length === q.length && p.every((v, i) => v === q[i]); },
  };
}
