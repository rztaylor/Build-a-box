// The check of the list of parts, run by check.mjs: that each design lists the
// right parts under the right names, that a part's printed size is measured
// properly, that together, taken apart and alone each show the right things in
// the right places, which view is kept when the parts or the section change, and
// which parts are too big for the printer's bed.
// checkUnsound looks at what is said of parts with gaps or forced fills.
// Both are given the maker's own functions and say what is wrong, if anything.
import { deepStrictEqual as same, ok } from 'node:assert';

export function checkParts({ partsToDraw, printedSize, viewsOf, viewFor, fitOnBed, wordsForFit, soundBed, partsOf, colours }) {
  const every = style => ({ front: style, right: style, back: style, left: style });
  const keys = list => list.map(p => p.key), near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-3);
  const joined = partsOf({ lid: 3, walls: every('plate') }), open = partsOf({}), one = partsOf({ walls: { ...every('plain'), front: 'plate' } });
  const [W, D, H] = [160, 80, 100], inPlace = (list, view, hidden) => partsToDraw(list, view, hidden);
  // The lowest and highest corners of a part where the viewer would draw it: x to
  // the right, y up and z towards you, with the front wall's face at z = 0.
  function boundsOf({ positions: p, upright, spin: [c, s] = [1, 0], shift }) {
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) {
      const [x, y, z] = upright ? [p[i], p[i + 2], -p[i + 1]] : [p[i], p[i + 1], p[i + 2]];
      [c * x + s * z, y, c * z - s * x].forEach((v, k) => { low[k] = Math.min(low[k], v + shift[k]); high[k] = Math.max(high[k], v + shift[k]); });
    }
    return { low, high };
  }
  // The same as seen from outside a wall: along it from its left end, up it, and out
  // from its face. Each is the lowest and the highest.
  function onWall(side, mesh) {
    const { low: [x0, y0, z0], high: [x1, y1, z1] } = boundsOf(mesh);
    const [along, out] = { front: [[x0, x1], [z0, z1]], right: [[-z1, -z0], [x0 - W, x1 - W]], back: [[W - x1, W - x0], [-z1 - D, -z0 - D]], left: [[D + z0, D + z1], [-x1, -x0]] }[side];
    return { along, up: [y0, y1], out, run: ['front', 'back'].includes(side) ? W : D };
  }

  const tests = {
    'the printed size is measured from the lowest corner to the highest': () => {
      same(printedSize(new Float32Array([-2, 0, 1, 3, 8, 1, 0, 4, 5])), [5, 8, 4]);
    },
    'the size and weight listed are those of the part as it prints': () => {
      const box = open.find(p => p.key === 'box');
      ok(near(box.size, [160, 80, 100]), `the box is ${box.size}`);
      ok(box.weight === Math.round(box.mesh.volume / 1000 * 1.24), `the box weighs ${box.weight} g`);
      ok(near(joined.find(p => p.key === 'front').size, [160 - 2 * 3 - 2 * 0.3, 100 - 7 - 0.3 - 3, 2 + joined.find(p => p.key === 'front').mesh.levels.length - 1]), 'a faceplate does not lie flat');
      ok(joined.every(p => p.weight >= 1), 'a part weighs nothing');
    },
    'a design lists the parts it has, and no others': () => {
      same(keys(open), ['box']);
      same(keys(partsOf({ lid: 3 })), ['box', 'lid', 'fitTest']);
      same(keys(one), ['box', 'front', 'cap', 'fitTest']);
      same(keys(joined), ['box', 'lid', 'front', 'right', 'back', 'left', 'cap', 'sideCap', 'frontCap', 'fitTest']);
    },
    'names and files tell similar parts apart': () => {
      same(one.map(p => p.name), ['Box', 'Faceplate', 'Cap', 'Fit test']);
      same(joined.map(p => p.name), ['Box', 'Sliding lid', 'Front faceplate', 'Right faceplate', 'Back faceplate', 'Left faceplate', 'Back cap', 'Left and right cap', 'Front cap', 'Fit test']);
      same(new Set(joined.map(p => p.file)).size, joined.length);
      same(one.find(p => p.key === 'front').file, 'sample-faceplate');
    },
    'a part used more than once says how many to print': () => {
      same(joined.filter(p => p.at.length > 1).map(p => [p.key, p.note]), [['sideCap', 'Print 2']]);
    },
    'together shows every part in its place, and the fit test has none': () => {
      const shown = inPlace(joined, 'together');
      same(shown.length, 1 + 1 + 4 + 4);
      same(inPlace(joined, 'together', ['lid']).length, shown.length - 1);
    },
    'every faceplate and cap sits in the groove of its own wall': () => {
      const strip = 3, frame = 7, gap = 0.3, click = 0.3, lid = 3; // as in the plain sample
      const slots = { front: ['front'], right: ['right'], back: ['back'], left: ['left'], cap: ['back'], sideCap: ['left', 'right'], frontCap: ['front'] };
      for (const [key, sides] of Object.entries(slots)) {
        const [part] = joined.filter(p => p.key === key), drawn = inPlace([part], 'together');
        same(drawn.length, sides.length, `${key} is shown ${drawn.length} times`);
        sides.forEach((side, i) => {
          const { along, up, out, run } = onWall(side, drawn[i]), where = `${key} on the ${side}: ${JSON.stringify({ along, up, out })}`;
          const groove = part.wall ? [strip, H - frame - gap] : [H - frame - gap, H - gap - (key === 'frontCap' ? lid : 0)];
          ok(near([along[0] + along[1]], [run]) && along[0] >= strip - click - 1e-3, `not in the middle of its wall, ${where}`);
          ok(near(up, groove), `not at its height, ${where}`);
          ok(near([out[0]], [gap / 2]), `not against its wall, ${where}`);
        });
      }
    },
    'removable dividers are parts of their own, each copy in its slots': () => {
      const TEE = [[1, 0, 1, 2]], cut = { cutouts: { at: ['x0,0', 'x1,1'], width: 15, depth: 9 } }; // the middle column goes all the way back
      const loose = (at, merged = [], more) => partsOf({ divider: 3, layout: { columns: [null, null, null], rows: [null, null], merged }, loose: { at: at.split(' '), every: null }, ...more }), dividers = list => list.filter(p => p.key.startsWith('divider'));
      const said = list => dividers(list).map(p => [p.key, p.name, p.file, p.note]), turned = loose('x0,0 x0,1 x1,0 x1,1', TEE, cut);
      same(keys(loose('x0,0')), ['box', 'divider-x0,0', 'fitTest']); same(said(loose('x0,0')), [['divider-x0,0', 'Removable divider', 'box-divider', '']]); same(said(loose('x0,0 x1,1')), [['divider-x0,0', 'Removable divider', 'box-divider', 'Print 2']]);
      same(said(loose('x0,0 y2,0')), [['divider-x0,0', 'Removable divider 1', 'box-divider-1', ''], ['divider-y2,0', 'Removable divider 2', 'box-divider-2', '']]); same(said(turned).map(s => s[3]), ['Print 2']);
      ok(viewsOf(loose('x0,0')).includes('apart'));
      for (const list of [loose('x0,0'), loose('y0,0 y1,0 y2,0'), turned]) for (const part of dividers(list)) {
        const [length, height, thick] = part.size; ok(Math.abs(thick - 3) < 1e-3 && part.sections.join() === 'inside', 'it does not lie flat');
        inPlace([part], 'together').forEach((mesh, i) => {
          const { at: [x, y, z], along } = part.mesh.places[i], { low, high } = boundsOf(mesh), [w, d] = along === 'x' ? [length, thick] : [thick, length];
          ok(near([...low, ...high], [x, z, -y - d, x + w, z + height, -y]), `${part.key} is at ${low} to ${high}`);
        });
      }
      // The same plate goes in both ways round: its cutout is in the front half on the left, and in the back half on the right.
      const [plate] = dividers(turned), foot = plate.size[1] - 9, sides = inPlace([plate], 'together').map(mesh => { const at = []; for (let i = 0; i < mesh.positions.length; i += 3) if (Math.abs(mesh.positions[i + 1] - foot) < 1e-3) at.push(-(mesh.shift[2] - mesh.spin[1] * mesh.positions[i])); return (Math.min(...at) + Math.max(...at)) / 2; });
      ok(near(sides, [21.25, 58.75]), `the cutouts are at ${sides}`);
    },
    'lifting floors are parts of their own, each copy lying in its section': () => {
      const lift = (at, more) => partsOf({ layout: { columns: [100, null], rows: [64, null], merged: [[1, 0, 1, 2]] }, width: 174, depth: 108, height: 40, lifts: { at: at.split(' ') }, ...more }), lifting = list => list.filter(p => p.key.startsWith('lift'));
      const said = list => lifting(list).map(p => [p.key, p.name, p.file, p.note]), open = { cutouts: { at: ['left0', 'back1'], width: 25, depth: 20 } }, both = lift('s0,0 s1,0'), turned = lift('s0,0 s1,0', { cutouts: { at: ['y0,0', 'front1'], width: 25, depth: 20 } });
      same(keys(lift('s0,0')), ['box', 'lift-s0,0', 'fitTest']); same(said(lift('s0,0')), [['lift-s0,0', 'Lifting floor', 'box-lifting-floor', '']]); same(said(both), [['lift-s0,0', 'Lifting floor', 'box-lifting-floor', 'Print 2']]);
      same(said(lift('s0,0 s1,0', { cutouts: { ...open.cutouts, at: ['left0'] } })).map(s => s.slice(1)), [['Lifting floor 1', 'box-lifting-floor-1', ''], ['Lifting floor 2', 'box-lifting-floor-2', '']]); ok(viewsOf(both).includes('apart'));
      const seen = new Set();
      for (const list of [both, turned, lift('s0,0 s1,0', open)]) for (const part of lifting(list)) {
        const { positions: p, places } = part.mesh, [L, W] = part.size; ok(part.sections.join() === 'inside');
        inPlace([part], 'together').forEach(({ spin: [c, s], shift }, k) => {
          const { at: [X, Y, Z], along, turned } = places[k]; seen.add(along + !!turned);
          for (let i = 0; i < p.length; i += 3) { // where the corner is in the box, and where the viewer draws it
            const [u, v] = turned ? [L - p[i], W - p[i + 1]] : [p[i], p[i + 1]], [x, y] = along === 'x' ? [X + u, Y + v] : [X + W - v, Y + u];
            ok(Math.abs(c * p[i] - s * p[i + 1] + shift[0] - x) < 1e-3 && Math.abs(-c * p[i + 1] - s * p[i] + shift[2] + y) < 1e-3 && Math.abs(shift[1] - Z) < 1e-3, `${part.key}, ${along} ${turned}`);
          }
        });
      }
      ok(seen.has('xfalse') && seen.has('yfalse') && seen.size > 2, [...seen].join());
    },
    'the lid closes the top of the box, flush with its front': () => {
      const rim = 1.8, click = 0.4; // it slides between two rims, and its springs click into them
      for (const [list, front] of [[joined, 4.3], [partsOf({ lid: 3 }), 0]]) {
        const { low, high } = boundsOf(inPlace(list, 'together').find(m => m.positions === list.find(p => p.key === 'lid').mesh.positions));
        ok(near([low[0] + high[0], low[1], high[2]], [W, H - 3, front]) && low[0] >= rim - click - 1e-3 && low[2] > -D + rim && low[2] < -D + rim + 1, `the lid is at ${low} to ${high}`);
      }
    },
    'a lid and the rims that hold it are the same on a low box as on a high one': () => {
      const above = (height, lid) => { // where the box is, from the lid's underside up
        const p = partsOf({ lid, height }).find(p => p.key === 'box').mesh.positions, list = new Set();
        for (let i = 0; i < p.length; i += 3) if (p[i + 2] > height - lid - 1e-3) list.add([p[i], p[i + 1], p[i + 2] - height].map(v => Math.round(v * 1e3) / 1e3 + 0).join());
        return [...list].sort();
      };
      for (const lid of [2, 3, 6]) {
        const low = partsOf({ lid, height: 15 }), high = partsOf({ lid });
        same(above(15, lid), above(H, lid));
        for (const key of ['lid', 'fitTest']) same(low.find(p => p.key === key).mesh.positions, high.find(p => p.key === key).mesh.positions);
      }
    },
    'the box and its lid are drawn in their own colours': () => {
      same(['box', 'lid', 'cap'].map(key => joined.find(p => p.key === key).look.levels[0].hex), [colours.box, colours.lid, colours.box]);
    },
    'a lid with a picture is drawn in the filaments of its picture, lies with its section open, and is picked like a wall': () => {
      const list = partsOf({ lid: 3, width: 60, depth: 45, height: 40, walls: { ...every('plain'), front: 'plate' }, lidPicture: { step: 0.6 } }), lid = list.find(p => p.key === 'lid');
      same(lid.look.levels.map(l => Math.round(l.to * 10) / 10), [3, 3.6, 4.2, 4.8]); same([lid.look.mark, lid.wall, lid.note, lid.file], [undefined, 'lid', '3 filament changes', 'box-lid']);
      same(['lid', 'picture', 'walls'].map(section => viewFor(list, 'lid', { section })), ['lid', 'lid', 'together']);
      same([viewFor(list, 'front', { wall: 'lid' }), viewFor(list, 'lid', { wall: 'front' }), viewFor(list, 'box', { wall: 'lid' })], ['lid', 'front', 'box']);
      same([joined.find(p => p.key === 'lid').wall, viewFor(joined, 'front', { wall: 'lid' })], [null, 'together']); // without one
    },
    'only a part that is there can be shown, and otherwise the whole box is': () => {
      same([viewsOf(open), viewsOf([])], [['together', 'box'], ['together']]);
      same(viewsOf(one), ['together', 'apart', 'box', 'front', 'cap', 'fitTest']);
      same(viewFor(joined, 'lid'), 'lid');
      same([viewFor(open, 'lid'), viewFor(open, 'apart'), viewFor([], 'box'), viewFor(one, 'right'), viewFor(one, undefined)], Array(5).fill('together'));
    },
    'opening a section keeps a part alone only where it belongs': () => {
      const kept = key => ['box', 'inside', 'lid', 'walls', 'picture'].filter(section => viewFor(joined, key, { section }) === key);
      same(Object.fromEntries(joined.map(p => [p.key, kept(p.key).join()])), {
        box: 'box,inside,walls', lid: 'lid', front: 'walls,picture', right: 'walls,picture', back: 'walls,picture', left: 'walls,picture', cap: 'walls', sideCap: 'walls', frontCap: 'walls', fitTest: '',
      });
      for (const p of joined) for (const section of ['print', 'filaments', 'load', 'save']) same(viewFor(joined, p.key, { section }), p.key);
      same(['together', 'apart'].map(view => viewFor(joined, view, { section: 'inside' })), ['together', 'apart']);
    },
    'picking a wall shows its faceplate if one was alone, and otherwise the box': () => {
      same(viewFor(joined, 'front', { wall: 'right' }), 'right');
      same(viewFor(one, 'front', { wall: 'right' }), 'together'); // it has no faceplate, or not yet
      same(['lid', 'cap', 'fitTest'].map(view => viewFor(joined, view, { wall: 'front' })), Array(3).fill('together'));
      same(['together', 'apart', 'box'].map(view => viewFor(joined, view, { wall: 'left' })), ['together', 'apart', 'box']);
    },
    'trays that are alike are one part, lying in the top of the box and lifted out before the lid, one above the other': () => {
      const layout = { columns: [null, null], rows: [null], merged: [] }, trays = (...depths) => ({ floor: 1.6, wall: 1.6, divider: 1.2, below: 1, clear: 0.5, on: 'ledge', ledge: 3, list: depths.map(depth => ({ depth, layout })) }), high = p => p.at[0].shift[1] + p.at[0].lift;
      for (const more of [{}, { lid: 3 }, { lid: 3, walls: { front: 'plate', right: 'plain', back: 'plain', left: 'plain' }, layout: { columns: [null, null], rows: [null], merged: [] }, lifts: { at: ['s0,0'] } }]) {
        const list = partsOf({ trays: trays(20), ...more }), part = list.find(p => p.key === 'tray-0'), rest = 100 - (more.lid || 0) - 1 - 21.6; same([part.name, part.file, part.sections, part.at.length], ['Lift-out tray', 'box-tray', ['tray'], 1]);
        const [now] = inPlace([part], 'together'); ok(now.shift.every((v, i) => Math.abs(v - [4.5, rest, -4.5][i]) < 1e-6), `${now.shift}`); ok(keys(list).includes('fitTest'));
        const lid = list.find(p => p.key === 'lid'); if (lid) ok(high(lid) > high(part) + part.size[2], `the lid at ${high(lid)} and the tray at ${high(part)}`);
        for (const other of list.filter(p => /^(lift|front)/.test(p.key) && p.at.length)) ok(high(part) > high(other), other.key);
        same([viewFor(list, 'tray-0', { section: 'tray' }), viewFor(list, 'tray-0', { section: 'inside' }), viewFor(list, 'tray-0', { section: 'print' })], ['tray-0', 'together', 'tray-0']);
      }
      const alike = partsOf({ trays: trays(12, 12, 12, 12), lid: 3 }), four = alike.filter(p => p.key.startsWith('tray-')); same(four.map(p => [p.name, p.file, p.at.length]), [['Lift-out tray', 'box-tray', 4]]);
      const ups = view => inPlace(four, view).map(m => m.shift[1]); for (const [view, least] of [['together', 13.6 - 1e-6], ['apart', 13.6 + 5]]) ok(ups(view).every((v, i, all) => !i || all[i - 1] - v >= least), `${view}: ${ups(view)}`); ok(high(alike.find(p => p.key === 'lid')) > Math.max(...ups('apart')) + 13.6);
      const mixed = partsOf({ trays: trays(12, 20, 12, 10) }).filter(p => p.key.startsWith('tray-')); same(mixed.map(p => [p.key, p.name, p.file, p.at.length]), [['tray-0', 'Lift-out trays 1 and 3', 'box-tray-1', 2], ['tray-1', 'Lift-out tray 2', 'box-tray-2', 1], ['tray-3', 'Lift-out tray 4', 'box-tray-4', 1]]);
      const shown = hidden => partsToDraw(mixed, 'together', hidden).length; same([shown([]), shown(['trays']), shown(['tray 1', 'tray 2'])], [4, 0, 2]); // as the page leaves off those above the one being worked on
    },
    'taken apart lifts everything but the box': () => {
      const [together, apart] = ['together', 'apart'].map(view => inPlace(joined, view));
      same(apart.filter((m, i) => m.shift[1] > together[i].shift[1]).length, together.length - 1);
      same([apart[0].shift, apart.length], [together[0].shift, together.length]);
    },
    'a part alone is drawn once, lying as it prints': () => {
      for (const p of joined) {
        const [m, ...more] = inPlace(joined, p.key, ['lid']);
        same([more.length, m.positions, m.upright, m.shift, m.spin], [0, p.mesh.positions, true, [0, 0, 0], undefined]);
      }
    },
    'a part that fits as it lies is left as it is': () => {
      const fits = { turn: 0, over: null };
      same(fitOnBed([100, 50, 30], [220, 210, 250]), fits);
      same(fitOnBed([220, 210, 250], [220, 210, 250]), fits);
      same(fitOnBed([220.00002, 210, 250.00002], [220, 210, 250]), fits); // the mesh is not exact
    },
    'a part that fits only one way round is turned a quarter turn': () => {
      same(fitOnBed([300, 100, 50], [200, 310, 250]), { turn: 90, over: null });
      same(fitOnBed([100, 300, 50], [310, 200, 250]), { turn: 90, over: null });
    },
    'a part that fits no other way is turned to the angle with the most room': () => {
      same(fitOnBed([300, 20, 10], [256, 256, 250]), { turn: 45, over: null });
      same(fitOnBed([20, 300, 10], [256, 256, 250]), { turn: 45, over: null });
      same(fitOnBed([300, 20, 10], [300, 100, 250]), { turn: 0, over: null });
      const { turn, over } = fitOnBed([300, 10, 10], [290, 150, 250]); // nearer to lying along the longer side
      ok(over === null && turn > 0 && turn < 45, `turned ${turn}`);
    },
    'a part that only just fits at an angle still fits': () => {
      same(fitOnBed([300, 20, 10], [226.25, 226.25, 250]), { turn: 45, over: null }); // it needs 226.27
      same(fitOnBed([300, 20, 10], [226.2, 226.2, 250]).over, [73.8, 0, 0]);
    },
    'every angle from 1 to 89 degrees is tried': () => { // at 2 degrees it reaches 71 mm the other way
      same(fitOnBed([2000, 1, 10], [1999.8, 40, 250]), { turn: 1, over: null });
      same(fitOnBed([2000, 1, 10], [40, 1999.8, 250]), { turn: 89, over: null });
    },
    'turning to an angle does not help a long thin bed, a square part or a tall one': () => {
      same(fitOnBed([300, 20, 10], [256, 40, 250]), { turn: 0, over: [44, 0, 0] });
      same(fitOnBed([260, 258, 10], [256, 256, 250]), { turn: 0, over: [4, 2, 0] });
      same(fitOnBed([300, 20, 260], [256, 256, 250]), { turn: 0, over: [44, 0, 10] });
    },
    'an angle given is one at which the part fits, and none is missed': () => {
      let angles = 0;
      for (let w = 100; w <= 400; w += 12.7) for (let d = 5; d <= 300; d += 14.3) for (const bed of [[180, 180, 250], [256, 256, 250], [220, 300, 250], [350, 120, 250]]) {
        // How far past the bed it reaches at an angle, worked out from where its corners go.
        const past = angle => {
          const [c, s] = [Math.cos(angle * Math.PI / 180), Math.sin(angle * Math.PI / 180)], corners = [[0, 0], [w, 0], [0, d], [w, d]].map(([x, y]) => [c * x - s * y, s * x + c * y]);
          return Math.max(...[0, 1].map(i => Math.max(...corners.map(p => p[i])) - Math.min(...corners.map(p => p[i])) - bed[i]));
        };
        const { turn, over } = fitOnBed([w, d, 10], bed), what = `${w} × ${d} on ${bed}: ${turn}`, least = Math.min(...Array.from({ length: 91 }, (_, a) => past(a)));
        ok(over ? least > 0.049 : past(turn) < 0.051, what);
        if (turn % 90) { angles++; ok(past(0) > 0.049 && past(90) > 0.049 && past(turn) < least + 0.101, what); }
      }
      ok(angles > 50, `only ${angles} were turned to an angle`);
    },
    'a part that does not fit says by how much, the way round that is least over': () => {
      same(fitOnBed([232.5, 200, 30], [220, 220, 250]), { turn: 0, over: [12.5, 0, 0] });
      same(fitOnBed([100, 100, 262], [220, 220, 250]), { turn: 0, over: [0, 0, 12] });
      same(fitOnBed([300, 250, 262], [220, 220, 250]), { turn: 0, over: [80, 30, 12] });
      same(fitOnBed([300, 190, 50], [200, 220, 250]), { turn: 90, over: [0, 80, 0] }); // not 100 too wide
      same(fitOnBed([190, 300, 50], [220, 200, 250]), { turn: 90, over: [80, 0, 0] });
      same(fitOnBed([220.1, 210, 30], [220, 220, 250]), { turn: 0, over: [0.1, 0, 0] });
    },
    'a part equally over both ways round is reported the way it lies': () => {
      same(fitOnBed([201.1, 201.3, 50], [180, 190, 250]), { turn: 0, over: [21.1, 11.3, 0] });
      same(fitOnBed([160.1, 100.2, 50], [100, 60, 250]), { turn: 0, over: [60.1, 40.2, 0] });
      for (let w = 2000; w < 2100; w++) for (let d = 2000; d < 2100; d += 7) { // in tenths, as the mesh has them
        const size = [w / 10, d / 10, 50].map(Math.fround);
        same(fitOnBed(size, [180, 190, 250]), { turn: 0, over: [(w - 1800) / 10, (d - 1900) / 10, 0] });
      }
    },
    'a direction of the bed that is not given is not checked': () => {
      same(fitOnBed([900, 900, 900], [null, null, null]), { turn: 0, over: null });
      same(fitOnBed([900, 900, 300], [null, null, 250]), { turn: 0, over: [0, 0, 50] });
      same(fitOnBed([300, 100, 50], [200, null, null]), { turn: 90, over: null });
      same(fitOnBed([300, 250, 50], [200, null, null]), { turn: 90, over: [50, 0, 0] });
      same(fitOnBed([300, 250, 50], [null, 200, 250]), { turn: 0, over: [0, 50, 0] });
      same(fitOnBed([300, 20, 900], [256, 256, null]), { turn: 45, over: null });
    },
    'the size measured on a real part is the one compared with the bed': () => {
      const [box] = open; // 160 × 80 × 100
      same(fitOnBed(box.size, [160, 80, 100]), { turn: 0, over: null });
      same(fitOnBed(box.size, [80, 160, 100]), { turn: 90, over: null });
      same(fitOnBed(box.size, [150, 150, 90]), { turn: 0, over: [10, 0, 10] });
    },
    'how a part fits, or how much it is over, is put in words': () => {
      same(wordsForFit({ turn: 0, over: null }), '');
      same(wordsForFit({ turn: 90, over: null }), 'Fits if turned a quarter turn');
      same(wordsForFit({ turn: 45, over: null }), 'Fits if turned about 45° on the bed');
      same(wordsForFit({ turn: 0, over: [12.5, 0, 0] }), 'Too big for the printer: 12.5 mm too wide');
      same(wordsForFit({ turn: 0, over: [80, 30, 12] }), 'Too big for the printer: 80 mm too wide, 30 mm too deep and 12 mm too tall');
      same(wordsForFit({ turn: 90, over: [0, 80, 12] }), 'Too big for the printer: 80 mm too deep and 12 mm too tall, even when turned a quarter turn');
      same(wordsForFit({ turn: 90, over: [0, 0, 12] }), 'Too big for the printer: 12 mm too tall'); // turning is not the trouble
    },
    'only a bed that makes sense is taken from what was typed or stored': () => {
      same(soundBed([220, 210.5, 250]), [220, 210.5, 250]);
      same(soundBed([220, NaN, null]), [220, null, null]);
      same(soundBed([0, -5, 1e9]), [null, null, null]);
      same(soundBed([49, 50, 2000]), [null, 50, 2000]);
      same(soundBed([49.9, 2000.1, 2001]), [null, null, null]);
      same(soundBed(['220', {}, true]), [null, null, null]);
      for (const bad of [null, undefined, 5, 'abc', {}, []]) same(soundBed(bad), [null, null, null]);
    },
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}

