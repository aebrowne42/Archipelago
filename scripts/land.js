// Makes a new map: three islands far apart, little islands in between, and the sea floor.
// All three parts are the same, turned by 120 degrees, so nobody has the better place. Yours is always in the south.
import { makeGrid, makeDice, noise } from './hex.js';
import { atan2, hypot, sin } from './exact.js';

export const RINGS = 18, REACH = 28.2;   // how large the board is: rings of hexes around the middle, and metres from the middle to the edge
const THIRD = Math.PI / 3;               // from the middle of a third to its edge

export function makeLand(seed) {
  const grid = makeGrid(RINGS, REACH);
  for (let k = 0; k < 90; k++) {   // now and then a map is no good: a way is closed, or an island does not fit
    const land = tryLand(grid, seed + k * 1013);
    if (land) return { grid, ...land };
  }
  throw new Error('No good map found');
}

function tryLand(grid, seed) {
  const { count, x, z, near, turn, steps } = grid, dice = makeDice(seed), all = [...Array(count).keys()];
  const kind = Array(count).fill('sea'), isle = new Array(count).fill(-1), height = new Float32Array(count).fill(-9);
  const far = (i) => hypot(x[i], z[i]), margin = (i) => grid.reach - far(i);      // metres to the middle, and to the edge of the board
  const aside = (i) => atan2(x[i], z[i]);                                          // 0 straight south of the middle, more to the right of that
  const three = (i, f) => { for (let k = 0; k < 3; k++) f(turn(i, k), k + 1); };       // the same hex for every side

  // The home islands: a middle hex with two rings around it, a little ragged
  const home = dice.pick(all.filter((i) => far(i) > 18.6 && far(i) < 20.6 && Math.abs(aside(i)) < 0.2)), others = [turn(home, 1), turn(home, 2)];
  const ring = (i, n) => all.filter((j) => steps(i, j) === n);
  const outer = dice.shuffle(ring(home, 2)), body = [home, ...ring(home, 1), ...outer.slice(0, 11), ...dice.shuffle(ring(home, 3).filter((i) => near[i].filter((n) => steps(home, n) === 2).length > 1 && margin(i) > 3)).slice(0, 4)];
  if (body.some((i) => margin(i) < 2.2)) return null;
  // Woods grow together in two groups. The rest is grass, with two hills.
  const free = dice.shuffle(body.filter((i) => steps(home, i) >= 2)), woods = new Set();
  for (const first of free.slice(0, 2)) { woods.add(first); for (const n of near[first]) if (woods.size < 7 && body.includes(n) && steps(home, n) >= 2 && dice() < 0.75) woods.add(n); }
  const hills = dice.shuffle(body.filter((i) => i !== home && !woods.has(i))).slice(0, 2), isles = [];
  for (let k = 0; k < 3; k++) isles.push({ name: 'home', home: k + 1, middle: turn(home, k), tiles: body.map((t) => turn(t, k)) });
  for (const i of body) three(i, (t, side) => { kind[t] = woods.has(i) ? 'wood' : hills.includes(i) ? 'hill' : 'grass'; isle[t] = side - 1; });

  // The little islands, three of each kind: one close to every home, and two on the border between two neighbours, one of them far out
  const roomy = (i, n) => margin(i) > 3.4 && isles.every((k) => k.tiles.every((t) => steps(t, i) >= n)) && steps(i, turn(i)) >= 7;
  const add = (name, middle) => {
    const tiles = [middle, ...dice.shuffle(near[middle]).slice(0, 2)];
    for (let k = 0; k < 3; k++) { isles.push({ name, home: 0, middle: turn(middle, k), tiles: tiles.map((t) => turn(t, k)) }); for (const t of tiles) { kind[turn(t, k)] = name === 'grove' && t !== middle ? 'wood' : 'grass'; isle[turn(t, k)] = isles.length - 1; } }
  };
  const even = (i) => Math.min(...others.map((h) => Math.abs(steps(i, h) - steps(i, home)))), names = dice.shuffle(['grove', 'spring']);
  const close = dice.pick(all.filter((i) => steps(home, i) >= 6 && steps(home, i) <= 8 && others.every((h) => steps(i, h) > steps(i, home) + 4) && roomy(i, 4)));
  if (close === undefined) return null;
  add(names[0], close);
  const inner = dice.pick(all.filter((i) => far(i) > 7.5 && far(i) < 13 && Math.abs(aside(i)) < THIRD + 0.3 && even(i) <= 1 && roomy(i, 4)));
  if (inner === undefined) return null;
  add(names[1], inner);
  const rim = dice.pick(all.filter((i) => far(i) > 17 && Math.abs(aside(i)) < THIRD + 0.3 && even(i) <= 2 && roomy(i, 4)));
  if (rim === undefined) return null;
  add(dice.pick(names), rim);
  // And one right in the middle, for whoever dares
  const center = grid.at(0, 0), way = dice.pick(near[center]), stones = [center, way, turn(way, 1), turn(way, 2)];
  isles.push({ name: 'stones', home: 0, middle: center, tiles: stones });
  for (const t of stones) { if (kind[t] !== 'sea') return null; kind[t] = 'grass'; isle[t] = isles.length - 1; }

  // How far is every hex from land? The sea floor falls away from there, with bumps.
  const away = new Array(count).fill(99);
  let edge = all.filter((i) => kind[i] !== 'sea');
  edge.forEach((i) => { away[i] = 0; });
  for (let d = 1; edge.length; d++) { const next = []; for (const i of edge) for (const n of near[i]) if (away[n] === 99) { away[n] = d; next.push(n); } edge = next; }
  const rough = (i, f, s) => { let sum = 0; for (let k = 0; k < 3; k++) { const t = turn(i, k); sum += noise(x[t] * f + 40, z[t] * f + 40, seed + s); } return sum * 0.66; };   // the same on all three parts
  const border = (i) => far(i) * sin(THIRD - Math.abs(((aside(i) + 7 * THIRD) % (2 * THIRD)) - THIRD));                                                                    // metres to the line between two neighbours
  const brink = new Float32Array(count);
  for (const i of all) {
    if (kind[i] !== 'sea') { height[i] = kind[i] === 'hill' ? 1.9 : near[i].some((n) => kind[n] === 'sea') ? 0.62 : 0.95; continue; }
    let h = [0, -0.8, -1.5, -2.1, -2.55][away[i]] ?? -2.85;
    h += rough(i, 0.21, 1) * 0.55 + rough(i, 0.5, 2) * 0.28;
    h -= Math.max(0, 1 - border(i) / 5) * 0.9 * Math.min(1, away[i] / 3);               // a channel between the neighbours
    brink[i] = margin(i) + rough(i, 0.3, 3) * 2.6 - 1.1;
    h -= Math.max(0, 1 - brink[i] / 3.6) * 2.6;                                        // the edge of the board stays under water. Ragged, so that it does not look like a plate
    height[i] = Math.min(h, away[i] === 1 ? -0.4 : -0.55);
  }

  // Sandbars: from home to the little islands and on to the middle. The islands on the border have one to each of the two neighbours
  const bar = (a, b, low) => { for (const t of grid.line(a, b)) three(t, (i) => { if (kind[i] === 'sea') height[i] = Math.max(height[i], low + rough(i, 0.7, 5) * 0.12); }); };
  const both = (i) => [0, 1, 2].map((k) => turn(i, k)).sort((a, b) => steps(a, home) - steps(b, home)).slice(0, 2);
  bar(home, close, -1.7); for (const i of both(inner)) bar(home, i, -1.9); for (const i of both(rim)) bar(home, i, -1.95); bar(close, center, -2.05); bar(inner, center, -2.15);
  // Nothing deeper than the greatest tide, except a few holes that stay pools for ever
  for (const i of all) if (kind[i] === 'sea' && brink[i] > 2.4) height[i] = Math.max(height[i], -3.3);

  // Rocks that stand in the sea. Nobody gets past them.
  const spots = dice.shuffle(all.filter((i) => Math.abs(aside(i)) < THIRD && border(i) > 0.9 && kind[i] === 'sea' && away[i] >= 2 && height[i] < -1.75 && margin(i) > 1.4)).slice(0, 5);
  for (const i of spots) three(i, (t) => { kind[t] = 'rock'; });
  // Can everybody get everywhere at a great tide, and to all little islands at a middle tide?
  const seen = (low) => { const done = new Set([home]), list = [home]; while (list.length) for (const n of near[list.pop()]) if (!done.has(n) && kind[n] !== 'rock' && height[n] >= low) { done.add(n); list.push(n); } return done; };
  const middle = seen(-2.36), great = seen(-3.35);
  if (!isles.every((k) => middle.has(k.middle))) return null;
  if (all.filter((i) => kind[i] === 'sea' && height[i] > -3.35 && !great.has(i)).length > 9) return null;
  return { seed, kind, isle, isles, height, halls: [null, home, ...others] };
}
