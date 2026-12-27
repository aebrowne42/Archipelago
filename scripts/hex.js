// The board is made of hexagons. Every hex has a number, and this file knows where each one lies and who its neighbours are.
import { atan2, hypot } from './exact.js';
const ROOT3 = Math.sqrt(3);
export const WIDE = ROOT3;   // metres from the middle of a hex to the middle of the next
const WAYS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const key = (q, r) => q * 1000 + r;

/** Are these two less than so many metres apart? The first two questions are quick to answer, and mostly they are enough. */
export const within = (a, b, far) => Math.abs(a.x - b.x) < far && Math.abs(a.z - b.z) < far && hypot(a.x - b.x, a.z - b.z) < far;

/** A round board: so many rings of hexes around the middle one, but nothing farther from the middle than `reach` metres. */
export function makeGrid(rings, reach) {
  const q = [], r = [], x = [], z = [], where = new Map();
  for (let b = -rings; b <= rings; b++) for (let a = -rings; a <= rings; a++) {
    const px = ROOT3 * (a + b / 2), pz = 1.5 * b;
    if (Math.abs(a + b) > rings || hypot(px, pz) > reach) continue;
    where.set(key(a, b), q.length);
    q.push(a); r.push(b); x.push(px); z.push(pz);
  }
  const at = (a, b) => where.get(key(a, b)) ?? -1;
  const near = q.map((_, i) => WAYS.map(([a, b]) => at(q[i] + a, r[i] + b)).filter((n) => n >= 0));
  const once = q.map((_, i) => at(-q[i] - r[i], q[i])), turned = [q.map((_, i) => i), once, once.map((i) => once[i])];
  return {
    count: q.length, q, r, x, z, near, reach: Math.min(reach, rings * 1.5) + 0.9,
    /** The hex at a place in the world, or -1 outside the board. */
    at(px, pz) {
      const b = pz / 1.5, a = px / ROOT3 - b / 2, c = -a - b;
      let ra = Math.round(a), rb = Math.round(b);
      const rc = Math.round(c), da = Math.abs(ra - a), db = Math.abs(rb - b), dc = Math.abs(rc - c);
      if (da > db && da > dc) ra = -rb - rc; else if (db > dc) rb = -ra - rc;
      return at(ra, rb);
    },
    /** How many steps from one hex to another. */
    steps: (i, j) => Math.max(Math.abs(q[i] - q[j]), Math.abs(r[i] - r[j]), Math.abs(q[i] + r[i] - q[j] - r[j])),
    /** The same hex on another third of the board, turned by 120 degrees once or twice. What lies in the south gets to the north-west, and then to the north-east. */
    turn: (i, times = 1) => turned[times][i],
    /** Is this hex in the first third of the board, the one in the south? Of every hex and its two turned ones, exactly one is. */
    first(i) { const a = atan2(x[i], z[i]); return a > -Math.PI / 3 - 1e-6 && a < Math.PI / 3 - 1e-6; },
    /** All hexes on the straight line between two. */
    line(i, j) {
      const n = Math.max(1, this.steps(i, j)), out = [];
      for (let k = 0; k <= n; k++) { const t = this.at(x[i] + (x[j] - x[i]) * k / n + 1e-4, z[i] + (z[j] - z[i]) * k / n + 1e-4); if (t >= 0 && t !== out.at(-1)) out.push(t); }
      return out;
    },
  };
}

/** Random numbers that are the same every time for the same seed. `state` can be saved. */
export function makeDice(seed) {
  const dice = () => {
    dice.state = (dice.state + 0x6d2b79f5) | 0;
    let t = Math.imul(dice.state ^ (dice.state >>> 15), 1 | dice.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  dice.state = seed | 0;
  dice.pick = (list) => list[Math.floor(dice() * list.length)];
  dice.shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(dice() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return dice;
}

function corner(x, z, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed + 1, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Soft random hills and dips between -1 and 1. */
export function noise(x, z, seed = 0) {
  const i = Math.floor(x), j = Math.floor(z);
  let u = x - i, v = z - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = corner(i, j, seed), b = corner(i + 1, j, seed), c = corner(i, j + 1, seed), d = corner(i + 1, j + 1, seed);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
