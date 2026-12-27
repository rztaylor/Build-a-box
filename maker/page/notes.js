// What the page says about the design in words: the sizes that follow from the settings, what does
// not fit now and what that would need, and the summary of every section. Those on the trays are in
// trays.js.
function pageNotes({
  onLayer, state, boxOf, measures, boxParts, face, around, number, $, plan, sectionSizes, pictured,
  opening, wording, lettering, checks, SIDES, STYLES, plated,
}, page) {
  const PULLING = { // how to open the lid with each pull
    ridge: 'Pull the ridge on top to open it.',
    scoop: 'Put a thumb in the hollow and pull its front edge to open it.',
    notch: 'Hook a fingertip in the notch and pull to open it.',
    none: 'It has nothing to pull on, so push it open with a flat hand.',
  };
  function notes() {
    const t = onLayer(state.set.thickness, 2), s = onLayer(state.set.step);
    const b = boxOf(), z = measures(b), inside = boxParts.insideOf(b), sections = inside.sections, fits = [...inside.columns, ...inside.rows].every(line => line.size > 0) && [b.width, b.depth, b.height].every(v => v > 0);
    for (const e of document.querySelectorAll('[data-when]')) e.hidden = !RULES[e.dataset.when](state.set, state.wall, face(), state.side);
    for (const e of document.querySelectorAll('[data-title=picture]')) e.textContent = !RULES.lidPicture(state.set) ? 'Faceplates' : RULES.plates(state.set) ? 'Faceplates and lid' : 'Lid picture';
    const out = s => ({ plate: z.slot + b.lip, ribs: b.ribDepth, plain: 0 })[state.set.walls[s]] ?? b.pattern.depth;
    const more = around(), by = k => `${number(k('width'))} × ${number(k('depth'))} × ${number(k('height'))} mm`;
    for (const s of SETTINGS.filter(s => s.name in more)) { const [least, most] = limitsOf(state.set, s); $(s.name).min = Math.ceil(least); $(s.name).max = most < least ? '' : Math.floor(most); } // whole, as the arrows of the field count from there
    $('sizeNote').textContent = fits ? state.set.sizeBy === 'outside' ? `Inside, it is ${by(k => b[k] - more[k])}.` : `The outside of its walls is ${by(k => b[k])}.` : `The ${state.set.sizeBy === 'outside' ? 'inside' : 'outside'} follows once every size makes sense.`; // never empty, or the fields below would move
    $('boxNote').textContent = fits ? `With its walls’ frames and patterns the box is ${number(b.width + out('left') + out('right'))} × ${number(b.depth + out('front') + out('back'))} × ${number(b.height)} mm overall.` : '';
    $('recessNote').textContent = b.recess && Number.isFinite(b.recess.radius + b.recess.depth) ? `Each recess is made ${number(2 * b.recess.radius)} mm wide and ${number(b.recess.depth)} mm deep, so that what you stick in it fits. For a magnet that lies flush, enter its thickness as the depth. For a rubber foot, enter less, so that it stands out. No supports are needed.` : '';
    const filled = b.trays?.on === 'floor', under = state.set.trays.length > 1 ? 'trays' : 'tray', high = filled ? `the ${under} on its floor` : `${number(Math.max(0, z.sectionHeight))} mm high${b.trays ? ` under the ${under}` : ''}${z.raised ? ` (${number(z.raisedHeight)} mm in the raised front row)` : ''}`;
    const spaces = [...new Set(sections.map(s => `${number(s.x1 - s.x0)} × ${number(s.y1 - s.y0)} mm`))], low = b.raise > 0 && sections.some(s => !s.row && s.down > 1);
    $('insideNote').textContent = !fits || !Number.isFinite(z.sectionHeight) || b.trays && !filled && !typedRight() ? sections.length > 1 ? `${sections.length} sections` : '' : `${sections.length === 1 ? `One open space, ${spaces[0]}${filled ? ', with' : ' and'}` : spaces.length > 1 ? `${sections.length} sections of different sizes,` : `${sections.length} sections, each ${spaces[0]} and`} ${high}.${low ? ' A section that goes further back than the front row is not raised.' : ''}`;
    const lists = { widths: state.set.columnWidths, depths: state.set.rowDepths, merged: state.set.mergedSections, cutouts: state.set.cutouts, floorHoles: state.set.floorHoles, looseDividers: state.set.looseDividers, liftingFloors: state.set.liftingFloors };
    plan.show(inside, lists, RULES.asWhole(state.set)); sectionSizes.show({ columns: inside.columns.length, rows: inside.rows.length }, lists);
    $('heightNote').textContent = `The height is the usable one, from the floor to ${b.trays && !filled ? `the underside of the ${state.set.trays.length > 1 ? 'lowest ' : ''}tray` : b.lid ? 'the underside of the lid' : 'the rim'}${filled ? `, with the ${under}` : ''}.${z.raisedHeight > 0 && z.raised ? ` In the raised front row it is ${number(z.raisedHeight)} mm.` : ''}`;
    const leftOut = (count, one, why, those) => count === 1 ? ` One ${one} is left out, as its ${why}.` : count ? ` ${count} ${one}s are left out, as their ${those}.` : '';
    const kept = state.set.cutouts.length - inside.edges.filter(e => state.set.cutouts.includes(e.id) && boxParts.cutoutBar(b, e) !== 'plate').length; // a lid does not leave them out: they are refused
    $('cutoutNote').textContent = `The depth is measured from the top of the wall or divider.${leftOut(kept, 'cutout', 'wall or divider is not there now or cannot have one', 'walls or dividers are not there now or cannot have one')}`;
    $('floorHoleNote').textContent = `Each is in the middle of its section, to push what is in there up from below.${leftOut(state.set.floorHoles.filter(id => !sections.some(s => s.id === id)).length, 'hole', 'section is not there now', 'sections are not there now')}`; // one in a raised section is refused
    const loose = b.loose && boxParts.looseIn(b), free = loose && boxParts.looseIn({ ...b, lifts: null }), spare = loose?.places.length || 0, fewer = loose && (spare < free.places.length || loose.room !== free.room);
    const extra = !RULES.spareSlots(state.set) || !loose || b.loose.every === null ? '' : `${spare ? ` The extra slots give ${spare === 1 ? 'one more place' : `${spare} more places`} for one.` : loose.room ? ' At this spacing there is no other place for one.' : ` There is no other place for one${fewer ? '' : ' in this box'}.`}${fewer ? ' A section with a lifting floor has none, as a divider there would stand on it.' : ''}`;
    $('looseNote').textContent = `${loose ? 'Each stands on the floor and slides out of its slots from above. Print the fit test first, as the gap in the slots is set under Print and download.' : ''}${extra}${leftOut(state.set.looseDividers.filter(id => !inside.edges.some(e => e.id === id)).length, 'removable divider', 'place is not there now', 'places are not there now')}`.trim();
    const lifting = state.set.liftingFloors.filter(id => sections.some(s => s.id === id)).length;
    $('liftNote').textContent = `${lifting ? 'Each is a loose plate with two upright tabs. Lift both tabs to raise everything on it. Pick its section to see how much room it leaves. Print the fit test first, as the gap around it is set under Print and download.' : ''}${leftOut(state.set.liftingFloors.length - lifting, 'lifting floor', 'section is not there now', 'sections are not there now')}`.trim();
    $('leftOff').textContent = b.trays || b.lid ? `The preview leaves the ${[b.trays && under, b.lid && 'lid'].filter(Boolean).join(' and the ')} off while you work in here.` : '';
    page.trayNotes(b, z);
    for (const o of document.querySelectorAll('[data-plate]')) { o.hidden = !pictured().includes(o.dataset.plate); o.setAttribute('aria-pressed', o.dataset.plate === state.side); }
    const o = opening();
    const words = wording(state.side);
    $('plateNote').textContent = words ? `The text is ${number(words.width)} × ${number(words.height)} mm and goes in the middle. The frame leaves ${number(o.width)} × ${number(o.height)} mm in view.` : '';
    $('opening').textContent = o.width > 0 && o.height > 0 ? `The picture is ${number(o.width)} × ${number(o.height)} mm ${state.side === 'lid' ? `on the lid, clear of its edges${state.set.lidPull === 'none' ? '' : ' and its pull'}` : 'inside the frame'}.` : '';
    $('pullNote').textContent = PULLING[state.set.lidPull];
    const text = lettering();
    $('textNote').textContent = text ? `The text is ${number(text.width)} × ${number(text.height)} mm and sits in the middle of the lid.${!b.lidPattern ? '' : b.text.depth < 0 ? ' It is sunk into a smooth panel, as deep as the pattern is high.' : ' It stands out as far as the pattern, which stops short of it.'}` : '';
    const own = state.set.lidText.trim().replace(/\s+/g, ' ');
    $('lidPictureNote').textContent = `The lid itself is the lowest filament of the picture, and each of the others stands ${Number.isFinite(s) ? `${number(s)} mm ` : ''}higher.${state.set.lidPull === 'ridge' ? ' The ridge changes colour at the same heights.' : ''} A lid has a picture or text, not both.${own && ` Your text “${own}” is kept for when you take the picture off.`}`;
    $('snapped').textContent = Number.isFinite(s + (state.side === 'lid' ? b.lid : t)) ? `${state.side === 'lid' ? `The lid prints as ${number(b.lid)}` : `Prints as ${number(t)}`} mm plus ${number(s)} mm per colour, so every filament change lands exactly between two layers. Use the same height for your first layer.` : '';
  }
  // Whether every number of the box and its trays is one it may be.
  const typedRight = () => SETTINGS.every(s => s.type !== 'number' || s.each === 'face' || s.when && !RULES[s.when](state.set) || (s.each ? state.set.trays : [state.set]).every(of => { const [least, most] = limitsOf(state.set, s); return of[s.name] >= least && of[s.name] <= most; }));
  // What each lifting floor leaves of its section, and how its tabs are held, by the id of
  // the section. Nothing for one that does not fit, as the reason for that says enough.
  function liftNotes() {
    return Object.fromEntries(boxParts.liftsIn(boxOf()).filter(l => l.fits && l.high >= boxParts.liftTab.grip).map(({ section, along, tabs, between, room }) => {
      const flat = between - 2 * boxParts.liftTab.foot, [wide, deep] = [section.x1 - section.x0, section.y1 - section.y0].map((v, i) => number((along === 'x') === !i ? flat : v)), names = along === 'x' ? ['left', 'right'] : ['front', 'back'];
      const HELD = { cutout: 'right against its wall, and a finger reaches it through the cutout', top: 'right against the divider, and a finger reaches it over the top of that', null: `${boxParts.liftTab.finger} mm clear of its wall, for a finger to go behind it` };
      const held = tabs[0].open === tabs[1].open ? `Each tab stands ${HELD[tabs[0].open]}.` : tabs.map((t, i) => `The ${names[i]} tab stands ${HELD[t.open]}.`).join(' ');
      return [section.id, `It leaves ${number(room)} mm of height, and ${wide} × ${deep} mm between its tabs for things to lie flat. ${held}`];
    }));
  }
  // What cannot be chosen for the box as it is, each with what it would need. Not
  // `disabled`, so that the keyboard still reaches it and its reason is read out.
  function offers() {
    const tell = (control, line, needs, text) => {
      control.setAttribute('aria-disabled', !!needs); line.hidden = !needs; line.textContent = needs && text;
      if (needs) control.setAttribute('aria-describedby', line.id); else if (control.getAttribute('aria-describedby') === line.id) control.removeAttribute('aria-describedby');
    };
    for (const b of $('gallery').children) { const needs = checks.styleNeeds(state.set, [state.wall], b.dataset.style); tell(b, b.lastChild, needs, `Needs ${needs}`); }
    const every = checks.styleNeeds(state.set, SIDES, state.set.walls[state.wall]), lid = state.set.lid ? '' : checks.lidNeeds(state.set); // one that is on can always be taken off
    tell($('everyWall'), $('everyNeeds'), every, `To have this style on every wall, the box needs ${every}.`);
    tell($('lid'), $('lidNeeds'), lid, `A sliding lid does not fit. The box needs ${lid}.`);
  }
  const offered = control => control.getAttribute('aria-disabled') !== 'true';
  function summaries() {
    const b = boxOf(), n = boxParts.insideOf(b).sections.length, put = (id, text) => { $('sum-' + id).textContent = text; };
    put('box', `${number(b.width)} × ${number(b.depth)} × ${number(b.height)} mm`);
    put('inside', n > 1 ? `${n} sections` : 'One open space');
    const trays = boxParts.traysIn(b), each = [...new Set(state.set.trays.map((_, i) => page.trayText(trays, i)))]; put('tray', !b.trays ? 'None' : trays.length === 1 ? each[0] : `${trays.length} trays${each.length > 1 ? '' : `, ${page.sectionsIn(trays[0])} each`}`);
    put('lid', !state.set.lid ? 'None' : ['Sliding', b.lidPattern && STYLES[state.set.lidPattern].toLowerCase(), b.lidPicture && 'picture', b.text && `“${state.set.lidText.trim().replace(/\s+/g, ' ')}”`].filter(Boolean).join(', '));
    put('walls', [...new Set(SIDES.map(s => STYLES[state.set.walls[s]]))].join(', '));
    put('picture', !plated().length ? 'On the lid' : (plated().length === 4 ? ['all four walls', ...pictured().slice(4)] : pictured()).map((s, i) => i ? s : s[0].toUpperCase() + s.slice(1)).join(' and '));
    put('filaments', `${state.set.inks.filter(f => f.on).length} to choose from`);
    put('save', $('designName').value.trim() || 'Not named yet');
    const all = state.PARTS.length, sound = state.PARTS.filter(p => isSound(p.mesh)).length;
    if (!state.wrong && all) put('print', `Ready, ${sound < all ? `${sound} of ` : ''}${all} part${all === 1 ? '' : 's'}`);
  }

  return { notes, liftNotes, offers, summaries, typedRight, offered };
}
