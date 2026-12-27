// Has the parts made: sends what has changed to the engine in a Web Worker, one job at a time, and
// takes in what comes back.
function pageMaking({
  state, say, problem, explain, preview, $, boxOf, pictured, faces, opening, measures, isText,
  sourceOf, frame, lettering, SIDES, wording, plated, inkOf, viewer,
}, page) {
  const worker = new Worker(URL.createObjectURL(new Blob([`${engineText()}
  ${makePatterns}
  ${boxPartsText()}
    const engine = makeEngine(), boxParts = makeBoxParts(engine.solid, makePatterns());
    onmessage = ({ data }) => {
      try {
        const plates = data.jobs.map(job => ({ on: job.on, out: engine.convert(job) })), onLid = plates.find(p => p.on === 'lid');
        const box = data.box && { ...data.box, ...onLid && { picture: onLid.out } }, parts = box && (data.lidOnly ? { lid: boxParts.makeLid(box) } : boxParts.make(box));
        postMessage({ plates, parts }, [...plates.flatMap(({ out }) => [out.positions, out.map]), ...Object.values(parts || {}).map(p => p.positions)].filter(Boolean).map(a => a.buffer));
      } catch (e) { postMessage({ error: String(e && e.message || e) }); }
    };`], { type: 'text/javascript' })));
  let busy = false, again = false, timer = 0, pending = null; // the last is what the worker is making
  worker.onmessage = ({ data }) => {
    busy = false;
    if (again) { again = false; run(); return; }
    if (state.wrong) return; // the settings have since become impossible
    if (data.error) { say('Those parts could not be made: ' + data.error, true); return; }
    finish(data);
  };
  worker.onerror = e => { busy = false; say('Those parts could not be made: ' + e.message, true); };
  function run() {
    clearTimeout(timer); timer = 0;
    state.wrong = problem(); page.summaries(); explain();
    preview.ready(false); $('png').disabled = true;
    if (state.wrong) return;
    if (busy) { again = true; return; }
    busy = true; say('Working…'); if (!state.made) $('sum-print').textContent = 'Working…';
    // Only what has changed since last time is made again.
    const box = boxOf(), boxKey = JSON.stringify(box), jobs = [];
    for (const s of pictured()) {
      const f = faces[s], { width, height } = opening(s), { reach } = s === 'lid' ? {} : measures(box, s);
      const options = {
        ...conversionOf(state.set, f), filaments: state.set.inks.filter(k => k.on).map(({ id, hex }) => ({ id, hex })), keepDrawn: true, placeNew: true, width, height,
        ...s === 'lid' ? { thickness: box.lid, step: box.lidPicture.step, levelsOnly: true } : { thickness: box.plate, step: box.step, side: reach, below: reach + box.gap },
      };
      const shown = isText(f) ? ['text', f.plateText, f.plateFont, f.plateTextBold, f.plateTextSize] : [f.id, f.fit, f.zoom, f.panX, f.panY, f.behind];
      const imageKey = JSON.stringify([...shown, width, height]), key = imageKey + JSON.stringify(options);
      if (key !== f.key) jobs.push({ on: s, key, of: sourceOf(f), imageKey, options, ...frame(s) });
    }
    pending = { box, boxKey, from: Object.fromEntries(jobs.map(({ on, key, of }) => [on, { key, of }])) };
    // The lid is made from the levels of its picture. If only those are new, it is the only part made.
    const lidOnly = state.made?.key === boxKey, needed = !lidOnly || jobs.some(j => j.on === 'lid');
    worker.postMessage({ jobs, lidOnly, box: needed ? { ...box, letters: lettering(), picture: box.lidPicture && faces.lid.out } : null }, jobs.map(j => j.img.buffer));
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(run, 180); };

  // What the filaments chosen by hand and the number of colours cannot be kept for. They
  // last until they no longer fit, whatever else is changed, and it is said when they go.
  function loosen(change, text) {
    page.library.forced(change); page.library.keep(); page.note(text);
  }
  function finish({ plates, parts }) {
    for (const { on: s, out } of plates) Object.assign(faces[s], { out, ...pending.from[s] });
    for (const s of SIDES) {
      const f = faces[s], small = state.set.walls[s] === 'plate' && f.of === 'text' && !!wording(s) && f.out.levels.length < 2;
      if (!small || pending.from[s]) page.note(`The text on the ${s} faceplate is too small for a plate of this size, so it is not on it. Make its letters bigger.`, small); // once, and until it no longer is so
    }
    for (const s of timer ? [] : pictured().filter(s => !isText(faces[s]))) { // not while there is a newer change, which may put it right
      const f = faces[s], gone = f.out.unmatched.filter(hex => hex in f.overrides);
      for (const { hex, chosen, shifted } of f.out.colours) if (shifted && !f.shifts.includes(chosen)) { f.shifts.push(chosen); // said once, until another choice is made for it
         page.note(`The ${s} picture no longer has a colour you chose a filament for, so the colour closest to it has that filament. Check it under Colours and print order.`); }
      if (gone.length) loosen(() => { for (const hex of gone) delete f.overrides[hex]; }, `A filament you chose for the ${s} picture is no longer ticked, or its colour is no longer in the picture, so the colour is matched automatically.`);
    }
    if (parts) state.made = { parts: { ...state.made?.key === pending.boxKey && state.made.parts, ...parts }, box: pending.box, key: pending.boxKey };
    for (const s of [...plated(state.made.box.walls), ...state.made.box.lidPicture ? ['lid'] : []]) {
      const f = faces[s];
      f.result = { ...f.out, layer: state.set.layer, levels: f.out.levels.map(l => ({ ...l, ...inkOf(l.filament), from: l.from })) };
    }
    page.listParts(); page.report(); page.showFace();
    preview.ready(true); $('png').disabled = !viewer;
  }

  return { later, loosen, run };
}
