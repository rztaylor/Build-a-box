// Which part of a picture is printed: the box on it that is dragged, resized or moved by keyboard.
function pageCrop({ opening, face, $, state, fillIn }, page) {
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
    $('zoom').value = face().zoom; drawBox(); page.library.keep(); page.later();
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
    const space = state.side === 'lid' ? 'space on the lid' : 'opening', why = Math.abs(shape - 1) < 0.01 ? `The image is the same shape as the ${space}.` : `The image is ${shape > 1 ? 'wider' : 'taller'} than the ${space}.`;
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
    $('recrop').onclick = () => { Object.assign(face(), { zoom: 1, panX: 0.5, panY: 0.5 }); fillIn(); page.library.keep(); page.later(); };
  }

  return { drawBox, drawPicture };
}
