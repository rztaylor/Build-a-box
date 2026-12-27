// The preview beside the settings and the line under it: how the box is turned to show what each
// section changes, and what is left off so that it can be seen.
function pageView({ $, stored, store, state, pictured }, page) {
  const BEDSIZE = 'box-maker-bed';

  const viewer = makeViewer($('view'), { sunFollows: true, glide: true });
  const say = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'bad' : ''; };
  const bed = makeBed({ fields: BED.map(s => $(s.name)), kept: stored(BEDSIZE), keep: size => store(BEDSIZE, size), changed: size => preview.useBed(size) });
  const preview = makePreview({
    viewer, bed, list: $('parts'), toggle: $('partsToggle'), title: $('partsTitle'), front: $('front'), angle: $('angle'), spoken: $('shown'), fit: $('fitted'), standing: () => turnTo(state.tab), download: p => page.save(page.stl(p.mesh.positions), p.file + '.stl'),
    hidden: () => ({ inside: ['trays', 'lid'], tray: ['lid', ...state.set.trays.slice(0, state.level).map((_, i) => `tray ${i + 1}`)] })[state.tab] || [], // so that each plan is of what is on show
    picked: p => { if (pictured().includes(p.wall)) { page.pick(p.wall); page.explain(); } }, // so that what is on show is what is edited
  });
  if (!viewer) say('This browser cannot show the 3D preview, but the STL still works.', true);
  const TURNS = { front: 0, right: -Math.PI / 2, back: Math.PI, left: Math.PI / 2 };
  // How the box is turned to show what each section changes. Print and download
  // changes nothing, but starts from the usual angle.
  const VIEWS = {
    box: () => [-0.55, 0.45], inside: () => [-0.35, 1.0], tray: () => [-0.35, 1.0], lid: () => [-0.3, 0.85], walls: () => [TURNS[state.wall] - 0.45, 0.35],
    picture: () => state.side === 'lid' ? VIEWS.lid() : [TURNS[state.side] - 0.25, 0.15], print: () => [-0.55, 0.45],
  };
  const turnTo = section => viewer?.look(...(VIEWS[section] || VIEWS.box)());
  const turnToFace = s => { preview.pickWall(s); if (!preview.lying) turnTo(s === 'lid' ? 'lid' : 'walls'); };
  $('lidText').onfocus = () => { preview.openSection('lid'); viewer?.look(0, 1.1); }; // see the lid from above
  // The recesses are seen from below, so the preview turns there when they are being set,
  // unless it shows the box from there already. Then it stays as it was turned by hand.
  function lookUnder() {
    const there = !preview.lying && viewer?.tilt < -0.3;
    preview.openSection('box'); if (!there) viewer?.look(-0.55, -0.8);
  }
  for (const id of ['recessWidth', 'recessDepth', 'recessInset']) $(id).onfocus = lookUnder;
  $('toParts').onclick = () => preview.open(true);

  return { say, preview, viewer, turnToFace, turnTo, lookUnder, VIEWS };
}
