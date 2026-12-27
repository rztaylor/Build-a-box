// The built-in gallery of pictures: a dialog to choose one from, on any page. It is told
// the shape that is wanted and gives back a picture and its name. It knows nothing about
// what the picture is for. The pictures are in images/gallery, and scripts/gallery.mjs
// writes them into the script files there that this reads, as a page opened from disk may
// not read the pictures themselves. Those are only loaded when the gallery is opened. It
// looks as picturegallery.css says.

// The shapes the pictures come in, with how many times as wide as high each is, and the
// themes, which are also the folders they are in.
const GALLERY_SHAPES = { square: ['Nearly square', 1.12], wide: ['Wide', 1.6], tall: ['Tall', 0.625] };
const GALLERY_THEMES = { nature: 'Nature', retro: 'Retro and pop culture', abstract: 'Abstract and geometric', imagination: 'Imagination and scenery' };
// The shape that has to be cropped the least to fill a space of this size.
function galleryShape(width, height) {
  const off = shape => Math.abs(Math.log(width / height / GALLERY_SHAPES[shape][1]));
  return Object.keys(GALLERY_SHAPES).reduce((best, shape) => off(shape) < off(best) ? shape : best);
}

function makePictureGallery() {
  const FOLDER = '../images/gallery/'; // every page is one folder down
  const labelOf = name => `“${name}” from the gallery`;

  // ---------- the dialog ----------
  const dialog = Object.assign(document.createElement('dialog'), { className: 'picturegallery', innerHTML: `<div class="top">
      <h2 id="pictureGalleryTitle" tabindex="-1" autofocus>Choose a picture</h2><button data-close>Close</button><p id="pictureGalleryAdvice"></p>
      <div class="shapes" role="group" aria-label="Shape of the pictures">${Object.entries(GALLERY_SHAPES).map(([shape, [name]]) => `<button data-shape="${shape}">${name}</button>`).join('')}</div>
    </div><p class="state" role="status"></p><div class="shelves"></div><p id="pictureGalleryKeys" hidden>The arrow keys move between the pictures.</p>` });
  dialog.setAttribute('aria-labelledby', 'pictureGalleryTitle'); dialog.setAttribute('aria-describedby', 'pictureGalleryAdvice');
  const [title, close, advice, shapes, state, shelves] = ['h2', '[data-close]', '#pictureGalleryAdvice', '.shapes', '.state', '.shelves'].map(at => dialog.querySelector(at));
  close.onclick = () => finish();
  shapes.onclick = e => { const { shape } = e.target.dataset; if (shape) show(shape); };

  // ---------- the pictures ----------
  const loading = {};
  // The pictures of a shape, as [theme, name, SVG], or null if they are not there. A script
  // file can be read from disk.
  const load = shape => loading[shape] ||= new Promise(done => {
    const script = document.createElement('script');
    script.onload = script.onerror = () => { const all = globalThis.GALLERY?.[shape] || null; if (!all) delete loading[shape]; done(all); };
    script.src = `${FOLDER}${shape}.js`; document.head.append(script);
  });
  let asked = null, shown = '';
  function tileOf([, name, svg]) {
    const tile = document.createElement('button'), img = document.createElement('img'), text = document.createElement('span'), label = labelOf(name);
    Object.assign(img, { alt: '', draggable: false, decoding: 'async', src: `data:image/svg+xml,${encodeURIComponent(svg)}` }); text.textContent = name;
    tile.append(img, text); tile.setAttribute('aria-pressed', label === asked.picked);
    tile.onclick = () => finish({ name, label, svg });
    return tile;
  }
  async function show(shape) {
    shown = shape;
    for (const b of shapes.children) b.setAttribute('aria-pressed', b.dataset.shape === shape);
    shelves.replaceChildren(); state.textContent = 'Opening the gallery…';
    const all = await load(shape);
    if (shown !== shape || !asked) return; // another shape was chosen meanwhile, or the gallery closed
    state.textContent = all ? '' : 'The pictures are not there. They are in the folder images/gallery, which has to stay with the pages.';
    if (!all) return;
    shelves.dataset.shape = shape; shelves.innerHTML = Object.entries(GALLERY_THEMES).map(([theme, name]) => `<section><h3 id="pictureGallery-${theme}">${name}</h3><div class="shelf" data-theme="${theme}" role="group" aria-labelledby="pictureGallery-${theme}" aria-describedby="pictureGalleryKeys"></div></section>`).join('');
    for (const shelf of shelves.querySelectorAll('.shelf')) {
      shelf.append(...all.filter(([theme]) => theme === shelf.dataset.theme).map(tileOf));
      reach(shelf.querySelector('[aria-pressed=true]') || shelf.firstChild);
    }
    shelves.scrollTop = 0;
    if (document.activeElement === title) (shelves.querySelector('[aria-pressed=true]') || shelves.querySelector('button')).focus();
  }

  // ---------- the keyboard ----------
  // The Tab key stops once in each theme, at the picture that was reached there last, and
  // the arrow keys go through them all.
  function reach(tile) { if (tile) for (const t of tile.parentElement.children) t.tabIndex = t === tile ? 0 : -1; }
  shelves.addEventListener('focusin', e => reach(e.target.closest('button')));
  shelves.addEventListener('keydown', e => {
    const all = [...shelves.querySelectorAll('button')], i = all.indexOf(e.target), at = all[i]?.getBoundingClientRect();
    if (!at || e.altKey || e.ctrlKey || e.metaKey) return;
    // The closest picture in the next row up or down, which may be in another theme.
    const inRow = way => all.map(tile => { const box = tile.getBoundingClientRect(); return { tile, down: (box.top - at.top) * way, across: Math.abs(box.left - at.left) }; })
      .filter(({ down }) => down > 1).sort((a, b) => a.down - b.down || a.across - b.across)[0]?.tile;
    const to = { ArrowRight: () => all[i + 1], ArrowLeft: () => all[i - 1], ArrowDown: () => inRow(1), ArrowUp: () => inRow(-1), Home: () => all[0], End: () => all.at(-1) }[e.key];
    if (to) { e.preventDefault(); to()?.focus(); }
  });

  // The Enter key presses a button again and again while it is held down. The press that
  // opened the gallery would choose the first picture unseen, and the one that chose a
  // picture would open the gallery again.
  let opener = null;
  document.addEventListener('keydown', e => { if (e.repeat && e.key === 'Enter' && (dialog.open || e.target === opener)) e.preventDefault(); }, true);

  // ---------- choosing ----------
  // Closes the gallery and answers whoever asked, at once.
  function finish(picture = null) {
    if (!asked) return;
    const { from, done } = asked;
    asked = null; dialog.close(); shelves.replaceChildren(); from.focus(); done(picture);
  }
  // The browser closes it by itself for the Escape key, but only says so a moment later.
  // The gallery may be open again by then, and that request is not the one to answer.
  dialog.addEventListener('close', () => { if (!dialog.open) finish(); });
  // Asks for a picture to fill a space of this `width` and `height`. `space` says what it is
  // called, `picked` is the label of the picture that is there now, and `from` the button that
  // opened the gallery, which gets the focus back. Gives the `name` of the picture, a `label`
  // that also says where it is from, and its `svg` as text for makePictureFiles to open. If
  // the gallery is closed without choosing, it gives null.
  function choose({ width, height, space, picked, from }) {
    finish(); // if it was closed by the Escape key only just now
    if (!dialog.isConnected) document.body.append(dialog);
    opener = from;
    const shape = galleryShape(width, height);
    advice.textContent = `${GALLERY_SHAPES[shape][0]} pictures suit ${space} best, but any of them can be used and cropped. Their colours are matched with your filaments, and you can change each one afterwards.`;
    return new Promise(done => { asked = { from, done, picked }; dialog.showModal(); show(shape); });
  }
  return { choose };
}
