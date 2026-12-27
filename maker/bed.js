// The size of the printer's bed: its three fields, and what makes sense in them. It
// belongs to the printer and not to a design, so it is not in SETTINGS, and page/controls.js
// stores it on its own. Whether a part fits it is worked out in
// parts.js, and shown by preview.js. The page builds the fields from BED, as it
// does the settings.
const BED = ['Width', 'Depth', 'Height'].map(label => ({ name: 'bed' + label, label: `${label} (mm)`, type: 'number', min: 50, max: 2000, step: 1, slot: 'bed' }));

// The width, depth and height to check parts against, from what was typed or stored.
// Anything empty or unusable is null, and that direction is not checked.
const soundBed = given => BED.map(({ min, max }, i) => { const v = given?.[i]; return Number.isFinite(v) && v >= min && v <= max ? v : null; });

//   fields   the three fields, in the order of BED
//   kept     what was stored last time, if anything
//   keep     stores the bed. Called at every keystroke, so that nothing typed is lost
//            if the page is left
//   changed  called with the bed once the typing has stopped, to check parts against it
//
// Fills in the fields, and gives the bed they start with.
function makeBed({ fields, kept, keep, changed }) {
  const reason = Object.assign(document.createElement('p'), { className: 'wrong', id: 'whyBed', textContent: `Choose a number from ${BED[0].min} to ${BED[0].max}, or leave it empty.` });
  reason.setAttribute('role', 'alert');
  const read = () => soundBed(fields.map(f => f.valueAsNumber));
  let timer = 0;
  function take() {
    const bed = read(), wrong = fields.map((f, i) => bed[i] === null && (f.value !== '' || f.validity.badInput));
    fields.forEach((f, i) => {
      if (wrong[i]) { f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', reason.id); } else { f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby'); }
    });
    if (!wrong.includes(true)) reason.remove(); else if (!reason.isConnected) fields[0].closest('.size').after(reason); // once, so it is read out once
    changed(bed);
  }
  const start = soundBed(kept);
  fields.forEach((f, i) => { f.value = start[i] ?? ''; f.oninput = () => { keep(read()); clearTimeout(timer); timer = setTimeout(take, 400); }; });
  return start;
}
