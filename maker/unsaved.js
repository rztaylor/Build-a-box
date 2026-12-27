// The boxes that are remembered though nobody saved them: the last box, which is the one
// being worked on, and the one before it, which was replaced without being saved. This
// keeps their records and their pictures from one visit to the next, and sees to it that
// nothing is lost if the browser cannot read a picture on one of them. What is on the
// page, asking and telling belong to library.js, and storing itself to shelf.js.
//
// A record is a design without its pictures, in localStorage, which is done at once even
// if the page is being closed. It refers to its pictures by their keys. Each picture is on
// the shelf by itself, is never written over, and goes once no record refers to it. So a
// picture that cannot be read costs nothing as long as its key stays in a record. `held`
// in a record has the keys of those that are known to be on the shelf.
//
// The maker can be open in several windows, and all of them store their box as the last one.
// So whichever does so first moves the box of another window to a record of that window's
// own, under WINDOW and its id, unless there is nothing to lose. It stays until that window
// stores its box as the last one again, or until it is deleted. `by` in a record has the id
// of the window that stored it, which is new each time the page is opened.
//
//   LAST, BEFORE   the localStorage keys of the two records
//   WINDOW    what the localStorage keys of the boxes of other windows begin with
//   able      whether the shelf could be read when it was last tried
function makeUnsaved({ LAST, BEFORE, WINDOW, designs, shelf, able }) {
  const me = Math.random().toString(36).slice(2), own = WINDOW + me;
  const stored = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const text = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const put = (key, text) => { try { localStorage.setItem(key, text); return true; } catch { return false; } }, store = (key, value) => put(key, JSON.stringify(value));
  const drop = key => { try { localStorage.removeItem(key); } catch {} };
  const windows = () => { try { return Object.keys(localStorage).filter(key => key.startsWith(WINDOW)).sort(); } catch { return []; } };
  // Every box there is a record of, but for the one in `key`.
  const others = key => [...[LAST, BEFORE, ...windows()].filter(other => other !== key).map(stored), ...shelf.old()];
  // `seen` has the keys of pictures that this page has had, and `missed` of those that it
  // tried to read and could not.
  // `copied` has those of boxes that were put aside.
  // `came` is the last box as it was when this page was opened, until this page stores one. Any
  // other that is there later is of a window open at the same time, even if it is just like it.
  // `spared` has the keys of its pictures. They stay for this visit, as the window that stored it may be open still.
  let held = new Set(), mine = null, owed = null, came = null, spared = new Set();
  const seen = new Set(), missed = new Set(), copied = new Set(), refersTo = (...boxes) => new Set(boxes.flat().flatMap(designs.picturesOf));
  const withHeld = box => ({ ...box, held: designs.picturesOf({ faces: box.faces }).filter(key => held.has(key)) });
  const aside = (box, why) => ({ ...box, name: `${String(box.name || 'My box').slice(0, 40)} (${why})` });

  // Moves the last box to a record of its own if another window has stored it, it is not the
  // one that this page started from, and it is not saved in this browser. Gives whether there was room.
  function makeWay() {
    const now = text(LAST), old = stored(LAST);
    if (!old || old.by === me || now === came || old.signature === designs.signature(old) && !old.filed) return true;
    return put(WINDOW + old.by, now);
  }

  // Stores a box in place of the one in this record. If that would take the last trace of
  // a picture that is on the shelf and could not be read, the old box is first put aside
  // with the designs. So is one that is owed. Gives whether there was room.
  function replace(key, box) {
    const old = stored(key), left = refersTo(box, ...others(key));
    const lost = Array.isArray(old?.held) && old.held.some(key => !designs.isSample(key) && !left.has(key) && !seen.has(key) && (!able() || missed.has(key)));
    if (key === LAST && owed) { if (!shelf.putAside(owed)) return false; owed = null; } else if (lost) { if (!shelf.putAside(aside(old, 'put aside'))) return false; for (const key of refersTo(old)) copied.add(key); }
    return store(key, withHeld(box));
  }

  return {
    last() { came = text(LAST); spared = refersTo(stored(LAST)); return stored(LAST); },
    before: () => stored(BEFORE),
    // The boxes of other windows, by the keys of their records.
    others: () => windows().filter(key => key !== own && stored(key)).map(key => ({ key, box: stored(key) })),
    other: stored, dropOther: drop,
    // Stores the box of this window in its own record, as another one has taken the place of
    // the last box. Gives whether there was room, or null if it is there already. What the
    // other window put there may be older, as windows learn of each other's changes a little late.
    keepOwn(box) {
      const now = JSON.stringify(withHeld({ ...box, by: me }));
      return stored(LAST)?.by === me || text(own) === now ? null : put(own, now);
    },
    // Whether what happened in another window was to the record of some window, and whether
    // it was that this window's was deleted.
    isOther: event => !!event.key?.startsWith(WINDOW), ownDeleted: event => event.key === own && event.newValue === null,
    // Both are done at once, and give whether there was room. The box on the page is given
    // with its canvases, so that it is known which pictures the page has.
    keepLast(box, canvases) {
      for (const key in canvases) seen.add(key);
      const done = makeWay() && replace(LAST, { ...box, by: me });
      if (done) { mine = localStorage.getItem(LAST); came = null; drop(own); }
      return done;
    },
    keepBefore: box => replace(BEFORE, box),
    // Says that the last box is a saved design as well, which has its own copy of the pictures.
    letGo() { for (const key of refersTo(stored(LAST))) seen.add(key); },
    // Puts the pictures of the last box, by their keys, on the shelf. Then notes that they
    // are there, unless another window has been worked in since.
    async keepPictures(bytes) {
      held = new Set(await shelf.keepPictures(bytes, () => new Set([...refersTo(...others()), ...spared])));
      if (mine && localStorage.getItem(LAST) === mine) { store(LAST, withHeld(JSON.parse(mine))); mine = localStorage.getItem(LAST); }
    },
    // Whether a box with this picture was put aside on this visit.
    isAside: key => copied.has(key),
    // Puts the last box aside as it is, now or, if there is no room, before it is replaced.
    // Gives whether it was done.
    putLastAside(why) { owed = aside(stored(LAST), why); if (shelf.putAside(owed)) owed = null; return !owed; },
    // Gets the pictures of a box that is not on the shelf itself: those there are, the keys
    // of those that could not be read, and why.
    async picturesOf(box) {
      const found = Object.create(null), unread = []; let why;
      for (const key of designs.picturesOf(box)) try {
        const bytes = await shelf.picture(key);
        if (bytes) { found[key] = bytes; held.add(key); }
      } catch (error) { why = error; unread.push(key); missed.add(key); if (box.held?.includes(key)) held.add(key); }
      return { found, unread, why };
    },
  };
}
