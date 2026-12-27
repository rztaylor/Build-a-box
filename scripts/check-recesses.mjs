// The check of the recesses under the base, run by check.mjs.
import { boxParts, defaults, TRAY_START, boxFrom } from './load-maker.mjs';
import { PLAIN, RECESS, MANY } from './check-samples.mjs';
import { trayed } from './check-tray.mjs';

export const roundArea = r => 32 * r * r * Math.sin(Math.PI / 32); // of a round pocket, which has 64 corners
// Recesses under the base are where the box says, as wide and as deep, whatever stands out
// from its walls, and change nothing else. The fit test has none.
export function checkRecesses() {
  const faults = [], corners = ({ positions }, z) => { const found = new Map(); for (let i = 0; i < positions.length; i += 3) if (Math.abs(positions[i + 2] - z) < 1e-4) found.set(`${positions[i]},${positions[i + 1]}`, [positions[i], positions[i + 1]]); return [...found.values()]; };
  for (const [name, changes] of [['plain walls', {}], ['a lid and a different style on each wall', { lid: 3, ...MANY, raise: 30, walls: { front: 'plate', right: 'ribs', back: 'bricks', left: 'plate' } }], ['whatever else goes in a box', { ...MANY, divider: 3, cutouts: { at: ['front0', 'x1,0'], width: 15, depth: 20 }, holes: { at: ['s1,0', 's2,1'], width: 25 }, loose: { at: ['x0,0', 'x2,1'], every: 12 }, lifts: { at: ['s1,0'] }, trays: boxFrom(trayed({ ...defaults, tray: true, trayRest: 'ledge', stack: [{}, { trayDepth: 15 }] }, TRAY_START)).trays }]]) {
    const box = { ...PLAIN, ...changes, recess: RECESS }, { radius, depth, inset } = RECESS, made = boxParts.make(box), without = boxParts.make({ ...box, recess: null });
    const places = [[inset, inset], [box.width - inset, inset], [inset, box.depth - inset], [box.width - inset, box.depth - inset]], round = ([x, y], [cx, cy]) => Math.abs(Math.hypot(x - cx, y - cy) - radius) < 1e-4;
    if (JSON.stringify(boxParts.recessesOf(box)) !== JSON.stringify(places.map(p => [...p, radius])) || boxParts.recessesOf({ ...box, recess: null }).length) faults.push(`${name}: recessesOf gives ${JSON.stringify(boxParts.recessesOf(box))}`);
    const tops = corners(made.box, depth);
    for (const at of places) for (const [what, points] of [['mouth', corners(made.box, 0)], ['top', tops]]) { const n = points.filter(p => round(p, at)).length; if (n !== 64) faults.push(`${name}: the ${what} of the recess at ${at} has ${n} corners, and not 64`); }
    if (tops.length !== 256) faults.push(`${name}: there is something else as high as the recesses are deep`);
    const taken = without.box.volume - made.box.volume, right = 4 * roundArea(radius) * depth;
    if (Math.abs(taken / right - 1) > 1e-3) faults.push(`${name}: the recesses take ${taken} mm³ and not ${right} mm³`);
    for (const key in made) if (key !== 'box' && Buffer.compare(Buffer.from(made[key].positions.buffer), Buffer.from(without[key].positions.buffer))) faults.push(`${name}: the recesses change the ${key}`);
  }
  const { recess } = boxFrom({ ...defaults, recesses: true, recessWidth: 10, recessDepth: 1, recessInset: 8 });
  if (JSON.stringify(recess) !== JSON.stringify(RECESS) || boxFrom(defaults).recess !== null) faults.push(`the settings give ${JSON.stringify(recess)}`);
  return faults;
}
