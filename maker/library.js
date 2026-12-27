// Keeping designs and opening them again: the Load design and Save design sections,
// and the questions asked before anything is lost. It knows what was last saved or
// opened, and so whether there is anything to lose. What a design is belongs to
// designs.js, where it is kept to shelf.js, remembering the box being worked on to
// unsaved.js, and putting it on the page to page/keeping.js. shelflist.js draws the list.
//
//   at        the parts of the page it looks after: `list` of designs and `none` for
//             when it is empty, `loadNote` and `savedNote` to answer in, `where` to say
//             that this browser keeps nothing, `name`, `save`, `toFile`, `fromFile` and
//             the `question` dialog
//   designs, shelf, pictures   from makeDesigns, makeShelf and makePictures
//   LAST, BEFORE   the localStorage keys of the box being worked on, and of the one
//             that was worked on before it and replaced without being saved
//   WINDOW    what the keys of the boxes that are open in other windows begin with
//   now       gives the box on the page: its design, its pictures by their keys, whether
//             any of them is the person's `own`, and `away`, the walls whose picture could
//             not be read and that show a sample for now
//   inks      gives the filaments of this printer
//   place     puts a design and its pictures on the page
//   placed    called once another design has been opened
//   listed    called with the number of saved designs, or null if they could not be read
//   tell      shows a list of things to know in every section, and reads them out
//   note      adds one line to that list, or takes it out if its second value is false
//   newKey    makes a new key for a picture, given the one it had
//   download  saves a file
//
// It gives:
//   filaments   the filaments of this printer as they were stored. Before anything else
//   restore     puts the last box back on the page. Nothing may be opened or changed until
//               its promise is kept
//   carryOn     to be called when the box that was brought back is shown, to be worked on
//   elsewhere   gives how many boxes of other windows there are
//   keep        to be called after every change to the box or the filaments
//   forced      makes a change, given as a function, that nobody asked for: one that the
//               page must make to a design because of the filaments or the size of the box.
//               It does not make a saved box unsaved, but the saved design is then not
//               replaced without asking. Call keep after it, and say what was changed
//   refresh     reads the list of designs again
//   openPreset  opens a ready-made box, or one that starts from an item, given its name and
//               all its settings, with `notes`, a list of things to know about it, if any
function makeLibrary({ at, designs, shelf, pictures, LAST, BEFORE, WINDOW, now, inks, place, placed, listed, tell, note, newKey, download }) {
  // What was last saved or opened: its signature, and which design on the shelf it is.
  // No signature means that the box on the page is kept nowhere. `known.less` means that
  // something in the saved design is not in this one, though nobody took it out. `filed`
  // means that it was last saved only to a file. Whether that file was ever written, the
  // page cannot know.
  let signature = null, known = null, filed = false;
  let able = true, fault = null;
  const boxes = makeUnsaved({ LAST, BEFORE, WINDOW, designs, shelf, able: () => able });
  const unsaved = () => designs.signature(now().design) !== signature;

  // ---------- the box being worked on ----------
  // Its settings are stored at every change, and its pictures only when they change.
  let shelved = '', turn = Promise.resolve(), warned = '', left = {};
  // The walls that had a sample in place of a picture that could not be read, with the key of
  // that picture and what was last said of it. `retry` was said with them. `unsure` are those
  // of these walls whose picture the saved design may have: all of them, until it is replaced.
  let standing = [], unsure = [], retry = '';
  const sum = canvases => Object.keys(canvases).sort().join();
  const bytesOf = async canvases => Object.fromEntries(await Promise.all(Object.entries(canvases).map(async ([key, canvas]) => [key, await pictures.bytesOf(canvas)])));
  // A warning about the box on the page. It is given once for each box, as it is no use
  // to have it back at every change after it has been closed.
  const warn = text => { if (text === warned) return; if (warned) note(warned, false); warned = text; if (text) note(text); };
  const introduce = notes => { warned = ''; tell(notes); const { design, away } = now(); standing = away.map(side => ({ side, key: design.faces[side].picture, said: designs.standsIn(side, design.faces[side]) })); unsure = away; };
  // Whether the saved design has more than this one. A sample that is changed is no longer
  // there only for now, but it is again if it is put back as it was.
  const hasLess = away => !!known && (!!known.less || unsure.some(side => !away.includes(side)));
  // `working` says that this window has a box of its own, and not just one to carry on with.
  let working = false;
  const carryOn = () => { working = true; }, FORGOTTEN = 'This browser has no room left, so this box is forgotten when you close the page. Save it to a file, under Save design.';
  const record = (design, less) => ({ ...design, filaments: inks(), signature, known: known && { ...known, less }, filed });
  function keep() {
    const { design, canvases, away } = now(), less = hasLess(away);
    working = true;
    if (!boxes.keepLast(record(design, less), canvases)) { warn(FORGOTTEN); return; }
    for (const wall of standing) {
      const { side, key, said } = wall, face = design.faces[side], instead = !face ? 'no longer has' : `now has ${own(face.picture) ? 'the picture you chose' : 'the sample picture'} instead of`;
      wall.said = away.includes(side) ? designs.standsIn(side, face) : `The ${designs.placeOf(side)} ${instead} the picture that could not be read.${boxes.isAside(key) ? ' The box as it was is under Load design, with “(put aside)” after its name.' : ''}`;
      if (wall.said !== said) { note(said, false); note(wall.said); if (!away.length) note(retry, false); }
    }
    if (unsaved() || less) at.savedNote.textContent = ''; // which no longer says how it is
    if (sum(canvases) === shelved) return;
    const these = shelved = sum(canvases);
    turn = turn.then(() => sum(now().canvases) === these && shelve());
  }
  // Puts the pictures of the box on the page on the shelf. Gives why it could not, or ''.
  // Those of the box that was just left go with them, in case another window took them off
  // before there was a record that refers to them. Another box may be left meanwhile.
  async function shelve() {
    const { canvases, own: mine } = now(), given = left, here = () => sum(canvases) === sum(now().canvases);
    try { await boxes.keepPictures(await bytesOf({ ...given, ...canvases })); if (left === given) left = {}; if (here()) warn(''); return ''; } catch (error) {
      const why = await trouble(error), before = Object.keys(left).some(key => own(key) && !Object.hasOwn(canvases, key));
      if (here() && (mine || before)) {
        shelved = null; // the next change tries again
        const [lost, way] = !before ? ['this box are', 'Save it to a file, under Save design.'] : !mine ? ['the box before this one may be', 'Open that box again, under Load design, and save it to a file.']
          : ['this box and the one before it may be', 'Save this one to a file, under Save design. Then open the other, under Load design, and save it to a file too.'];
        warn(`${why}, so the pictures of ${lost} lost when you close the page. ${way}`);
      }
      return why;
    }
  }
  // Another window has stored the box it is working on, and may have taken the pictures of
  // this one off the shelf. If the box here is saved nowhere else, it is kept beside that one.
  addEventListener('storage', e => {
    if (boxes.ownDeleted(e)) working = false; // it is not wanted, until it is changed again
    if (boxes.isOther(e)) refresh();
    if (e.key !== LAST) return;
    shelved = null;
    if (!working || !unsaved() && !filed) return;
    const { design, away } = now(), done = boxes.keepOwn(record(design, hasLess(away)));
    if (done) turn = turn.then(shelve); else if (done === false) warn(FORGOTTEN);
  });

  const own = key => !designs.isSample(key), unreadable = why => isSilent(why) ? 'The browser’s storage does not answer' : 'This browser could not read its storage';

  function forced(change) {
    const was = designs.signature(now().design);
    change();
    const is = designs.signature(now().design);
    if (was === is) return;
    if (was === signature) signature = is;
    if (known) known = { ...known, less: true };
  }

  // Makes canvases of the pictures of a design that has been read. One that will not
  // open is left out. `fresh` gives them new keys, as those of another design may be in
  // use here for other pictures.
  async function draw({ design, pictures: held, notes, less }, fresh) {
    const canvases = Object.create(null), keys = Object.create(null), damaged = new Set();
    for (const [key, picture] of Object.entries(held)) {
      try { const canvas = await pictures.fromBytes(picture); canvases[keys[key] = fresh ? newKey(key) : key] = canvas; } catch { damaged.add(key); }
    }
    for (const [side, { picture: key }] of Object.entries(design.faces)) if (key !== null) {
      if (damaged.has(key) && !designs.isSample(key)) { notes.push(designs.dropPicture(design, side, 'is damaged')); less = true; } else design.faces[side].picture = keys[key] ??= fresh ? newKey(key) : key;
    }
    return { design, canvases, notes, less };
  }
  // The filaments of this printer, which are stored with the box last worked on.
  const filaments = () => { const last = boxes.last(); return designs.soundInks(last?.filaments ?? last?.inks); };
  // Brings back that box. Gives whether there was one, and why it cannot be opened. One
  // that this version would lose something of is first put aside, as it is, for the newer
  // version that made it. A picture that cannot be read stays part of the box.
  async function restore() {
    const last = boxes.last();
    if (!last) { signature = designs.signature(now().design); return {}; }
    const { found: held, unread, why } = await boxes.picturesOf(last), found = designs.read({ ...last, pictures: held }, inks(), unread);
    const newer = found.newer || found.unknown, aside = newer && boxes.putLastAside('newer version');
    if (aside) refresh();
    const where = 'is kept under Load design, with “(newer version)” after its name.';
    if (found.error) {
      signature = designs.signature(now().design);
      return { error: !found.newer ? 'Your last box could not be opened.' : `Your last box was made with a newer version of the box maker, so this one cannot open it. ${aside ? `It ${where} Open it there with the newer version.` : 'Close this page and use the newer version.'}` };
    }
    const { design, canvases, notes, less } = await draw(found);
    if (aside) notes.push(`As it was, this box ${where}`);
    if (unread.some(own)) notes.push(retry = `${unreadable(why)}, but nothing was deleted. To try again, close this page and open it again. You can change the rest of the box meanwhile.`);
    place(design, canvases); introduce(notes);
    // What was left out is a change to it, as is whatever was changed on the last visit.
    // A setting that this page has and the one before did not is no such change: a box that
    // was as it was last saved still is, now with that setting's starting value.
    const untouched = !less && last.signature === designs.signature(last);
    signature = untouched ? designs.signature(now().design) : typeof last.signature === 'string' ? last.signature : null; known = last.known ? { ...last.known, less: !!(less || last.known.less) } : null; filed = last.filed === true;
    return { last: true };
  }

  // ---------- asking ----------
  // Gives the answer chosen, or '' if the question is put away with Escape. The browser
  // gives the keyboard back its place.
  function ask(title, text, choices) {
    const [heading, line, buttons] = at.question.querySelectorAll('h2, p, .bar');
    heading.textContent = title; line.textContent = text;
    buttons.replaceChildren(...[...choices, ['', choices.length ? 'Cancel' : 'Close']].map(([value, label], i) => Object.assign(document.createElement('button'), { value, textContent: label, className: i ? '' : 'main', onclick: () => at.question.close(value) })));
    at.question.returnValue = ''; at.question.showModal();
    return new Promise(done => { at.question.onclose = () => done(at.question.returnValue); });
  }
  // Keeps the box on the page as the one before, for another to take its place. Gives why
  // it cannot be done, or ''. Its pictures are made sure of first, on the shelf itself, as
  // another window may have taken them off since. Whoever calls this puts the other box on
  // the page and calls keep at once, so that each box is stored whole at every moment.
  async function setAside() {
    if (able) await refresh(); // early in a visit it is not known yet whether the browser answers, and the box before may go
    await turn;
    for (let was = null; now().own && was !== sum(now().canvases);) { // again if a picture has arrived meanwhile
      was = sum(now().canvases);
      const why = await shelve();
      if (why) return why;
    }
    if (!boxes.keepBefore(now().design)) return 'This browser has no room left';
    const { canvases, own } = now();
    left = own ? canvases : {}; shelved = null; // so that what only the box before that one had goes
    return '';
  }
  // Makes sure that nothing is lost by putting another design on the page. Gives false
  // to leave everything as it is.
  async function mayLeave() {
    for (let why = ''; ;) {
      await saving;
      if (!unsaved()) {
        if (filed) await setAside(); else if (known) boxes.letGo(); // if it cannot be, there is still the file
        if (saving) continue;
        return true;
      }
      const { own, away } = now();
      if (!able && own) why = nothing();
      const answer = await ask(`Save “${at.name.value.trim() || 'My box'}” first?`, `This box has changes that are not saved. ${why ? `${why}, so they are lost if you open without saving.` : 'If you open without saving, you can still go back to it under Load design, until you leave another box that is not saved in this browser.'}`, [
        ...away.length ? [] : [able && !why ? ['save', 'Save and open'] : ['file', 'Save to a file and open']], ['open', 'Open without saving'], // without its picture it cannot be saved
      ]);
      if (!answer) return false;
      let lines = [];
      if (answer === 'save' && !await save(said => { lines = said; }) || answer === 'file' && !await toFile(said => { lines = said; })) {
        if (lines.length) await ask('Nothing was opened', lines.join(' '), []);
        return false;
      }
      if (answer === 'open' && (why || !(why = await setAside())) && !saving) return true;
    }
  }

  // ---------- opening ----------
  // `find` gives a design from anywhere, with its `id` and `stamp` if it is on the shelf,
  // and `loose` if it is the box before this one or from another window, which is not saved
  // and whose pictures are on the shelf by their keys. Or it gives an error.
  const MOST_FILE = 4e8; // more than four of the biggest pictures take
  let opening = false;
  async function open(find, told) { // told: what to say of it instead of what came up in reading it
    if (opening) return;
    opening = true; at.loadNote.textContent = '';
    try {
      const { given, id, stamp, loose, error } = await find(), found = error ? { error } : designs.read(given, inks());
      if (found.error) { at.loadNote.textContent = found.error; return; }
      const { design, canvases, notes, less } = await draw(found, !loose);
      if (!await mayLeave()) return;
      place(design, canvases);
      signature = loose ? null : designs.signature(now().design); known = id ? { id, stamp, less } : null; filed = false;
      at.savedNote.textContent = ''; introduce(told || notes);
      keep(); refresh(true); placed();
    } catch (error) { at.loadNote.textContent = 'That design could not be opened.'; console.error(error); } finally { opening = false; }
  }
  const openPreset = ({ name, set, notes = [] }) => open(async () => ({ given: { version: 1, name, set } }), notes);
  const openRow = row => open(async () => {
    const refused = why => ({ error: `${unreadable(why)}, so nothing was opened. Nothing was deleted either. Close this page and open it again.` });
    if (row.old || row.before || row.other) {
      const box = row.old || (row.before ? boxes.before() : boxes.other(row.other));
      if (!box) { refresh(); return { error: 'That box is no longer there. It was changed or deleted in another window.' }; }
      const { found, unread, why } = await boxes.picturesOf(box), still = row.before ? await bytesOf(left) : {}; // those just left may not be on the shelf, or not be readable there
      return unread.some(key => own(key) && !Object.hasOwn(still, key)) ? refused(why) : { given: { ...box, pictures: { ...still, ...found } }, loose: !row.old };
    }
    const found = await shelf.get(row.id).catch(refused);
    if (found?.error) return found;
    if (!found) { refresh(); return { error: 'That design is no longer there. It was deleted in another window.' }; }
    return { given: { ...found.design, name: found.name, pictures: found.pictures }, id: found.id, stamp: found.stamp };
  });
  const openFile = file => open(async () => file.size > MOST_FILE ? { error: 'That file is too big to be a design.' } : { given: designs.fromFile(await file.text()) });

  // ---------- saving ----------
  // One at a time, and none is started while another is going on. `say` is given the
  // outcome, as a list. Gives whether it was saved.
  let saving = null;
  const alone = work => async say => {
    if (saving) return false;
    saving = work(say).finally(() => { saving = null; });
    return saving;
  };
  // A picture that could not be read cannot be copied, so nothing is saved without it.
  const lacks = away => away.length ? [`The ${away.join(' and ')} picture could not be read, so the box was not saved. The saved design would be without it. Close this page and open it again, or choose another picture.`] : null;
  const save = alone(async say => {
    const without = lacks(now().away);
    if (without) { say(without); return false; }
    at.name.value = at.name.value.trim() || 'My box';
    const { design, canvases } = now();
    for (let mine = hasLess([]) ? null : known; ;) {
      let done;
      try { done = await shelf.save(design, await bytesOf(canvases), mine); } catch (error) {
        const why = await trouble(error);
        say([`${why}, so “${design.name}” was not saved. ${able ? 'Any copy you saved before is still there. Delete a design you no longer need, or save this one to a file.' : 'Save it to a file instead.'}`]);
        return false;
      }
      const { clash } = done;
      if (!clash) { known = done; unsure = []; signature = designs.signature(design); filed = false; keep(); refresh(); say([`Saved as “${design.name}”.`]); return true; }
      const why = clash.id !== known?.id ? 'Another design has that name. It would be lost.' : clash.stamp !== known.stamp ? 'It was changed in another window since you opened it here. Those changes would be lost.' : 'Some of what is saved in it could not be used here, and was left out. That would be lost.';
      if (!await ask(`Replace “${clash.name}”?`, `${why} To keep both, cancel and save this one under another name.`, [['yes', 'Replace it']])) { say([]); return false; }
      mine = clash;
    }
  });
  const toFile = alone(async say => {
    const without = lacks(now().away);
    if (without) { say(without); return false; }
    at.name.value = at.name.value.trim() || 'My box';
    const { design, canvases } = now();
    try { download(new Blob([designs.toFile(design, await bytesOf(canvases))], { type: 'application/json' }), designs.fileName(design.name)); } catch { say(['The file could not be made.']); return false; }
    if (unsaved()) filed = true;
    signature = designs.signature(design); keep(); say(['Saved to a file.']);
    return true;
  });

  // ---------- the list ----------
  const list = makeShelfList({ list: at.list, open: openRow, remove: forget, rename });
  let round = 0;
  async function refresh(changed) {
    if (list.naming() && !changed) return; // a name is being typed
    const mine = ++round;
    let found = [];
    try { await shelf.moveIn().catch(() => {}); found = await shelf.list(); able = true; } catch (error) { able = false; fault = error; }
    if (mine !== round) return;
    // Deleted in another window, so the box on the page is now the only copy. That is
    // stored with its next change, as this window may not be the one last worked in.
    if (able && known && !found.some(row => row.id === known.id)) { known = null; signature = null; }
    const rows = [...found, ...shelf.old().map(old => ({ name: String(old.name || 'My box'), old }))], before = boxes.before();
    at.none.hidden = !able || rows.length > 0; listed(able ? rows.length : null);
    for (const line of at.where) line.hidden = able;
    if (before) rows.push({ name: `The box before this one${before.name ? ` (${before.name})` : ''}`, before: true });
    for (const { key, box } of boxes.others()) rows.push({ name: `A box from another window${box.name ? ` (${box.name})` : ''}`, other: key });
    list.draw(rows, changed);
  }
  // Why something could not be kept, to begin a sentence with. Not every browser says
  // that it is full, but one that can still list its designs most likely is.
  const nothing = () => isSilent(fault) ? 'The browser’s storage does not answer' : 'This browser keeps nothing here';
  async function trouble(error) {
    await refresh();
    return !able ? nothing() : isFull(error) ? 'This browser has no room left' : isUnread(error) ? 'This browser cannot read back the pictures it stores' : 'This browser may have no room left';
  }
  const failed = async error => { at.loadNote.textContent = `${await trouble(error)}, so nothing was changed.`; };
  async function forget(row) {
    if (!confirm(`Delete “${row.name}”? This cannot be undone.`)) return;
    if (row.other) boxes.dropOther(row.other); else try { await shelf.remove(row.id); } catch (error) { failed(error); return; }
    if (row.id && row.id === known?.id) { known = null; signature = null; keep(); } // the box on the page is now the only copy
    await refresh(true); (at.list.querySelector('button') || at.fromFile).focus();
  }
  async function rename(row, name) {
    let other;
    try { other = await shelf.rename(row.id, name); } catch (error) { failed(error); return null; }
    if (other) return other;
    if (row.id === known?.id) {
      const saved = !unsaved();
      if (at.name.value.trim() === row.name) at.name.value = name;
      if (saved) signature = designs.signature(now().design);
      keep();
    }
    await refresh(true);
    return '';
  }
  const answer = lines => { at.savedNote.textContent = lines.join(' '); };
  at.save.onclick = () => save(answer);
  at.toFile.onclick = () => toFile(answer);
  at.fromFile.onchange = () => { const file = at.fromFile.files[0]; if (file) openFile(file); at.fromFile.value = ''; };

  return { filaments, restore, carryOn, elsewhere: () => boxes.others().length, keep, forced, refresh, openPreset };
}
