// How a picture comes to a faceplate or the lid: from a file, the gallery, the clipboard or by
// dropping it on the page, or lent from another face.
function pagePictures({
  $, state, plateNear, pictured, say, turnToFace, faces, pictures, isText, designs, face, FACES,
  PER_IMAGE, run, sample, opening,
}, page) {
  // A big one takes a moment, in which another face may be chosen. So it goes to the one
  // that was shown when it was chosen, unless something newer has come there meanwhile.
  const ARRIVING = 'Opening the picture…';
  async function open(source, label = source?.name || 'Pasted image', name = label.replace(/\.[^.]+$/, '')) { // a file, or the text of an SVG
    if (!source || $('editor').hidden) return;
    const onWalls = state.tab === 'walls' && state.side === 'lid', s = onWalls ? plateNear() : state.side; // what is dropped in Outer walls is not for the lid
    if (!s || !pictured().length) { say(`Give a wall a faceplate first, under Outer walls${onWalls ? '. To change the picture on the lid, open Lid' : state.set.lid ? ', or the lid a picture, under Lid' : ''}.`, true); return; }
    if (s !== state.side) { page.edit(s); turnToFace(s); }
    const f = faces[s], coming = f.coming = { label, from: f.plateFrom };
    named(); $('placed').textContent = ''; say(ARRIVING);
    const { canvas, note: more, message } = await pictures.fromFile(source).catch(e => e);
    if (f.coming !== coming) return; // another picture was chosen for this face, or another design opened
    f.coming = null;
    if (canvas) use(s, canvas, name, label, f.plateFrom !== coming.from && f.plateFrom); else { named(); say(message, true); }
    if (canvas && pictured().includes(s) && !isText(f)) $('placed').textContent = `The ${designs.placeOf(s)} now has ${label}.`;
    if (more) page.note(`${label} ${more}`);
  }
  const named = () => { $('name').textContent = face().coming ? `Opening ${face().coming.label}…` : face().label; };
  const newKey = was => (was && designs.isSample(was) ? 'sample-' : '') + Math.random().toString(36).slice(2);
  function use(s, canvas, name, label, from) { // the face shows it, unless `from` says otherwise, as when text was chosen meanwhile
    const twin = FACES.map(s => faces[s]).find(f => f.picture && pictures.same(f.picture, canvas)); // on another face already
    Object.assign(faces[s], PER_IMAGE, { picture: twin?.picture || canvas, name, label, id: twin?.id || newKey(), overrides: {}, shifts: [], order: [], ...from && { plateFrom: from } });
    if (s === state.side) page.edit(s); else page.drawGallery();
    page.library.keep(); run();
  }
  let drawnSample = null;
  const balloon = () => drawnSample ||= { picture: sample(), name: 'sample', label: 'Showing a sample picture', id: newKey('sample') };
  function lend(s) { // a new faceplate or lid starts with a picture already in use
    const f = faces[s], from = faces[state.side].picture ? faces[state.side] : FACES.map(k => faces[k]).find(k => k.picture);
    if (!f.picture) { const { picture, name, label, id } = from || balloon(); Object.assign(f, { picture, name, label, id }); }
  }
  $('file').onchange = e => { open(e.target.files[0]); e.target.value = ''; };
  const gallery = makePictureGallery();
  $('fromGallery').onclick = async e => {
    const chosen = await gallery.choose({ ...opening(), space: `the ${designs.placeOf(state.side)}`, picked: face().label, from: e.target });
    if (chosen) open(chosen.svg, chosen.label, chosen.name);
  };
  addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); });
  addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
  addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); open(e.dataTransfer.files[0]); });
  // Words copied from some programs come with a picture of them. In a field for words, those are what is wanted.
  addEventListener('paste', e => {
    if (e.target.matches?.('textarea, input[type=text], input[type=number]') && e.clipboardData.getData('text/plain')) return;
    const f = [...e.clipboardData.files].find(pictures.isPicture); if (f) { e.preventDefault(); open(f); }
  });

  return { ARRIVING, named, lend, newKey, balloon };
}
