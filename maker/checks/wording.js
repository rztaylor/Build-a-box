// What the rules share: the least room of each kind, how a size is rounded and compared, and how
// what a box needs and the ways out of a fault are put into words. It decides nothing itself.
function makeWording() {
  // The least room above the floor, and above a raised front row. It is enough for a
  // few coins or cards, and lets a box with the usual floor and lid be 12 mm high.
  const ROOM = 5;
  // A patterned wall must show one whole repeat standing out in full, and so must a
  // patterned lid. This much is enough for any size of repeat, though: how much of a big
  // one shows is a matter of taste, and every wall 40 mm high has it, even under the
  // thickest lid.
  const ENOUGH = 24;
  // A picture on the lid must be this deep, as the opening of a faceplate must. The lid is
  // always wide enough for that.
  const LEAST_PICTURE = 20;
  // The thinnest walls that can carry a sliding lid.
  const LID_WALL = 3;
  // Text on a faceplate keeps this much clear of the frame on every side, in mm.
  const CLEAR = 1;
  const number = v => String(Math.round(v * 100) / 100);
  // The same for a size that must just do: rounded up if `way` is 1, and down if it is -1.
  const rounded = (v, way) => number(way * Math.ceil(way * v * 100 - 1e-4) / 100);
  const capital = text => text[0].toUpperCase() + text.slice(1);
  // How much too small something is, if at all. Less than can be measured is not.
  const lack = (has, least) => least - has > 1e-6 ? least - has : 0;

  const SPOKEN = ['height', 'width', 'depth']; // the order sizes are given in
  // What the box needs, as sizes to type in. `needs` has them for the outside, and
  // `why` may have what a size is for, to go straight after it. If it needs thicker
  // walls, those add to the outside of a box measured inside, and may even be enough. By
  // section, several columns or rows have no one size to type in, so what they must come
  // to is given for the outside, as the page shows it.
  function inWords(set, needs, why = {}) {
    const less = set.sizeBy === 'outside' ? {} : allowance({ ...set, ...needs.wall && { wall: needs.wall } }), typed = k => needs[k] - (less[k] || 0), now = measured(set);
    const several = k => RULES.bySection(set) && WAYS.some(way => way.size === k && linesOf(set, way) > 1), size = v => `${rounded(v, 1)} mm`;
    const each = SPOKEN.filter(k => k in needs && lack(now[k], typed(k))).map(k => (several(k) ? `a ${k} of ${size(needs[k])} on the outside` : `a ${k} of ${size(typed(k))}${k in less ? ' inside' : ''}`) + (why[k] || ''));
    if (needs.wall) each.push(`outer walls ${needs.wall} mm thick (under Box dimensions, Fine-tune)`);
    const last = each.pop();
    return each.length ? `${each.join(', ')} and ${last}` : last;
  }

  // ---------- what columns and rows are called ----------
  const WAYS = [
    { count: 'columns', list: 'columnWidths', size: 'width', one: 'column', wide: 'wide', named: columnName },
    { count: 'rows', list: 'rowDepths', size: 'depth', one: 'row', wide: 'deep', named: rowName },
  ];
  // The same for the tray that is `at` this place in the list, which has settings of its own.
  // `of` is what its layout calls them, as in that of the box, and `its` what to call it.
  const trayName = (set, at) => set.trays.length > 1 ? `tray ${at + 1}` : 'the tray', those = set => set.trays.length > 1 ? 'trays' : 'tray';
  const trayWays = (set, at) => WAYS.map(way => ({ ...way, tray: true, at, its: ` of ${trayName(set, at)}`, of: way.count, count: way.size === 'width' ? 'trayColumns' : 'trayRows', list: way.size === 'width' ? 'trayColumnWidths' : 'trayRowDepths', named: i => `${way.named(i)} of ${trayName(set, at)}` }));
  const holderOf = (set, { tray, at }) => tray ? set.trays[at] : set; // what has the settings for them
  const linesOf = (set, { count, tray, at }) => tray ? linesIn(set.trays[at][count]) : set.dividers ? linesIn(set[count]) : 1; // how many there are
  const settingOf = name => SETTINGS.find(s => s.name === name);
  // The number to use instead, as an offer in words. "Fewer columns" is the next one down.
  const useText = (n, now, one) => `use ${n === now + 1 ? `more ${one}s` : n === now - 1 ? `fewer ${one}s` : `${n} ${one}${n > 1 ? 's' : ''}`}`;
  const asOffer = ways => { const last = ways.at(-1), text = ways.length > 1 ? `${ways.slice(0, -1).join(', ')} or ${last}` : last; return `${capital(text)}.`; };
  const COUNTS = Array.from({ length: MOST_LINES }, (_, i) => i + 1);
  const upTo = v => Math.ceil(v * 100 - 1e-4) / 100;
  const boxText = (set, size, v) => `give the box a ${size} of ${number(v)} mm${set.sizeBy === 'outside' ? '' : ' inside'}`;
  // The ways out in words, the last of which always is to take off what is at fault.
  function orTakeOff(ways, one, them = one ? 'this one' : 'these') {
    const words = [...ways, `take ${them} off`], last = words.pop();
    return `${capital(words.length ? `${words.join(', ')}, or ${last}` : last)}.`;
  }

  return {
    ROOM, ENOUGH, LEAST_PICTURE, LID_WALL, CLEAR, number, rounded, capital, lack, SPOKEN, inWords,
    WAYS, those, trayName, trayWays, holderOf, linesOf, settingOf, useText, asOffer, COUNTS, upTo,
    boxText, orTakeOff,
  };
}
