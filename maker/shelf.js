// Where saved designs are kept: this browser's IndexedDB, which has room for their
// pictures, and the pictures of boxes that are not saved. It keeps and finds designs, and
// moves in those that are still in localStorage. What a design is belongs to designs.js,
// and asking, listing and telling to library.js, so nothing here reads a design or
// touches the page.
//
// Each change is one transaction: it happens whole or not at all, and other windows of
// the maker wait for it. So a failed save leaves the older copy as it was. Everything
// here gives a promise, unless it says otherwise. It fails if the browser keeps nothing
// here (some private windows), does not answer, has no room, or cannot read what it has
// stored. The last three can be told apart, if the browser says. A failure to read is
// never the same as nothing being there.
const isFull = error => error?.name === 'QuotaExceededError', isSilent = error => error?.name === 'Silent', isUnread = error => error?.name === 'Unread';

//   OLD          the localStorage key of designs that are not here yet: those from
//                before there was a shelf, and boxes that were put aside
//   picturesOf   gives the keys of the pictures of a design
function makeShelf(OLD, picturesOf) {
  // `designs` has a row for each design: id, name, when it was saved, and a stamp that
  // is new at every save, to tell whether another window has saved it since.
  // `pictures` has the pictures of a design by that id. Each picture of a box that is
  // not saved is there by itself, under its own key, which no other picture ever has. So
  // none is ever written over.
  const loose = key => ['box', key], LOOSE = () => IDBKeyRange.bound(['box'], ['box', []]);
  const WAIT = 3000; // milliseconds, as the page waits too
  let base = null;
  // If the browser does not answer in time, everything fails at once from then on,
  // until it does. What has failed is not done later, when it could undo something newer.
  const open = () => base ??= new Promise((done, fail) => {
    const asked = indexedDB.open('box-maker', 1);
    asked.onupgradeneeded = () => { asked.result.createObjectStore('designs', { keyPath: 'id' }); asked.result.createObjectStore('pictures'); };
    asked.onsuccess = () => { asked.result.onversionchange = () => { asked.result.close(); base = null; }; asked.result.onclose = () => { base = null; }; base = Promise.resolve(asked.result); done(asked.result); };
    asked.onerror = () => fail(asked.error);
    setTimeout(() => fail(Object.assign(new Error('The browser does not answer'), { name: 'Silent' })), WAIT);
  }).catch(error => { if (!isSilent(error)) base = null; throw error; });
  const got = request => new Promise((done, fail) => { request.onsuccess = () => done(request.result); request.onerror = () => fail(request.error); });
  // Does `work` in one transaction, and gives its answer once that is safely stored.
  async function within(mode, work) {
    const at = await open();
    let all;
    try {
      all = at.transaction(['designs', 'pictures'], mode, { durability: 'strict' });
      const over = new Promise((done, fail) => { all.oncomplete = done; all.onabort = () => fail(all.error); });
      over.catch(() => {}); // it is waited for below, unless the work fails first
      const answer = await work(all.objectStore('designs'), all.objectStore('pictures'));
      await over;
      return answer;
    } catch (error) {
      try { all.abort(); } catch {} // unless that has happened
      at.close(); base = null; // Firefox lets nothing more be stored through a connection that ran out of room
      throw error;
    }
  }
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase(), random = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);

  // The designs that are not here yet, as they are. They can be opened from there.
  function old() {
    try { const list = JSON.parse(localStorage.getItem(OLD)); return Array.isArray(list) ? list.filter(d => d && typeof d === 'object') : []; } catch { return []; }
  }
  // Moves them here, with their pictures. The old copy goes only when the new one has been
  // read back. Its id is its own text, so if this was interrupted, or two windows do it at
  // once, doing it again adds nothing. One that cannot be moved stays, and holds up no other.
  async function moveIn() {
    for (const [i, design] of old().entries()) try {
      const id = JSON.stringify(design), keys = picturesOf(design);
      await within('readwrite', async (designs, pictures) => {
        const all = await got(designs.getAll()), name = String(design.name || 'My box').slice(0, 60);
        if (all.some(row => row.id === id)) return;
        const held = await Promise.all(keys.map(key => got(pictures.get(loose(key)))));
        let free = name;
        for (let n = 2; all.some(row => same(row.name, free)); n++) free = `${name} ${n}`;
        designs.put({ id, name: free, saved: design.held ? Date.now() : i, stamp: 'moved', design }); pictures.put(Object.fromEntries(keys.map((key, i) => [key, held[i]]).filter(([, bytes]) => bytes)), id);
      });
      const row = await within('readonly', async (designs, pictures) => { const [row] = await Promise.all([got(designs.get(id)), got(pictures.get(id))]); return row; });
      if (!row || row.stamp === 'moved' && JSON.stringify(row.design) !== id) continue;
      const left = old().filter(design => JSON.stringify(design) !== id);
      if (left.length) localStorage.setItem(OLD, JSON.stringify(left)); else localStorage.removeItem(OLD);
    } catch (error) { if (isSilent(error)) throw error; }
  }

  return {
    old, moveIn,
    // Adds a box to them. This is done at once. Gives whether there was room.
    putAside(design) {
      const list = old(), id = JSON.stringify(design);
      try { if (!list.some(other => JSON.stringify(other) === id)) localStorage.setItem(OLD, JSON.stringify([...list, design])); return true; } catch { return false; }
    },
    // The designs, last saved first, without their pictures.
    list: async () => (await within('readonly', designs => got(designs.getAll()))).sort((a, b) => b.saved - a.saved),
    // One design and its pictures, or undefined if another window has deleted it.
    get: id => within('readonly', async (designs, pictures) => { const [row, held] = await Promise.all([got(designs.get(id)), got(pictures.get(id))]); return row && { ...row, pictures: held || {} }; }),
    // Saves a design under its name. If there is one of that name already, it is replaced
    // only if it is `known`, the one this page opened or saved last, and is still as it
    // was then. Otherwise nothing is saved, and the answer has the other one as `clash`.
    save: (design, held, known) => within('readwrite', async (designs, pictures) => {
      const named = (await got(designs.getAll())).filter(row => same(row.name, design.name)), row = named.find(row => row.id === known?.id) || named[0];
      if (row && !(row.id === known?.id && row.stamp === known.stamp)) return { clash: { id: row.id, name: row.name, stamp: row.stamp } };
      const saved = { id: row?.id || random(), stamp: random() };
      designs.put({ ...saved, name: design.name, saved: Date.now(), design }); pictures.put(held, saved.id);
      return saved;
    }),
    // Gives the name of the design that has it already, if there is one.
    rename: (id, name) => within('readwrite', async designs => {
      const all = await got(designs.getAll()), row = all.find(row => row.id === id), other = all.find(row => row.id !== id && same(row.name, name));
      if (row && !other) designs.put({ ...row, name });
      return other?.name;
    }),
    remove: id => within('readwrite', (designs, pictures) => { designs.delete(id); pictures.delete(id); }),
    // The picture with this key, of a box that is not saved, or undefined if there is none.
    picture: key => within('readonly', (designs, pictures) => got(pictures.get(loose(key)))),
    // Makes sure that these are here, and takes away any that nothing needs. `needed`
    // gives the keys of those in use, and is asked once no other window can add one. A
    // picture counts as kept only when it has been read back. Gives the keys of all here.
    async keepPictures(held, needed) {
      const all = await within('readwrite', async (designs, pictures) => {
        const there = (await got(pictures.getAllKeys(LOOSE()))).map(([, key]) => key), wanted = needed();
        for (const key of there) if (!wanted.has(key) && !Object.hasOwn(held, key)) pictures.delete(loose(key));
        for (const key in held) if (!there.includes(key)) pictures.put(held[key], loose(key));
        return [...new Set([...there.filter(key => wanted.has(key)), ...Object.keys(held)])];
      });
      try {
        await within('readonly', async (designs, pictures) => { for (const key in held) if ((await got(pictures.get(loose(key))))?.length !== held[key].length) throw new Error('It is not the same'); });
      } catch (error) { throw Object.assign(new Error('What was stored cannot be read back', { cause: error }), { name: isSilent(error) ? 'Silent' : 'Unread' }); }
      return all;
    },
  };
}
