// The check of the list of parts, run by check.mjs: that each design lists the
// right parts under the right names, that a part's printed size is measured
// properly, that together, taken apart and alone each show the right things in
// the right places, and which view is kept when the parts or the section change.
// It is given the maker's own functions and says what is wrong, if anything.
import { deepStrictEqual as same, ok } from 'node:assert';

export function checkParts({ partsToDraw, printedSize, viewsOf, viewFor, partsOf, colours }) {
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
    'the lid closes the top of the box, flush with its front': () => {
      const rim = 1.8, click = 0.4; // it slides between two rims, and its springs click into them
      for (const [list, front] of [[joined, 4.3], [partsOf({ lid: 3 }), 0]]) {
        const { low, high } = boundsOf(inPlace(list, 'together').find(m => m.positions === list.find(p => p.key === 'lid').mesh.positions));
        ok(near([low[0] + high[0], low[1], high[2]], [W, H - 3, front]) && low[0] >= rim - click - 1e-3 && low[2] > -D + rim && low[2] < -D + rim + 1, `the lid is at ${low} to ${high}`);
      }
    },
    'the box and its lid are drawn in their own colours': () => {
      same(['box', 'lid', 'cap'].map(key => joined.find(p => p.key === key).look.levels[0].hex), [colours.box, colours.lid, colours.box]);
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
  };
  return Object.entries(tests).flatMap(([name, test]) => { try { test(); return []; } catch (e) { return [`${name}: ${e.message}`]; } });
}
