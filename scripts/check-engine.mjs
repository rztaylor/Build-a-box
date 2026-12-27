// The checks of how the engine turns a picture or text into colours, run by check.mjs: the
// filaments and the print order that are chosen by hand, and text on a faceplate.
import { engine } from './load-maker.mjs';
import { picture, wording, INKS, textOptions } from './check-samples.mjs';

// Filaments chosen by hand stay with their colour of the picture, whatever the order of
// the filaments and if it has shifted a little, and a colour that is gone is reported.
// So does an order chosen by hand, but a background it does not know goes to the bottom.
export function checkMatches() {
  const convert = (overrides, filaments = INKS, order = []) => engine.convert({ ...picture(40, 30), imageKey: 'matches', options: { colours: 0, filaments, overrides, order, keepDrawn: true, smoothing: 0.3, minimum: 0.8, speck: 0.6, width: 40, height: 30, thickness: 2, step: 1 } });
  const inkFor = (out, hex) => out.colours.find(c => c.hex === hex)?.filament, faults = [], [, blue, green] = INKS;
  for (const [what, hex, filaments] of [['the same list', blue.hex], ['a list in another order', blue.hex, [...INKS].reverse()], ['a shade that has shifted', '#2157a7']]) {
    const out = convert({ [hex]: green.id }, filaments);
    if (inkFor(out, blue.hex) !== green.id || out.unmatched.length) faults.push(`a filament chosen by hand is lost with ${what}`);
  }
  // Two for one colour, as when it was another shade before: the nearer one has it.
  const two = convert({ '#2157a7': INKS[0].id, [blue.hex]: green.id }), taken = two.colours.find(c => c.hex === blue.hex);
  if (taken.filament !== green.id || taken.chosen !== blue.hex || two.unmatched.join() !== '#2157a7') faults.push('of two filaments chosen for one colour, the wrong one is used or the other is not reported');
  for (const [hex, far] of [[blue.hex, false], ['#2157a7', false], ['#275db0', true]]) {
    const { colours, unmatched } = convert({ [hex]: green.id });
    if (unmatched.length || colours.find(c => c.chosen === hex)?.shifted !== far) faults.push(`a filament chosen for ${hex} is used for ${blue.hex}, and it is not said whether that looks the same`);
  }
  const levels = (order, filaments, overrides = {}) => convert(overrides, filaments, order).levels.map(l => l.filament).join(), auto = levels([]).split(','), [ground, a, b, c] = auto;
  const more = [...INKS, { id: 'new', hex: '#ff00ff' }], groundHex = INKS.find(k => k.id === ground).hex; // to match the background with
  const rest = INKS.filter(k => k.id !== ground), [next] = levels([], rest).split(','), others = rest.map(k => k.id).filter(id => id !== next);
  for (const [what, got, wanted] of [
    ['naming every filament', levels([c, ground, b, a]), [c, ground, b, a]], ['naming more than are used', levels([c, ground, 'x', b, a]), [c, ground, b, a]],
    ['that leaves one out', levels([ground, c, b]), [ground, a, c, b]], ['that leaves the background out', levels([c, b, a]), [ground, c, b, a]],
    ['set before the background is matched with a filament that was not in use', levels([ground, b, a, c], more, { [groundHex]: 'new' }), ['new', b, a, c]],
    ['whose background is not ticked', levels([ground, ...others, next], rest).split(',')[0], [next]],
  ]) {
    if (got !== wanted.join()) faults.push(`an order ${what} gives ${got} and not ${wanted}`);
  }
  const { unmatched, colours } = convert({ '#ff00ff': green.id });
  if (unmatched.join() !== '#ff00ff' || colours.some(c => c.filament !== INKS.find(k => k.hex === c.hex)?.id)) faults.push('a colour that is not in the picture changes its filaments, or is not reported');
  return faults;
}
// Text on a faceplate has the two filaments chosen for it, in the order of its style,
// whatever they are and however little text there is. Not a full stop of it goes.
export function checkWording() {
  const faults = [], [white, blue, , black] = INKS, twin = { id: 'twin', hex: '#f3f2ed' };
  const convert = (size, changes, [width, height] = [50, 20]) => engine.convert({ ...wording(width, height, size), imageKey: `words ${size} ${width}`, options: { ...textOptions(changes), filaments: [...INKS, twin], keepDrawn: true, width, height, thickness: 2, step: 1 } });
  const all = [white, twin, blue]; // two of them alike
  for (const ink of all) for (const ground of all) for (const plateTextStyle of ['raised', 'inset']) {
    if (ink === ground) continue;
    const { levels, open, forced } = convert(1, { plateInk: ink.id, plateGround: ground.id, plateTextStyle }), wanted = [ground.id, ink.id];
    if (levels.map(l => l.filament).join() !== (plateTextStyle === 'raised' ? wanted : wanted.reverse()).join() || open || forced) faults.push(`${plateTextStyle} text in ${ink.id} on ${ground.id} has ${levels.map(l => l.filament)}, with ${open} open edges`);
  }
  const bare = convert(0, { plateInk: blue.id, plateGround: black.id }); if (bare.levels.map(l => l.filament).join() !== black.id) faults.push('a faceplate without text is not in its background colour');
  const chosen = { plateInk: blue.id, plateGround: white.id }, pieces = ({ map, W, H }) => { // how many there are of the text
    const seen = new Uint8Array(map.length); let n = 0;
    map.forEach((v, i) => { if (!v || seen[i]) return; n++; for (const todo = [i]; todo.length;) { const j = todo.pop(), x = j % W; if (seen[j] || !map[j]) continue; seen[j] = 1; if (x) todo.push(j - 1); if (x < W - 1) todo.push(j + 1); if (j >= W) todo.push(j - W); if (j < W * (H - 1)) todo.push(j + W); } });
    return n;
  };
  for (const [size, room] of [[0.25, [145, 85]], [0.25, [386, 386]], [1, [50, 20]]]) { const n = pieces(convert(size, chosen, room)); if (n < 4) faults.push(`text of size ${size} has ${n} pieces, and not all 4`); }
  return faults;
}