// Of a part with gaps or forced fills the page must give the name and what may help, whichever
// part it is. `spoilt` gives the parts as `partsOf` does, but with two forced fills in each mesh.
export function checkUnsound({ partsOf, spoilt, wordsForGaps, RAISED }) {
  const faults = [], plates = style => ({ front: style, right: 'plate', back: 'plain', left: 'plain' }), alone = { columns: [null, null], rows: [null], merged: [] };
  const PICTURE = 'more smoothing for its picture, or a slightly different crop', BOX = 'a slightly different size for the box', sized = what => `a slightly different size for its ${what}`;
  const tray = { floor: 1.6, wall: 1.6, divider: 1.2, below: 1, clear: 0.5, on: 'ledge', ledge: 3, list: [{ depth: 20, layout: alone }] };
  for (const [changes, wanted] of [
    [{ lid: 3, ...RAISED, walls: plates('plate') }, { 'sliding lid': sized('text'), 'front faceplate': PICTURE, 'right faceplate': PICTURE, 'right cap': BOX, 'front cap': BOX }],
    [{ lid: 3, lidPattern: { style: 'waves', size: 12, line: 1.6, depth: 0.6 }, walls: { ...plates('plain'), right: 'plain' } }, { 'sliding lid': sized('pattern') }],
    [{ lid: 3, lidPicture: { step: 1 }, walls: { ...plates('plain'), right: 'plain' } }, { 'sliding lid': PICTURE }],
    [{ lid: 3 }, { 'sliding lid': BOX }],
    [{ walls: { ...plates('plate'), right: 'plain' }, words: { size: 1 } }, { faceplate: sized('text'), cap: BOX }],
    [{ layout: alone, wall: 5, divider: 3, loose: { at: ['x0,0'], every: null } }, { 'removable divider': BOX }],
    [{ lifts: { at: ['s0,0'] }, trays: tray }, { 'lifting floor': BOX, 'lift-out tray': BOX }],
  ]) {
    const bad = spoilt(changes), said = wordsForGaps(bad), name = p => p.name[0].toLowerCase() + p.name.slice(1), what = JSON.stringify(wanted);
    if (wordsForGaps(partsOf(changes))) faults.push(`good parts are said to have gaps, of ${what}`);
    for (const p of bad) {
      if (!(p.mesh.forced > 0)) faults.push(`the ${name(p)} does not say that it has forced fills, of ${what}`);
      if (!said.includes(`There are gaps in the ${name(p)}. Try `)) faults.push(`the ${name(p)} is not named, of ${what}`);
    }
    for (const [part, cure] of Object.entries({ box: BOX, 'fit test': bad.some(p => p.key === 'fitTest') && 'a slightly different gap', ...wanted })) if (cure && !said.includes(`There are gaps in the ${part}. Try ${cure}.`)) faults.push(`of the ${part} the page says “${said}”`);
  }
  // One bad part is named and no other, whether it has forced fills or open edges.
  const good = partsOf({ lid: 3 });
  for (const fault of [{ forced: 1 }, { open: 1 }]) { const said = wordsForGaps(good.map(p => p.key === 'box' ? { ...p, mesh: { ...p.mesh, ...fault } } : p)); if (said !== `There are gaps in the box. Try ${BOX}.`) faults.push(`of a box with ${JSON.stringify(fault)} the page says “${said}”`); }
  return faults;
}
