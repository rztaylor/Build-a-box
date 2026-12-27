// The design that is being worked on, and what everything on the page asks about it: its settings,
// what each faceplate and the lid have of their own, and which wall, face, tray and section are being
// worked on. `state` has what changes, so that every file of the page sees the same.
function pageState() {
  const $ = id => document.getElementById(id);
  const stored = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  const DEFAULTS = { ...Object.fromEntries(SETTINGS.filter(s => !s.each).map(s => [s.name, s.initial])), ...OTHER };
  const copy = v => JSON.parse(JSON.stringify(v));
  const state = {
    set: copy(DEFAULTS), // the settings
    tab: 'box', wall: 'front', side: 'front', level: 0, // the section that is open, and the wall, the face and the tray being worked on
    made: null, PARTS: [], // what was last made, and the list of its parts
    wrong: null, changed: '', // the first thing wrong with the design, and the control that was changed last
    shared: null, // the sizes of the columns and rows as they were before the box was measured by section, some of them automatic
  };
  const { list: PATTERNS, height: patternHeight } = makePatterns();
  const STYLES = { plate: 'Faceplate', plain: 'Plain', ribs: 'Ribs', ...Object.fromEntries(Object.entries(PATTERNS).map(([id, [name]]) => [id, name])) };
  const boxParts = makeBoxParts(), { sizes: measures, sides: SIDES } = boxParts, checks = makeChecks(boxParts);
  const letters = makeLetters(), FONTS = letters.fonts;
  const designs = makeDesigns({ sides: SIDES, styles: Object.keys(STYLES), fonts: FONTS }), pictures = makePictures(designs);
  // Each wall with a faceplate has its own picture, crop and colours, and its own text. The
  // lid is a face like them, but for text: that is one of the lid's own settings.
  const PER_FACE = designs.faceStart, PER_IMAGE = Object.fromEntries(['plateFrom', 'zoom', 'panX', 'panY', 'colours'].map(k => [k, PER_FACE[k]])); // what starts afresh with a new picture
  const blank = () => ({ ...PER_FACE, picture: null, name: '', label: '', id: null, coming: null, away: null, overrides: {}, shifts: [], order: [], key: '', of: null, out: null, result: null });
  const FACES = [...SIDES, 'lid'], faces = Object.fromEntries(FACES.map(s => [s, blank()]));
  const plated = (walls = state.set.walls) => SIDES.filter(s => walls[s] === 'plate');
  const pictured = () => designs.facesOf(state.set); // the faces in use: the walls with a faceplate, and the lid if it has a picture
  const plateNear = () => state.set.walls[state.wall] === 'plate' ? state.wall : plated()[0]; // a wall with a faceplate, if any: the one being worked on if it can be
  const face = () => faces[state.side], tray = () => state.set.trays[state.level]; // those that are being worked on

  const onLayer = (v, least) => wholeLayers(state.set, v, least);
  const inkOf = id => state.set.inks.find(f => f.id === id);
  const number = v => String(Math.round(v * 100) / 100);

  const around = () => allowance(state.set), boxOf = () => boxFrom(state.set);

  const FIELDS = SETTINGS.map(s => s.name);
  const home = id => id in PER_FACE ? face() : id in TRAY_START ? tray() : state.set;

  return {
    designs, $, stored, store, pictured, boxParts, checks, number, measures, boxOf, letters, faces,
    inkOf, plated, face, PER_FACE, plateNear, SIDES, FACES, pictures, PER_IMAGE, FONTS, FIELDS,
    home, onLayer, around, tray, STYLES, patternHeight, DEFAULTS, copy, blank, state,
  };
}
