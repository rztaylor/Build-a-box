// The dividers that can be taken out: which plates and slots a box has, whether each is held, and
// the plates as parts.
function makeDividers({
  RIM, LEAN, ledgeAt, sideOf, insideOf, floorOf, lying, cutoutOn, plateTop, arc, along, sloped, solid,
  alike,
}) {
  const { abs, min, max, hypot, sqrt, PI } = Math;
  // Such a divider is a flat plate that slides from above into two upright slots, and stands
  // on the floor. `b.loose` has the ids of the edges that are removable, `at`, and how far
  // apart extra slots are, `every`, or null for none, or it is null itself. The slots are as
  // `deep` as the gap at both ends and the first of HOLDS for which there is room at every
  // one of them. So much of a plate stays in, even if it is pushed right over to its other
  // end. BEHIND is the least that is left of a wall or divider behind a slot, or between it
  // and what is beside it.
  const HOLDS = [1, 0.5], BEHIND = 0.8, slotWidth = b => b.divider + 2 * b.gap, slotDepth = (b, hold) => hold + 2 * b.gap;
  // How thick the wall or divider that a slot is in must be, besides a ledge along it. The
  // plate must also get past the rim that holds a lid, which leans in over the wall, with
  // half the gap to spare.
  function thickFor(b, { side, both }, hold = HOLDS.at(-1)) {
    const deep = slotDepth(b, hold);
    return both ? 2 * deep + BEHIND : deep + (b.lid && side && side !== 'front' ? RIM + LEAN - b.gap / 2 : BEHIND) - ledgeAt(b, side);
  }
  // The posts where dividers meet, each with those that come to it: `front` and `back`, which
  // run along y, and `left` and `right`. Also the posts at the start and the end of each
  // divider, null for an outside wall. Where one ends is looked for from its own column or
  // row on, as half typed sizes can give several lines the same place.
  function postsOf({ columns, rows, edges }) {
    const posts = new Map(), ends = new Map(), last = (lines, from, to) => lines.findIndex((line, i) => i >= from && line.to === to);
    const at = (c, r, side, e) => {
      if (c < 0 || r < 0 || c >= columns.length - 1 || r >= rows.length - 1) return null;
      const key = c + ',' + r; if (!posts.has(key)) posts.set(key, { x0: columns[c].to, y0: rows[r].to, x1: columns[c + 1].from, y1: rows[r + 1].from });
      return Object.assign(posts.get(key), { [side]: e });
    };
    for (const e of edges) if (!sideOf(e)) {
      const [c, r] = e.id.slice(1).split(',').map(Number);
      ends.set(e, e.along === 'y' ? [at(c, r - 1, 'back', e), at(c, last(rows, r, e.y1), 'front', e)] : [at(c - 1, r, 'right', e), at(last(columns, c, e.x1), r, 'left', e)]);
    }
    return { posts: [...posts.values()], ends };
  }
  // Everything about the removable dividers of a box, or null if it has none:
  //   plates    each with the edges it is made of, `run`, the way it runs, `along`, where it
  //             `starts` and `stops` there, how far across it is, `at`, and its `pieces` of
  //             floor, { from, to, floor }. Edges in one line are one plate if nothing fixed
  //             runs across between them
  //   places    where a plate could stand instead, just as it is, in extra slots, and
  //             `room`, whether any spacing would give one. There are none in a section with
  //             a lifting floor, as a plate would stand on that
  //   slots     all of them, those of the places too: `area`, [x0, y0, x1, y1], down to
  //             `floor`, the outside wall it is in, `side`, if one, `both` if there is
  //             another right behind it, and `ids`, the edges it is for, none for an extra one
  //   deep      how deep the slots are, and `hold`, which of HOLDS that is for
  //   cuts      rectangles to lay on the box, with every divider still in it
  // and the edges that cannot be as asked: those that are `meeting` another removable one,
  // those with something fixed on only one side of an end, `half` held, and fixed ones left
  // standing `alone`, without a hold on any outside wall. The rules refuse a box with any.
  function looseIn(b) {
    const inside = insideOf(b), { sections, edges, space } = inside, dividers = edges.filter(e => !sideOf(e)), loose = new Set(dividers.filter(e => b.loose?.at.includes(e.id)));
    if (!loose.size) return null;
    const { posts, ends } = postsOf(inside), meeting = new Set(), half = new Set(), wide = slotWidth(b), floors = new Map(sections.map(s => [s.id, floorOf(b, s)]));
    for (const p of posts) {
      const lines = [[p.front, p.back], [p.left, p.right]].map(pair => pair.filter(Boolean)), own = lines.map(line => line.filter(e => loose.has(e)));
      if (own[0].length && own[1].length) for (const e of own.flat()) meeting.add(e);
      else if (own.flat().length) {
        const n = own[0].length ? 0 : 1, [beside, ...more] = lines[1 - n];
        if (!more.length) if (own[n].length === 2) p.passes = beside; else half.add(own[n][0]); // it goes past a fixed one that ends there
      }
    }
    const held = new Set(), next = dividers.filter(e => !loose.has(e) && ends.get(e).includes(null));
    for (const e of next) if (!held.has(e)) { held.add(e); for (const p of ends.get(e)) if (p && !p.passes) next.push(...[p.front, p.back, p.left, p.right].filter(f => f && !loose.has(f))); }
    const alone = dividers.filter(e => !loose.has(e) && !held.has(e)), cuts = [], slots = [];

    // The two slots of a plate that would stand here. `lines` are the first and the last of
    // the columns or rows that it runs along.
    const addSlots = (along, middle, from, to, lines, floor0, floor1, ids) => [[from, floor0, lines[0] - 1, -1], [to, floor1, lines[1], 1]].forEach(([face, floor, line, way]) => {
      const wall = [-1, inside[along === 'x' ? 'columns' : 'rows'].length - 1].indexOf(line);
      slots.push({ along, face, way, middle, floor, side: wall < 0 ? null : along === 'x' ? ['left', 'right'][wall] : ['front', 'back'][wall], both: false, ids, host: along + line });
    });
    const linesOf = (along, { column, row, across, down }) => along === 'x' ? [column, column + across - 1] : [row, row + down - 1];
    const plates = [...loose].filter(e => !ends.get(e)[0]?.passes).map(first => {
      const { along } = first, v = along === 'x' ? 'y' : 'x', run = [first], pieces = [], add = (from, to, floor) => { if (pieces.at(-1)?.floor === floor) pieces.at(-1).to = to; else pieces.push({ from, to, floor }); };
      const floorBy = e => max(...e.between.map(id => floors.get(id)));
      add(first[along + 0], first[along + 1], floorBy(first));
      for (let p, e; p = ends.get(run.at(-1))[1], e = p?.passes && (along === 'x' ? p.right : p.back), e && !run.includes(e);) {
        const high = max(floorBy(run.at(-1)), floorBy(e)), after = p.passes[v + 0] > p[v + 0];
        cuts.push([p.x0, p.y0, p.x1, p.y1, high], [...lying(along, p[along + 0], after ? p[v + 1] : p[v + 0] - b.gap, p[along + 1], after ? p[v + 1] + b.gap : p[v + 0]), high]); // and the end of the fixed one, a gap short of the plate
        add(p[along + 0], p[along + 1], high); add(e[along + 0], e[along + 1], floorBy(e)); run.push(e);
      }
      for (const e of run) cuts.push([e.x0, e.y0, e.x1, e.y1, floorBy(e)]);
      const starts = first[along + 0], stops = run.at(-1)[along + 1], beside = e => sections.filter(s => e.between.includes(s.id)).map(s => linesOf(along, s)), lines = [max(...beside(first).map(l => l[0])), min(...beside(run.at(-1)).map(l => l[1]))];
      addSlots(along, (first[v + 0] + first[v + 1]) / 2, starts, stops, lines, pieces[0].floor, pieces.at(-1).floor, run.map(e => e.id));
      return { run, along, starts, stops, at: first[v + 0], pieces, like: pieces.length > 1 ? null : [along, ...lines, pieces[0].floor].join() };
    });
    // A place is in a section that is as long as a plate and has its floor, with nothing
    // removable at either end. They are counted from the left or the front of the inside,
    // and go no further than that, however big a section is typed.
    const places = [], likes = new Set(plates.map(p => p.like)), each = b.loose.every > max(wide, 0) + BEHIND - 1e-6 ? b.loose.every : 0; let room = false;
    if (b.loose.every !== null) for (const s of sections.filter(s => !b.lifts?.at.includes(s.id))) for (const along of ['x', 'y']) {
      const lines = linesOf(along, s), floor = floors.get(s.id);
      if (!likes.has([along, ...lines, floor].join())) continue;
      const v = along === 'x' ? 'y' : 'x', hosts = edges.filter(e => e.along === v && e.between.includes(s.id)), cut = hosts.map(e => cutoutOn(b, e)).filter(Boolean), [origin, size] = along === 'x' ? [space.front, space.depth] : [space.left, space.width];
      if (hosts.some(e => loose.has(e))) continue;
      const clear = wide / 2 + BEHIND, [from, to, low, high] = [s[along + 0], s[along + 1], max(s[v + 0], origin) + b.gap + clear, min(s[v + 1], origin + size) - b.gap - clear], barred = at => cut.some(c => at > c[v + 0] - clear + 1e-6 && at < c[v + 1] + clear - 1e-6);
      room ||= [low, ...cut.map(c => c[v + 1] + clear)].some(at => at <= high + 1e-6 && !barred(at));
      if (each) for (let n = Math.ceil((low - origin) / each - 1e-6), at; at = origin + n * each, at <= high + 1e-6; n++) {
        if (barred(at)) continue;
        addSlots(along, at, from, to, lines, floor, floor, []); places.push({ along, starts: from, stops: to, at: at - b.divider / 2, pieces: [{ from, to, floor }] });
      }
    }
    const hosts = new Map(); for (const s of slots) if (!s.side) hosts.set(s.host, [...hosts.get(s.host) || [], s]);
    for (const list of hosts.values()) for (const s of list) s.both = list.some(other => other.way !== s.way && abs(other.middle - s.middle) < wide + BEHIND);
    const hold = HOLDS.find(hold => slots.every(s => (s.side ? b.wall : b.divider) >= thickFor(b, s, hold) - 1e-6)) || HOLDS.at(-1), deep = slotDepth(b, hold);
    for (const s of slots) s.area = lying(s.along, min(s.face, s.face + s.way * deep), s.middle - wide / 2, max(s.face, s.face + s.way * deep), s.middle + wide / 2);
    return { plates, places, room, slots, hold, deep, cuts: [...cuts, ...slots.map(s => [...s.area, s.floor])], meeting: [...meeting], half: [...half], alone };
  }
  // What a plate looks like as it lies: its length and height, where its lower edge is cut
  // away to stand on a higher floor, `notches`, and its cutouts, each by its middle. Also
  // where it `starts` in the box, and its `low`est floor.
  function shapeOf(b, { run, starts, stops, pieces }, deep) {
    const reach = deep - b.gap, start = starts - reach, length = stops - starts + 2 * reach, low = min(...pieces.map(p => p.floor));
    return {
      length, height: plateTop(b) - low, start, low,
      notches: pieces.filter(p => p.floor > low).map(p => [p.from === starts ? 0 : p.from - b.gap - start, p.to === stops ? length : p.to + b.gap - start, p.floor - low]),
      cuts: run.map(e => cutoutOn(b, e)).filter(Boolean).map(c => c.middle - start),
    };
  }
  // Lies flat, its lower edge in front. A cutout is a rectangle whose edge is moved onto the
  // U, which is the same at every height.
  function panel(b, { length: L, height: H, notches, cuts }) {
    const { width, depth } = b.cutouts || {}, round = min(width / 2, depth), foot = H - depth;
    const slopes = cuts.map(middle => {
      const [x0, x1] = [middle - width / 2, middle + width / 2], steps = Math.ceil(PI / 4 / sqrt(0.1 / round)), corner = (x, from) => arc(x, foot + round, round, round, from, from + 90, steps);
      const curve = [[x0, H], ...corner(x0 + round, 180), ...corner(x1 - round, 270), [x1, H]].filter((p, i, all) => !i || hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-3);
      return { edges: along([[x0, H], [x0, foot], [x1, foot], [x1, H]], curve.length), start: curve, end: curve, from: 0, to: 1 };
    });
    const { pins, bend } = sloped(slopes), rects = [[0, 0, L, H, b.divider], ...notches.map(([x0, x1, high]) => [x0, 0, x1, high, 0]), ...cuts.map(middle => [middle - width / 2, foot, middle + width / 2, H, 0])];
    return solid(rects, { pins, bend: p => bend(p) || p });
  }
  // The plates of a box, given what looseIn found, each with the `id` of an edge it goes in.
  // The mesh has its `places`.
  function panels(b, { plates, deep }) {
    return alike(plates.map(p => {
      const shape = shapeOf(b, p, deep), { length, height, notches, cuts, start, low } = shape;
      return {
        id: p.run[0].id, shape, along: p.along, at: p.along === 'x' ? [start, p.at, low] : [p.at, start, low], own: [length, height, notches, cuts],
        back: [length, height, notches.map(([x0, x1, high]) => [length - x1, length - x0, high]).reverse(), cuts.map(x => length - x).reverse()],
      };
    })).map(({ id, shape, places }) => ({ id, mesh: { ...panel(b, shape), places } }));
  }

  return { slotWidth, BEHIND, HOLDS, slotDepth, thickFor, postsOf, looseIn, panels };
}
