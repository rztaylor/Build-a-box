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
//   LAST, BEFORE   the localStorage keys of the two records
//   able      whether the shelf could be read when it was last tried
function makeUnsaved({ LAST, BEFORE, designs, shelf, able }) {
  const stored = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
  // `seen` has the keys of pictures that this page has had, and `missed` of those that it
  // tried to read and could not.
  // `copied` has those of boxes that were put aside.
  let held = new Set(), mine = null, owed = null;
  const seen = new Set(), missed = new Set(), copied = new Set(), refersTo = (...boxes) => new Set(boxes.flat().flatMap(designs.picturesOf));
  const withHeld = box => ({ ...box, held: designs.picturesOf({ faces: box.faces }).filter(key => held.has(key)) });
  const aside = (box, why) => ({ ...box, name: `${String(box.name || 'My box').slice(0, 40)} (${why})` });

  // Stores a box in place of the one in this record. If that would take the last trace of
  // a picture that is on the shelf and could not be read, the old box is first put aside
  // with the designs. So is one that is owed. Gives whether there was room.
  function replace(key, box) {
    const old = stored(key), left = refersTo(box, stored(key === LAST ? BEFORE : LAST), shelf.old());
    const lost = Array.isArray(old?.held) && old.held.some(key => !designs.isSample(key) && !left.has(key) && !seen.has(key) && (!able() || missed.has(key)));
    if (key === LAST && owed) { if (!shelf.putAside(owed)) return false; owed = null; } else if (lost) { if (!shelf.putAside(aside(old, 'put aside'))) return false; for (const key of refersTo(old)) copied.add(key); }
    return store(key, withHeld(box));
  }

  return {
    last: () => stored(LAST), before: () => stored(BEFORE),
    // Both are done at once, and give whether there was room. The box on the page is given
    // with its canvases, so that it is known which pictures the page has.
    keepLast(box, canvases) {
      for (const key in canvases) seen.add(key);
      const done = replace(LAST, box);
      if (done) mine = localStorage.getItem(LAST);
      return done;
    },
    keepBefore: box => replace(BEFORE, box),
    // Says that the last box is a saved design as well, which has its own copy of the pictures.
    letGo() { for (const key of refersTo(stored(LAST))) seen.add(key); },
    // Puts the pictures of the last box, by their keys, on the shelf. Then notes that they
    // are there, unless another window has been worked in since.
    async keepPictures(bytes) {
      held = new Set(await shelf.keepPictures(bytes, () => refersTo(stored(LAST), stored(BEFORE), shelf.old())));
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
