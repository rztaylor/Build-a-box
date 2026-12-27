// The rules on the pattern or picture on the lid: whether there is room for it beside the pull and
// the text, and what would make some.
function makeLidChecks({
  missing, pictureRoom, LEAST_PICTURE, lack, patternLack, ENOUGH, recessLacks, settingOf, WAYS,
  number, widerLines, linesOf, upTo, inWords, capital,
}, rules) {
  // The pulls that would do instead, each with what it is called. The other two take up more.
  const otherPulls = (b, fits) => [['ridge', 'the rounded ridge'], ['none', 'no pull']].filter(([pull]) => pull !== b.pull && fits({ ...b, pull }));
  // What is wrong with it, and by how much: the `lines` of a pattern are too wide for its
  // repeat, or the lid is not deep enough to have `room` for a whole one, or for a picture.
  function lidDecorLacks(set) {
    const b = boxFrom(set), { size, line } = b.lidPattern || {};
    if (!b.lidPattern) return { lines: 0, room: b.lidPicture ? missing(pictureRoom(b).height, LEAST_PICTURE) : 0 };
    return { lines: RULES.lidPatternLine(set) ? lack(size * 0.7, line) : 0, room: missing(0, patternLack(b, Math.min(ENOUGH, size))) };
  }
  // Each of those as a fault, with the ways out. Each way is tried. It must clear the fault by
  // itself, make the other one no worse and bring no other reason, about the trays or the
  // recesses either. What is wrong with something else already has a reason of its own. None
  // of the ways takes room from the text, so that is left out, and a picture has none.
  // `faces` are those that `faults` was given.
  function lidDecorFaults(set, faces) {
    const now = lidDecorLacks(set), b = boxFrom(set), found = [];
    if (!now.lines && !now.room) return found;
    const held = rules.looseFits(set), lacks = recessLacks(b), rest = { lidDecor: 'none', lidText: '', recesses: false, ...rules.liftsWrong(set) && { liftingFloors: [] } }, trays = rules.trayFaultsIn(set);
    // By the kind of thing that does not fit, or by their first sentence without its numbers,
    // as how many there are and their ways out differ with the size.
    const reasons = set => rules.otherFaults({ ...set, ...rest }, null, faces, true).map(f => f.line?.list || f.text.split('. ')[0].replace(/[\d.]+/g, '')), known = reasons(set);
    const within = ([name, v]) => { const s = settingOf(name), [least, most] = s?.type === 'number' ? limitsOf(set, s) : []; return !(v < least || v > most); };
    const clears = (kind, changes) => {
      const next = { ...set, ...changes }, then = lidDecorLacks(next);
      return Object.entries(changes).every(within) && !then[kind] && Object.keys(now).every(k => then[k] <= now[k]) && Object.entries(recessLacks(boxFrom(next))).every(([k, v]) => !v || lacks[k]) && (!held || rules.looseFits(next))
        && rules.sound({ ...next, ...rest }, null, faces, trays, known.length) && (!known.length || reasons(next).every(why => known.includes(why)));
    };
    if (now.lines) {
      const thinner = clears('lines', { lidPatternLine: Math.floor(set.lidPatternSize * 7 + 1e-4) / 10 }), bigger = clears('lines', { lidPatternSize: Math.ceil(set.lidPatternLine / 0.35 - 1e-4) / 2 });
      fault('The lines of the lid’s pattern are too wide for its size.', [thinner && ['lidPatternLine', 'make them thinner'], bigger && ['lidPatternSize', thinner ? 'the pattern bigger' : 'make the pattern bigger']], ' or ');
    }
    if (now.room) {
      const ways = [], picture = b.lidPicture, offer = (id, changes, words) => { if (clears('room', changes)) ways.push([id, words]); }, rows = WAYS[1];
      const least = settingOf('lidPatternSize').min, size = Array.from({ length: 2 * (ENOUGH - least) + 1 }, (_, i) => ENOUGH - i / 2).find(v => !picture && v < set.lidPatternSize && !missing(0, patternLack(b, v)));
      if (size) offer('lidPatternSize', { lidPatternSize: size }, `make the size of one repeat ${number(size)} mm or less`);
      if (RULES.bySection(set)) { const { changes, text } = widerLines(set, rows, [{ size: 'depth', lines: [0, linesOf(set, rows) - 1] }], measured(set).depth + now.room); offer('sectionSizes', changes, text); }
      else offer('depth', { depth: upTo(set.depth + now.room) }, `give the box ${inWords(set, { depth: b.depth + now.room })}`);
      const pulls = otherPulls(b, ({ pull }) => clears('room', { lidPull: pull }));
      if (pulls.length) ways.push(['lidPull', `choose ${pulls.map(([, name]) => name).join(' or ')}`]);
      // Taking a picture off is offered beside the others, as the reason then stands by the choice
      // of it. But it brings the lid's text back, and nobody can say yet whether that fits.
      if (picture && !set.lidText.trim()) offer('lidDecor', { lidDecor: 'none' }, 'take the picture off');
      fault(picture ? `From front to back, the lid has ${number(Math.max(0, pictureRoom(b).height))} mm for a picture, which needs ${LEAST_PICTURE} mm.` : 'The lid has no room for one whole repeat of its pattern.', ways, ', or ', ways.some(([id]) => id === 'sectionSizes') && { line: { of: rows.count } });
    }
    return found;

    // To take the pattern off always helps, but is only offered if nothing else does. So it is with a picture.
    function fault(text, offered, or, more) {
      const ways = offered.filter(Boolean); if (!ways.length) ways.push(['lidDecor', `take the ${b.lidPicture ? 'picture' : 'pattern'} off`]);
      const words = ways.map(way => way[1]), last = words.pop();
      found.push({ ids: ways.map(way => way[0]).sort((a, b) => (b === 'lidDecor') - (a === 'lidDecor')), lid: true, text: `${text} ${capital(words.length ? `${words.join(', ')}${or}${last}` : last)}.`, ...more });
    }
  }

  return { otherPulls, lidDecorLacks, lidDecorFaults };
}
