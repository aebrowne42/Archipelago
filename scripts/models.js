// All models of the game, put together from simple shapes (see kit.js). One hex is two metres from corner to corner.
// To change how something looks, change its numbers here. +z is the side you see.
import { Kit } from './kit.js';

const WOOD = '#8a6440', DARK = '#5b4330', PALE = '#b8905c', REED = '#c9a65c', REED2 = '#b8934a', CLAY = '#ecdfc4', STONE = '#a39d90', STONE2 = '#857f74', IRON = '#8f979c', GOLD = '#e8b23c', EARTH = '#7d5c3e', SAND = '#dcc594', GREEN = '#6f8f3f', LEAF = '#5f8a3c', PINE = '#3f6b45';
const WINDOW = '#ffcf7a', SKIN = '#e8b48c';

/** A house with walls of clay between dark beams, and a roof of reed. */
function house(k, w, h, d, up, { roof = REED, at = [0, 0], turn = 0, door = true } = {}) {
  const part = new Kit(7);
  part.box(w, h, d, CLAY, [0, 0, 0], [0, 0, 0], { wild: 0.01 });
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) part.box(0.045, h, 0.045, DARK, [x, 0, z]);
  part.box(w + 0.03, 0.04, d + 0.03, DARK, [0, h - 0.03, 0]);
  part.gable(w, up, d, CLAY, [0, h, 0]);
  for (const s of [-1, 1]) part.beam([s * (w / 2 + 0.01), h, 0], [s * (w / 2 + 0.01), h + up * 0.92, 0], 0.018, DARK);
  part.roof(w, d, up, h, roof);
  if (door) part.box(0.13, h * 0.72, 0.03, DARK, [0, 0, d / 2 + 0.01]).box(0.02, 0.02, 0.04, GOLD, [0.035, h * 0.36, d / 2 + 0.012]);
  for (const x of door ? [-w * 0.32, w * 0.32] : [0]) part.box(0.1, 0.1, 0.03, DARK, [x, h * 0.42, d / 2 + 0.006]).box(0.07, 0.07, 0.035, WINDOW, [x, h * 0.42 + 0.015, d / 2 + 0.008], [0, 0, 0], { glow: 0.22 });
  return k.with(part, at[0], 0, at[1], turn);
}
const flag = (k, x, z, h, w = 0.34) => k.tube(0.022, h, DARK, [x, 0, z], [0, 0, 0], { sides: 5 }).ball(0.035, GOLD, [x, h + 0.01, z], { fine: 0 }).box(w, 0.2, 0.012, '#fff', [x + w / 2 + 0.01, h - 0.24, z], [0, 0, 0], { team: 1 });
const stones = (k, list, color = STONE) => { for (const [x, z, r] of list) k.ball(r, color, [x, r * 0.35, z], { flat: 0.75, fine: 0, wild: r * 0.4 }); return k; };
const fence = (k, list) => { list.forEach(([x, z], i) => { k.tube(0.02, 0.2, WOOD, [x, 0, z], [0, 0, 0], { sides: 5 }); const n = list[i + 1]; if (n) for (const y of [0.09, 0.16]) k.beam([x, y, z], [n[0], y, n[1]], 0.011, PALE, { sides: 4 }); }); return k; };
const around = (many, r, from = 0) => Array.from({ length: many }, (_, i) => { const a = from + i / many * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, a]; });

export const MODELS = {
  // ---------------------------------------------------------------- buildings
  hall() {
    const k = new Kit(1);
    k.tube(0.92, 0.1, STONE2, [0, -0.04, 0], [0, 0, 0], { sides: 12, top: 0.93, wild: 0.05 }).tube(0.84, 0.06, SAND, [0, 0.05, 0], [0, 0, 0], { sides: 12, top: 0.97 });
    const big = house(new Kit(2), 1.05, 0.4, 0.56, 0.5, { roof: REED });
    house(big, 0.4, 0.34, 0.34, 0.32, { roof: REED2, at: [0.12, 0.36], turn: -90, door: false });
    // Crossed beams on the gables, as on old halls by the sea
    for (const s of [-1, 1]) for (const z of [-1, 1]) big.beam([s * 0.63, 0.72, z * 0.2], [s * 0.65, 1.1, -z * 0.09], 0.02, DARK);
    big.box(0.13, 0.42, 0.13, STONE, [-0.3, 0.62, -0.1], [0, 0, 0], { wild: 0.02 }).box(0.16, 0.04, 0.16, STONE2, [-0.3, 1.03, -0.1]);
    k.with(big, 0, 0.1, -0.12);
    // The bell. It hangs outside, so that everybody hears it
    k.beam([-0.62, 0.08, 0.5], [-0.62, 0.62, 0.5], 0.025, DARK).beam([-0.34, 0.08, 0.5], [-0.34, 0.62, 0.5], 0.025, DARK).beam([-0.68, 0.61, 0.5], [-0.28, 0.61, 0.5], 0.025, WOOD).tube(0.085, 0.13, GOLD, [-0.48, 0.42, 0.5], [0, 0, 0], { top: 0.45, sides: 9 }).ball(0.03, GOLD, [-0.48, 0.42, 0.5], { fine: 0 });
    flag(k, 0.72, 0.34, 1.75, 0.46);
    return stones(k, [[0.5, 0.62, 0.06], [0.62, 0.56, 0.045], [-0.8, 0.1, 0.06]]);
  },
  cottage() {
    const k = house(new Kit(3), 0.6, 0.28, 0.42, 0.36, { roof: REED2, at: [-0.05, -0.1] });
    k.box(0.09, 0.3, 0.09, STONE, [0.14, 0.42, -0.2], [0, 0, 0], { wild: 0.015 });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) k.beam([0.36, 0.035 + i * 0.06, -0.24 + j * 0.07 + i * 0.035], [0.52, 0.035 + i * 0.06, -0.24 + j * 0.07 + i * 0.035], 0.033, PALE, { sides: 6 });
    fence(k, [[-0.46, 0.2], [-0.46, 0.46], [-0.2, 0.5]]); fence(k, [[0.14, 0.5], [0.42, 0.42], [0.48, 0.16]]);
    for (const [x, z] of [[-0.36, 0.3], [-0.3, 0.38], [0.3, 0.32], [0.38, 0.26]]) k.ball(0.045, GREEN, [x, 0.035, z], { fine: 0, wild: 0.02 });
    return k.box(0.24, 0.14, 0.012, '#fff', [-0.36, 0.22, 0.14], [0, 20, 0], { team: 1 }).beam([-0.47, 0, 0.18], [-0.47, 0.4, 0.18], 0.014, DARK);
  },
  field() {
    const k = new Kit(4);
    k.tube(0.94, 0.06, EARTH, [0, -0.02, 0], [0, 0, 0], { sides: 6, top: 0.97, wild: 0.02, low: 0.95 });
    for (let r = -4; r <= 4; r++) {
      const z = r * 0.185, half = Math.min(0.78, (0.9 - Math.abs(z)) * 1.6);
      k.box(half * 2, 0.05, 0.1, '#6b4c33', [0, 0.03, z], [0, 0, 0], { wild: 0.02, low: 0.95 });
      for (let x = -half + 0.05; x < half; x += 0.105) k.tube(0.042, 0.15 + k.dice() * 0.06, r % 2 ? '#d8b04a' : '#a9b04a', [x + k.dice() * 0.03, 0.06, z], [k.dice() * 14 - 7, k.dice() * 90, k.dice() * 14 - 7], { top: 0.25, sides: 4, low: 0.8 });
    }
    // Somebody has to scare the gulls
    return k.beam([0.42, 0, -0.38], [0.42, 0.44, -0.38], 0.014, DARK).beam([0.28, 0.32, -0.38], [0.56, 0.33, -0.38], 0.012, DARK).box(0.13, 0.15, 0.05, '#fff', [0.42, 0.2, -0.38], [0, 8, 0], { team: 1 }).ball(0.045, PALE, [0.42, 0.42, -0.38], { fine: 0 }).tube(0.075, 0.07, DARK, [0.42, 0.45, -0.38], [6, 0, 6], { top: 0.3, sides: 6 });
  },
  sawpit() {
    const k = new Kit(5);
    k.tube(0.72, 0.03, '#b79a68', [0, 0, 0], [0, 0, 0], { sides: 9, wild: 0.06, low: 0.95 });
    for (const [x, z] of [[-0.55, -0.42], [0.18, -0.42], [-0.55, 0.02], [0.18, 0.02]]) k.beam([x, 0, z], [x, z < -0.2 ? 0.56 : 0.42, z], 0.026, DARK);
    k.box(0.95, 0.04, 0.68, REED2, [-0.19, 0.42, -0.2], [15, 0, 0], { wild: 0.02 }).box(0.97, 0.03, 0.05, DARK, [-0.19, 0.38, 0.12]);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) k.beam([-0.5, 0.07 + i * 0.1, -0.36 + j * 0.12 + i * 0.06], [0.12, 0.07 + i * 0.1, -0.36 + j * 0.12 + i * 0.06], 0.056, i ? WOOD : DARK, { sides: 7 });
    // The log that is being sawn, and the saw
    for (const x of [0.12, 0.52]) k.beam([x, 0, 0.18], [x, 0.24, 0.32], 0.02, DARK).beam([x, 0, 0.44], [x, 0.24, 0.28], 0.02, DARK);
    k.beam([0.0, 0.24, 0.3], [0.68, 0.24, 0.3], 0.055, PALE, { sides: 7 }).box(0.012, 0.2, 0.34, IRON, [0.3, 0.2, 0.3], [0, 14, 8]);
    k.tube(0.09, 0.12, WOOD, [-0.3, 0, 0.42], [0, 0, 0], { sides: 7, top: 0.9 }).beam([-0.3, 0.12, 0.42], [-0.16, 0.36, 0.46], 0.012, PALE).box(0.09, 0.05, 0.02, IRON, [-0.29, 0.1, 0.43], [0, 0, 30]);
    return k.box(0.2, 0.13, 0.012, '#fff', [-0.6, 0.24, 0.06], [0, 0, 0], { team: 1 });
  },
  racks() {
    const k = new Kit(6);
    k.tube(0.74, 0.03, SAND, [0, 0, 0], [0, 0, 0], { sides: 9, wild: 0.07, low: 0.95 });
    for (const z of [-0.38, -0.02, 0.32]) {
      for (const x of [-0.5, 0, 0.5]) k.beam([x, 0, z - 0.1], [x, 0.32, z], 0.018, DARK).beam([x, 0, z + 0.1], [x, 0.32, z], 0.018, DARK);
      k.beam([-0.56, 0.32, z], [0.56, 0.32, z], 0.018, WOOD);
      for (let x = -0.45; x < 0.5; x += 0.15) k.beam([x, 0.32, z], [x, 0.14, z], 0.006, PALE, { sides: 3 }).ball(0.045, '#b9b3a6', [x, 0.21, z], { fine: 0, flat: 0.6, wild: 0.02 }).ball(0.038, '#8f8a86', [x + 0.01, 0.13, z], { fine: 0, flat: 0.6, wild: 0.02 });
    }
    k.tube(0.11, 0.13, PALE, [0.52, 0, 0.5], [0, 0, 0], { top: 1.15, sides: 8 }).ball(0.09, '#d8d2c6', [0.52, 0.13, 0.5], { flat: 0.5, fine: 0, wild: 0.03 }).ball(0.03, '#fff6e6', [0.54, 0.19, 0.51], { glow: 0.12 });
    return k.beam([-0.62, 0, 0.36], [-0.62, 0.55, 0.36], 0.014, DARK).box(0.22, 0.14, 0.012, '#fff', [-0.5, 0.4, 0.36], [0, 0, 0], { team: 1 });
  },
  yard() {
    const k = new Kit(8);
    k.tube(0.88, 0.05, SAND, [0, -0.01, 0], [0, 0, 0], { sides: 6, top: 0.97, low: 0.95 });
    fence(k, around(12, 0.8, 0.3).map(([x, z]) => [x, z]).slice(0, 11));
    // A tent in the colour of its people
    k.gable(0.62, 0.44, 0.5, '#fff', [-0.22, 0.03, -0.24], [0, 0, 0], { team: 1 }).box(0.02, 0.3, 0.16, DARK, [0.092, 0.03, -0.24]).beam([-0.55, 0.47, -0.24], [0.12, 0.47, -0.24], 0.016, DARK);
    // Weapons in a rack, and a straw man to practise on
    k.beam([0.36, 0.03, -0.42], [0.36, 0.3, -0.42], 0.018, DARK).beam([0.62, 0.03, -0.24], [0.62, 0.3, -0.24], 0.018, DARK).beam([0.36, 0.28, -0.42], [0.62, 0.28, -0.24], 0.015, WOOD);
    for (let i = 0; i < 4; i++) { const x = 0.4 + i * 0.065, z = -0.39 + i * 0.045; k.beam([x + 0.03, 0.03, z + 0.09], [x, 0.62, z], 0.009, PALE, { sides: 4 }).tube(0.02, 0.08, IRON, [x, 0.61, z], [0, 0, 0], { top: 0.05, sides: 4 }); }
    k.beam([0.12, 0.03, 0.3], [0.12, 0.5, 0.3], 0.02, DARK).tube(0.08, 0.22, REED, [0.12, 0.18, 0.3], [0, 0, 0], { sides: 7, wild: 0.02 }).ball(0.06, REED2, [0.12, 0.46, 0.3], { fine: 0 }).beam([-0.04, 0.34, 0.3], [0.28, 0.34, 0.3], 0.016, REED2);
    k.tube(0.1, 0.02, '#fff', [0.12, 0.29, 0.375], [90, 0, 0], { team: 1, sides: 9 });
    return k;
  },
  tower() {
    const k = new Kit(9), foot = 0.4, top = 0.27, h = 1.25;
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.beam([x * foot, 0, z * foot], [x * top, h, z * top], 0.035, DARK).ball(0.07, STONE2, [x * foot, 0.02, z * foot], { fine: 0, wild: 0.03 });
    const leg = (y) => foot + (top - foot) * y / h;
    for (const [a, b] of [[0.2, 0.7], [0.7, 1.15]]) for (const s of [-1, 1]) k.beam([-leg(a), a, s * leg(a)], [leg(b), b, s * leg(b)], 0.016, WOOD).beam([leg(a), a, s * leg(a)], [-leg(b), b, s * leg(b)], 0.016, WOOD).beam([s * leg(a), a, -leg(a)], [s * leg(b), b, leg(b)], 0.016, WOOD);
    k.box(0.72, 0.05, 0.72, WOOD, [0, h, 0], [0, 0, 0], { wild: 0.01 });
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.beam([x * 0.31, h, z * 0.31], [x * 0.29, h + 0.5, z * 0.29], 0.022, DARK);
    for (const s of [-1, 1]) k.box(0.66, 0.17, 0.025, '#fff', [0, h + 0.04, s * 0.33], [0, 0, 0], { team: 1 }).box(0.025, 0.17, 0.66, PALE, [s * 0.33, h + 0.04, 0]);
    k.tube(0.52, 0.34, REED, [0, h + 0.48, 0], [0, 45, 0], { top: 0.12, sides: 4, wild: 0.02 }).beam([0, h + 0.8, 0], [0, h + 1.05, 0], 0.014, DARK).box(0.2, 0.11, 0.01, '#fff', [0.11, h + 0.92, 0], [0, 0, 0], { team: 1 });
    // The ladder
    for (const x of [-0.07, 0.07]) k.beam([x, 0, 0.62], [x, h, 0.34], 0.012, PALE);
    for (let i = 1; i < 9; i++) k.beam([-0.07, i * 0.14, 0.62 - i * 0.031], [0.07, i * 0.14, 0.62 - i * 0.031], 0.009, PALE, { sides: 4 });
    return k;
  },
  shrine() {
    const k = new Kit(10);
    k.tube(0.74, 0.07, STONE2, [0, -0.02, 0], [0, 0, 0], { sides: 10, wild: 0.04 }).tube(0.56, 0.07, STONE, [0, 0.05, 0], [0, 18, 0], { sides: 10, wild: 0.03 });
    // The moon stands on its edge, open at the top
    k.box(0.34, 0.1, 0.2, STONE2, [0, 0.12, -0.05], [0, 0, 0], { wild: 0.02 }).ring(0.36, 0.055, '#e9e6da', [0, 0.6, -0.05], [0, 0, 118], { arc: 304, glow: 0.05 }).ball(0.11, '#cfe6ff', [0, 0.62, -0.05], { glow: 0.5 });
    for (const [x, z] of [[-0.46, 0.26], [0.46, 0.26]]) k.box(0.1, 0.26, 0.1, STONE, [x, 0.05, z], [0, 20, 0], { wild: 0.02 }).ball(0.05, '#bfe0ff', [x, 0.36, z], { fine: 0, glow: 0.4 });
    for (const [x, z] of [[-0.6, -0.22], [0.6, -0.22]]) k.box(0.14, 0.46, 0.1, STONE2, [x, 0, z], [0, x * 60, x * 6], { wild: 0.05 });
    return k.box(0.4, 0.02, 0.2, '#fff', [0, 0.125, 0.3], [0, 0, 0], { team: 1 });
  },
  light1() { return lighthouse(1); },
  light2() { return lighthouse(2); },
  light3() { return lighthouse(3); },

  // ---------------------------------------------------------------- the little islands
  grove() {
    const k = new Kit(12);
    for (const [x, z] of [[0.3, 0.1], [-0.28, 0.14], [0.02, -0.3], [0.1, 0.32], [-0.22, -0.2]]) k.beam([x, 0, z], [x * 0.2, 0.34, z * 0.2], 0.075, WOOD, { top: 0.8, sides: 6 });
    k.tube(0.15, 0.85, WOOD, [0, 0.05, 0], [0, 0, 4], { top: 0.62, sides: 8, wild: 0.03 });
    for (const [x, y, z] of [[0.5, 1.15, 0.15], [-0.48, 1.1, 0.12], [0.05, 1.12, -0.5], [0.1, 1.05, 0.48]]) k.beam([0, 0.72, 0], [x * 0.8, y, z * 0.8], 0.05, WOOD, { top: 0.5 });
    for (const [x, y, z, r, c] of [[0, 1.5, 0, 0.46, LEAF], [0.5, 1.26, 0.12, 0.34, '#6b9644'], [-0.48, 1.22, 0.14, 0.35, LEAF], [0.06, 1.24, -0.48, 0.34, '#527a36'], [0.1, 1.2, 0.46, 0.32, '#739d4a']]) k.ball(r, c, [x, y, z], { flat: 0.75, wild: r * 0.24, low: 1 });
    for (const [x, z] of [[0.3, 0.42], [-0.34, 0.34], [0.52, -0.1]]) k.beam([x, 0.98, z], [x, 0.74, z], 0.009, '#fff', { sides: 3, team: 1 });
    return stones(k, [[0.5, 0.4, 0.09], [-0.52, 0.3, 0.07], [-0.4, -0.45, 0.1]]);
  },
  spring() {
    const k = new Kit(13);
    for (const [x, z, a] of around(11, 0.4)) k.box(0.2, 0.2 + k.dice() * 0.05, 0.13, k.dice() < 0.5 ? STONE : STONE2, [x, 0, z], [0, 90 - a * 180 / Math.PI, 0], { wild: 0.04 });
    k.tube(0.36, 0.14, '#59c2d6', [0, 0, 0], [0, 0, 0], { sides: 11, glow: 0.12 });
    for (const x of [-0.42, 0.42]) k.beam([x, 0.1, 0], [x, 0.82, 0], 0.03, DARK);
    k.beam([-0.48, 0.72, 0], [0.48, 0.72, 0], 0.03, WOOD).beam([0, 0.72, 0], [0, 0.42, 0], 0.008, PALE).tube(0.07, 0.11, WOOD, [0, 0.31, 0], [0, 0, 0], { top: 1.2 });
    k.roof(0.86, 0.5, 0.26, 0.78, REED2, { over: 0.06, thick: 0.05 });
    return stones(k, [[0.62, 0.3, 0.09], [-0.62, 0.22, 0.08], [0.3, 0.62, 0.06], [-0.2, 0.64, 0.05]]);
  },
  stones() {
    const k = new Kit(14);
    for (const [x, z, a] of around(7, 0.62, 0.25)) { const h = 0.55 + k.dice() * 0.35; k.box(0.22, h, 0.14, k.dice() < 0.5 ? STONE : STONE2, [x, -0.03, z], [0, 90 - a * 180 / Math.PI, k.dice() * 12 - 6], { wild: 0.07 }); k.box(0.05, 0.11, 0.02, '#a9dcff', [x * 0.88, h * 0.55, z * 0.88], [0, 90 - a * 180 / Math.PI, 0], { glow: 0.7 }); }
    return k.tube(0.3, 0.06, STONE2, [0, 0, 0], [0, 0, 0], { sides: 9, wild: 0.03 }).ball(0.13, '#d9ecff', [0, 0.18, 0], { glow: 0.55 });
  },
  /** Shows whose island it is. */
  post() { return flag(new Kit(15).ball(0.1, STONE2, [0, 0.02, 0], { fine: 0, wild: 0.03 }), 0, 0, 1.15, 0.4); },

  // ---------------------------------------------------------------- things that grow and stand around
  pine() { // bent by the wind, which always comes from the sea
    const k = new Kit(16);
    k.beam([0, 0, 0], [0.05, 0.4, 0], 0.045, WOOD, { top: 0.8 }).beam([0.05, 0.38, 0], [0.17, 0.72, 0], 0.036, WOOD, { top: 0.6 });
    for (const [x, y, r] of [[0.1, 0.5, 0.27], [0.17, 0.68, 0.23], [0.25, 0.84, 0.17]]) k.tube(r, 0.2, y < 0.6 ? PINE : '#4b7b4e', [x, y, 0], [0, y * 400, -14], { top: 0.18, sides: 7, wild: 0.06, low: 1 });
    return k;
  },
  leafy() {
    const k = new Kit(17);
    k.beam([0, 0, 0], [0.02, 0.36, 0], 0.045, WOOD, { top: 0.75 });
    for (const [x, y, z, r, c] of [[0.02, 0.6, 0, 0.23, LEAF], [0.15, 0.5, 0.05, 0.16, '#6b9644'], [-0.13, 0.5, -0.04, 0.17, '#527a36']]) k.ball(r, c, [x, y, z], { flat: 0.9, wild: r * 0.28, low: 1 });
    return k;
  },
  bush() { return new Kit(18).ball(0.09, LEAF, [0, 0.05, 0], { flat: 0.8, wild: 0.03, fine: 0 }).ball(0.065, '#7ba04c', [0.09, 0.035, 0.03], { flat: 0.8, wild: 0.02, fine: 0 }); },
  reeds() { const k = new Kit(19); for (let i = 0; i < 7; i++) { const a = k.dice() * 6.28, r = k.dice() * 0.07; k.beam([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 2.4 + 0.03, 0.14 + k.dice() * 0.12, Math.sin(a) * r * 2.4], 0.009, k.dice() < 0.5 ? '#a8b25a' : '#c4b566', { sides: 3, top: 0.2 }); } return k; },
  flowers() { const k = new Kit(20); for (let i = 0; i < 6; i++) { const x = k.dice() * 0.26 - 0.13, z = k.dice() * 0.26 - 0.13; k.ball(0.017, k.dice() < 0.5 ? '#f4e6b0' : '#e79ab0', [x, 0.05 + k.dice() * 0.03, z], { fine: 0 }); } return k; },
  boulder() { return new Kit(21).ball(0.24, STONE, [0, 0.1, 0], { flat: 0.72, wild: 0.1 }).ball(0.13, STONE2, [0.24, 0.05, 0.08], { flat: 0.7, wild: 0.06, fine: 0 }).ball(0.09, STONE, [-0.2, 0.03, 0.14], { flat: 0.7, wild: 0.04, fine: 0 }); },
  /** A rock in the sea. Nobody gets past it. */
  cliff() {
    const k = new Kit(22);
    for (const [x, z, r, h, c] of [[0, 0, 0.62, 1.5, STONE2], [0.38, 0.22, 0.42, 1.05, STONE], [-0.36, 0.2, 0.44, 0.85, STONE], [-0.1, -0.38, 0.45, 1.15, STONE2], [0.3, -0.3, 0.36, 0.75, STONE]]) k.tube(r, h, c, [x, 0, z], [0, r * 300, 0], { top: 0.55, sides: 6, wild: 0.16 });
    return k.ball(0.22, '#e9e6dc', [0.02, 1.47, 0], { flat: 0.3, fine: 0, wild: 0.05 });
  },
  /** Poles in front of a dike. One side of a hex. */
  piles() { const k = new Kit(23); for (let i = 0; i < 9; i++) k.beam([-0.46 + i * 0.115, -0.75, 0], [-0.46 + i * 0.115, 0.16 + k.dice() * 0.07, k.dice() * 0.04], 0.052, i % 2 ? DARK : WOOD, { sides: 6 }); return k.beam([-0.52, 0.06, 0.06], [0.52, 0.06, 0.06], 0.022, PALE); },
  /** Where a building fell. */
  rubble() { const k = new Kit(24); for (let i = 0; i < 9; i++) { const a = k.dice() * 6.28, r = 0.15 + k.dice() * 0.4, x = Math.cos(a) * r, z = Math.sin(a) * r; k.beam([x, 0.03, z], [x + k.dice() * 0.5 - 0.25, 0.05 + k.dice() * 0.24, z + k.dice() * 0.5 - 0.25], 0.028, i % 3 ? '#3d2f26' : DARK); } return stones(k, [[0.2, 0.2, 0.12], [-0.25, 0.1, 0.14], [0.05, -0.3, 0.11], [-0.1, 0.35, 0.08]], '#6b655c'); },

  // ---------------------------------------------------------------- people. Their bodies begin at the hip, legs hang down from it, arms from the shoulder
  folk() { return new Kit(40).tube(0.092, 0.2, '#fff', [0, -0.03, 0], [0, 0, 0], { top: 0.72, sides: 7, team: 1, low: 1 }).ball(0.068, SKIN, [0, 0.235, 0], { low: 1 }).tube(0.112, 0.025, '#e7b93f', [0, 0.262, -0.01], [-10, 0, 0], { sides: 9, low: 1 }).tube(0.07, 0.07, '#e7b93f', [0, 0.28, -0.01], [-10, 0, 0], { sides: 8, top: 0.55, low: 1 }).beam([-0.085, 0.14, 0], [-0.1, 0.03, 0.05], 0.022, '#fff', { team: 1, low: 1 }).beam([0.085, 0.14, 0], [0.1, 0.03, 0.05], 0.022, '#fff', { team: 1, low: 1 }); },
  spearman() { return new Kit(41).tube(0.1, 0.21, '#fff', [0, -0.03, 0], [0, 0, 0], { top: 0.8, sides: 7, team: 1, low: 1 }).tube(0.098, 0.03, DARK, [0, 0.04, 0], [0, 0, 0], { sides: 7, low: 1 }).ball(0.068, SKIN, [0, 0.245, 0], { low: 1 }).ball(0.078, IRON, [0, 0.268, -0.006], { flat: 0.8, low: 1 }).tube(0.018, 0.05, IRON, [0, 0.32, 0], [0, 0, 0], { top: 0.2, sides: 5, low: 1 }).tube(0.13, 0.025, '#fff', [-0.13, 0.08, 0.05], [74, 30, 0], { sides: 10, team: 1, low: 1 }).ball(0.035, GOLD, [-0.142, 0.085, 0.078], { fine: 0, low: 1 }); },
  bowman() { return new Kit(42).tube(0.09, 0.2, '#6d7a52', [0, -0.03, 0], [0, 0, 0], { top: 0.75, sides: 7, low: 1 }).tube(0.1, 0.09, '#fff', [0, 0.11, 0], [0, 0, 0], { top: 0.6, sides: 7, team: 1, low: 1 }).ball(0.066, SKIN, [0, 0.24, 0.006], { low: 1 }).tube(0.085, 0.14, '#fff', [0, 0.215, -0.018], [-12, 0, 0], { top: 0.12, sides: 7, team: 1, low: 1 }).tube(0.035, 0.18, DARK, [0.05, 0.02, -0.1], [-12, 0, 14], { sides: 6, low: 1 }).beam([0.03, 0.2, -0.13], [0.0, 0.27, -0.145], 0.02, '#efe6d2', { sides: 4, low: 1 }); },
  stilter() { return new Kit(43).tube(0.095, 0.21, '#75604a', [0, -0.03, 0], [0, 0, 0], { top: 0.75, sides: 7, low: 1 }).tube(0.1, 0.06, '#fff', [0, 0.13, 0], [0, 0, 0], { top: 0.75, sides: 7, team: 1, low: 1 }).ball(0.066, SKIN, [0, 0.24, 0], { low: 1 }).tube(0.15, 0.02, '#fff', [0, 0.27, 0], [0, 0, 0], { sides: 10, team: 1, low: 1 }).tube(0.068, 0.07, '#fff', [0, 0.285, 0], [0, 0, 0], { top: 0.75, sides: 8, team: 1, low: 1 }); },
  leg() { return new Kit(44).tube(0.032, 0.17, '#4a4038', [0, -0.17, 0], [0, 0, 0], { sides: 5, low: 1 }).box(0.055, 0.035, 0.085, DARK, [0, -0.17, 0.012], [0, 0, 0], { low: 1 }); },
  stilt() { return new Kit(45).tube(0.03, 0.18, '#4a4038', [0, -0.17, 0], [0, 0, 0], { sides: 5, low: 1 }).beam([0.03, -0.62, 0], [0.03, -0.02, 0], 0.017, PALE, { low: 1 }).box(0.07, 0.02, 0.08, WOOD, [0.02, -0.18, 0], [0, 0, 0], { low: 1 }); },
  armspear() { return new Kit(46).beam([0, 0, 0], [0.02, -0.1, 0.06], 0.024, '#fff', { team: 1, low: 1 }).beam([0.025, -0.3, 0.0], [0.025, 0.42, 0.13], 0.0115, PALE, { sides: 5, low: 1 }).tube(0.026, 0.1, IRON, [0.025, 0.41, 0.128], [10, 0, 0], { top: 0.05, sides: 4, low: 1 }); },
  armbow() { return new Kit(47).beam([0, 0, 0], [0, -0.02, 0.13], 0.022, '#6d7a52', { low: 1 }).ring(0.17, 0.0115, WOOD, [0, -0.02, -0.03], [0, -90, -75], { arc: 150, sides: 9, low: 1 }).beam([0, 0.145, 0.014], [0, -0.185, 0.014], 0.004, '#efe6d2', { sides: 3, low: 1 }); },
  armstilt() { return new Kit(48).beam([0, 0, 0], [0.02, -0.08, 0.09], 0.022, '#75604a', { low: 1 }).beam([0.03, -0.55, 0.02], [0.03, 0.4, 0.16], 0.014, WOOD, { sides: 5, low: 1 }).tube(0.03, 0.12, IRON, [0.03, 0.39, 0.158], [8, 0, 0], { top: 0.1, sides: 4, low: 1 }); },
  loadfood() { const k = new Kit(50).tube(0.075, 0.12, REED2, [0, 0.03, -0.13], [0, 0, 0], { top: 1.25, sides: 8, low: 1 }); for (const [x, z] of [[-0.03, -0.12], [0.035, -0.15], [0, -0.1]]) k.ball(0.04, '#c7d3da', [x, 0.16, z], { fine: 0, flat: 0.7, low: 1 }); return k; },
  loadtimber() { const k = new Kit(51); for (const [y, z] of [[0.14, -0.1], [0.14, -0.16], [0.19, -0.13]]) k.beam([-0.2, y, z], [0.2, y, z], 0.03, PALE, { sides: 6, low: 1 }); return k; },
  loadpearls() { return new Kit(52).box(0.13, 0.08, 0.09, WOOD, [0, 0.03, 0.11], [0, 0, 0], { low: 1 }).ball(0.032, '#fffaf0', [-0.03, 0.12, 0.11], { fine: 0, glow: 0.35 }).ball(0.032, '#fffaf0', [0.03, 0.12, 0.115], { fine: 0, glow: 0.35 }).ball(0.03, '#fffaf0', [0, 0.135, 0.09], { fine: 0, glow: 0.35 }); },
  crab() { return new Kit(53).ball(0.36, '#4f8f86', [0, 0.27, 0], { flat: 0.52, wild: 0.04 }).ball(0.3, '#d9c9a0', [0, 0.2, 0.03], { flat: 0.4 }).ball(0.06, '#7fb8a8', [0.12, 0.42, -0.06], { fine: 0, flat: 0.6 }).ball(0.07, '#7fb8a8', [-0.12, 0.42, 0], { fine: 0, flat: 0.6 }).beam([-0.09, 0.36, 0.27], [-0.1, 0.5, 0.34], 0.018, '#4f8f86').beam([0.09, 0.36, 0.27], [0.1, 0.5, 0.34], 0.018, '#4f8f86').ball(0.038, '#141414', [-0.1, 0.52, 0.35], { fine: 0 }).ball(0.038, '#141414', [0.1, 0.52, 0.35], { fine: 0 }); },
  crableg() { return new Kit(54).beam([0, 0, 0], [0.24, 0.13, 0], 0.035, '#4f8f86', { top: 0.8, low: 1 }).beam([0.24, 0.13, 0], [0.44, -0.24, 0], 0.028, '#d9c9a0', { top: 0.25, low: 1 }); },
  crabclaw() { return new Kit(55).beam([0, 0, 0], [0.12, 0.02, 0.16], 0.045, '#4f8f86', { low: 1 }).ball(0.13, '#d98a5a', [0.14, 0.04, 0.28], { flat: 0.6, low: 1 }).beam([0.08, 0.05, 0.34], [0.13, 0.06, 0.54], 0.045, '#d98a5a', { top: 0.15, low: 1 }).beam([0.2, 0.05, 0.34], [0.17, 0.06, 0.52], 0.035, '#e8b48a', { top: 0.15, low: 1 }); },
  dot() { return new Kit(59).tube(0.085, 0.02, '#ffe9a8', [0, 0, 0], [0, 0, 0], { sides: 8, glow: 0.25 }); },
  arrow() { return new Kit(56).beam([0, 0, -0.16], [0, 0, 0.14], 0.01, PALE, { sides: 4, low: 1 }).tube(0.02, 0.06, IRON, [0, 0, 0.13], [90, 0, 0], { top: 0.05, sides: 4, low: 1 }).box(0.045, 0.005, 0.07, '#f4efe2', [0, 0, -0.13], [0, 0, 0], { low: 1 }); },
  pole() { return new Kit(57).tube(0.02, 1.32, DARK, [0, 0, 0], [0, 0, 0], { sides: 5 }).ball(0.04, GOLD, [0, 1.33, 0], { fine: 0 }).beam([0, 1.27, 0], [0.42, 1.27, 0], 0.012, DARK); },
  cloth() { return new Kit(58).box(0.4, 0.44, 0.014, '#fff', [0.215, -0.44, 0], [0, 0, 0], { team: 1, low: 1 }).box(0.4, 0.035, 0.02, '#f6ecd6', [0.215, -0.1, 0], [0, 0, 0], { low: 1 }).box(0.4, 0.035, 0.02, '#f6ecd6', [0.215, -0.42, 0], [0, 0, 0], { low: 1 }).gable(0.2, 0.12, 0.014, '#fff', [0.115, -0.44, 0], [180, 0, 0], { team: 1, low: 1 }).gable(0.2, 0.12, 0.014, '#fff', [0.315, -0.44, 0], [180, 0, 0], { team: 1, low: 1 }); },

  // ---------------------------------------------------------------- boats and ships
  /** A rowing boat. The sea level is at y = 0, and it looks to +z. */
  boat() {
    const k = new Kit(60), hull = [[-0.44, 0.13, 0.13], [-0.2, 0.2, 0.1], [0.08, 0.21, 0.1], [0.32, 0.13, 0.13], [0.5, 0.015, 0.2]];
    hull.forEach(([z, w, y], i) => { const n = hull[i + 1]; if (n) for (const s of [-1, 1]) k.beam([s * w, y, z], [s * n[1], n[2], n[0]], 0.03, PALE, { low: 1 }).beam([s * w * 0.8, y - 0.08, z], [s * n[1] * 0.8, n[2] - 0.08, n[0]], 0.05, WOOD, { low: 1 }); });
    k.box(0.3, 0.03, 0.72, DARK, [0, -0.03, 0], [0, 0, 0], { low: 1 }).box(0.27, 0.07, 0.03, WOOD, [0, 0.03, -0.44], [0, 0, 0], { low: 1 });
    for (const z of [-0.14, 0.16]) k.box(0.36, 0.02, 0.08, PALE, [0, 0.08, z], [0, 0, 0], { low: 1 });
    return k.box(0.12, 0.09, 0.012, '#fff', [0, 0.1, -0.47], [0, 0, 0], { team: 1, low: 1 });
  },
  /** One oar. It turns around the edge of the boat. */
  oar() { return new Kit(61).beam([-0.14, 0.07, 0], [0.36, -0.1, 0], 0.012, PALE, { low: 1 }).box(0.13, 0.02, 0.06, PALE, [0.38, -0.12, 0], [0, 0, -18], { low: 1 }); },
  /** The ship that comes at every high tide. It looks to +z. */
  ship() {
    const k = new Kit(62), rib = [[-1.25, 0.36, 0.62], [-0.8, 0.47, 0.44], [-0.2, 0.52, 0.36], [0.4, 0.47, 0.38], [0.95, 0.3, 0.5], [1.4, 0.03, 0.74]];
    rib.forEach(([z, w, y], i) => { const n = rib[i + 1]; if (n) for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { const f = 1 - j * 0.11, d = j * 0.13; k.beam([s * w * f, y - d, z], [s * n[1] * f, n[2] - d, n[0]], 0.075, j ? (j % 2 ? WOOD : '#7a5735') : GOLD, { low: 1 }); } });
    k.box(0.8, 0.05, 2.0, PALE, [0, 0.24, -0.15], [0, 0, 0], { low: 1 }).box(0.72, 0.5, 0.06, WOOD, [0, 0.12, -1.25], [0, 0, 0], { low: 1 }).box(0.66, 0.05, 0.5, PALE, [0, 0.62, -1.02], [0, 0, 0], { low: 1 });
    for (const x of [-0.31, 0.31]) k.beam([x, 0.62, -0.8], [x, 0.84, -0.8], 0.018, DARK).beam([x, 0.62, -1.24], [x, 0.84, -1.24], 0.018, DARK).beam([x, 0.84, -0.8], [x, 0.84, -1.24], 0.016, WOOD);
    // The mast, and a big sail full of wind
    k.beam([0, 0.25, 0.1], [0, 2.75, 0.02], 0.05, DARK, { top: 0.6 }).beam([-0.82, 2.35, 0.1], [0.82, 2.35, 0.1], 0.032, WOOD).beam([0, 0.6, 1.35], [0, 2.6, 0.05], 0.008, PALE, { sides: 3 });
    const belly = (j, i) => 0.12 + Math.sin(j / 7 * Math.PI) * 0.4 * (1 - i * i / 14);
    for (let j = 0; j < 7; j++) for (let i = -2; i <= 2; i++) { const [a, b] = [belly(j, i), belly(j + 1, i)], up = 0.215; k.box(0.325, Math.hypot(up, b - a) + 0.02, 0.02, i % 2 ? '#c8553a' : '#f4ead4', [i * 0.31, 0.84 + j * up, a], [Math.atan2(b - a, up) * 180 / Math.PI, 0, 0], { low: 1 }); }
    k.box(0.36, 0.14, 0.014, '#f4ead4', [0.18, 2.72, 0.02], [0, 0, 0], { low: 1 });
    // What it brings
    for (const [x, z, s] of [[-0.18, 0.55, 0.24], [0.14, 0.6, 0.2], [-0.02, -0.35, 0.26]]) k.box(s, s * 0.8, s, PALE, [x, 0.28, z], [0, x * 90, 0], { low: 1 });
    return k.tube(0.11, 0.2, WOOD, [0.24, 0.28, -0.3], [0, 0, 0], { sides: 8, low: 1 }).tube(0.1, 0.18, '#7a5735', [0.28, 0.28, 0.22], [0, 0, 0], { sides: 8, low: 1 }).tube(0.05, 0.1, '#ffd889', [0, 0.84, -1.24], [0, 0, 0], { sides: 6, glow: 0.7 });
  },

  // ---------------------------------------------------------------- building sites
  /** Poles and planks around something that is being built. */
  scaffold() {
    const k = new Kit(63), posts = around(5, 0.74, 0.3);
    for (const [x, z] of posts) k.beam([x, 0, z], [x * 0.96, 0.86, z * 0.96], 0.022, PALE);
    posts.forEach(([x, z], i) => { const n = posts[(i + 1) % 5]; k.beam([x, 0.44, z], [n[0], 0.44, n[1]], 0.016, WOOD); if (i % 2) k.beam([x, 0.8, z], [n[0], 0.8, n[1]], 0.016, WOOD); });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) k.beam([-0.95, 0.04 + i * 0.07, 0.42 + j * 0.08 + i * 0.04], [-0.55, 0.04 + i * 0.07, 0.52 + j * 0.08 + i * 0.04], 0.038, i ? PALE : WOOD, { sides: 6 });
    return stones(k, [[0.62, 0.62, 0.08], [0.72, 0.52, 0.07], [0.58, 0.74, 0.06]]);
  },
  /** A dike that is still being built: a ring of poles, and earth that is heaped up inside. */
  dike() {
    const k = new Kit(64);
    for (let s = 0; s < 6; s++) for (let i = 0; i < 6; i++) { const a = (s * 60) * Math.PI / 180, t = -0.42 + i * 0.168; k.beam([Math.cos(a) * 0.8 - Math.sin(a) * t, -0.7, Math.sin(a) * 0.8 + Math.cos(a) * t], [Math.cos(a) * 0.8 - Math.sin(a) * t, 0.16 + k.dice() * 0.1, Math.sin(a) * 0.8 + Math.cos(a) * t], 0.045, i % 2 ? DARK : WOOD, { sides: 5 }); }
    return stones(k.ball(0.66, EARTH, [0, -0.22, 0], { flat: 0.5, wild: 0.12, low: 1 }), [[0.3, 0.1, 0.12], [-0.25, 0.2, 0.1], [0.02, -0.32, 0.11]]);
  },

  // ---------------------------------------------------------------- what floats past at high tide. The sea level is at y = 0
  shoal() {
    const k = new Kit(65);
    for (const [x, z, a, up] of [[-0.2, 0.12, 20, 0.02], [0.16, 0.02, 30, 0.03], [-0.02, -0.22, 12, 0.01], [0.3, 0.26, 40, 0.0], [-0.36, -0.12, 8, 0.0], [0.08, 0.34, 26, 0.02], [0.36, -0.2, 18, 0.01]]) k.add(FISH(), [1.5, 1.5, 1.5], k.dice() < 0.4 ? '#f1b7a3' : '#d3e0e6', [x, up, z], [0, a, 0], { low: 1 });
    return k;
  },
  barrel() { const k = new Kit(66); k.tube(0.17, 0.44, WOOD, [-0.2, 0.08, 0], [0, 0, -84], { sides: 10, low: 1 }); for (const x of [-0.13, 0.12]) k.tube(0.182, 0.045, IRON, [x, 0.08 + (x + 0.2) * 0.1, 0], [0, 0, -84], { sides: 10, low: 1 }); return k.tube(0.13, 0.02, PALE, [0.235, 0.125, 0], [0, 0, -84], { sides: 9, low: 1 }); },
  planks() { const k = new Kit(67); for (const [z, a, y] of [[-0.2, 5, 0], [0.0, -3, 0.01], [0.19, 8, 0]]) k.box(0.95, 0.05, 0.15, k.dice() < 0.5 ? PALE : '#a9835a', [0, y, z], [0, a, 0], { low: 1 }); return k.box(0.6, 0.05, 0.14, WOOD, [0.05, 0.055, 0.02], [0, 38, 0], { low: 1 }).beam([-0.25, 0.06, -0.3], [-0.2, 0.06, 0.3], 0.018, '#efe6d2', { low: 1 }); },
  crate() { return new Kit(68).box(0.36, 0.26, 0.36, PALE, [0, -0.04, 0], [6, 24, 5], { low: 1 }).box(0.38, 0.045, 0.38, WOOD, [0, 0.2, -0.01], [6, 24, 5], { low: 1 }).box(0.06, 0.28, 0.39, DARK, [0, -0.045, 0], [6, 24, 5], { low: 1 }).ball(0.05, '#fffaf0', [0.0, 0.27, 0.0], { fine: 0, glow: 0.35 }); },

  // ---------------------------------------------------------------- what the sea leaves behind
  mussels() {
    const k = stones(new Kit(30), [[0, 0, 0.2], [0.24, 0.1, 0.13], [-0.22, 0.12, 0.14], [0.05, -0.24, 0.12]], STONE2);
    for (let i = 0; i < 26; i++) { const a = k.dice() * 6.28, r = k.dice() * 0.34; k.ball(0.052, k.dice() < 0.3 ? '#4d5a86' : '#2f3a5e', [Math.cos(a) * r, 0.12 * (1 - r) + 0.03, Math.sin(a) * r], { fine: 0, flat: 0.62, wild: 0.02 }); }
    return k;
  },
  driftwood() {
    const k = new Kit(31);
    k.beam([-0.5, 0.06, 0.1], [0.42, 0.13, -0.1], 0.075, '#b9a68a', { top: 0.65, sides: 7 }).beam([-0.3, 0.05, -0.24], [0.46, 0.07, 0.2], 0.055, '#a08c70', { top: 0.6, sides: 6 }).beam([0.05, 0.1, 0], [0.2, 0.42, 0.12], 0.028, '#b9a68a', { top: 0.4 }).beam([-0.24, 0.1, 0.05], [-0.42, 0.3, -0.12], 0.024, '#a08c70', { top: 0.4 });
    return k.box(0.34, 0.03, 0.12, PALE, [-0.1, 0.03, 0.32], [0, 24, 4]).box(0.3, 0.03, 0.1, '#a08c70', [0.26, 0.02, 0.36], [0, -40, 0]);
  },
  pool() {
    const k = new Kit(32);
    k.tube(0.46, 0.05, '#3f9aa6', [0, 0, 0], [0, 0, 0], { sides: 12, glow: 0.02 });
    for (const [x, z] of around(12, 0.48)) k.ball(0.08 + k.dice() * 0.06, k.dice() < 0.5 ? STONE : STONE2, [x, 0.02, z], { fine: 0, flat: 0.7, wild: 0.05 });
    // Fish that were too slow
    for (const [x, z, a] of [[-0.16, 0.08, 20], [0.14, -0.1, -40], [0.1, 0.2, 75]]) k.add(FISH(), [1, 1, 1], '#c7d3da', [x, 0.09, z], [0, a, 0]);
    return k;
  },
  wreck() {
    const k = new Kit(33), rib = (x, w, h, lean) => { for (const s of [-1, 1]) k.beam([x, 0, s * w * 0.35], [x + lean, h * 0.55, s * w], 0.032, DARK).beam([x + lean, h * 0.55, s * w], [x + lean * 1.6, h, s * w * 0.86], 0.026, DARK, { top: 0.6 }); };
    k.beam([-0.82, 0.05, 0], [0.7, 0.05, 0], 0.05, DARK).beam([0.7, 0.05, 0], [0.98, 0.56, 0], 0.045, DARK, { top: 0.6 });
    [[-0.6, 0.24, 0.42], [-0.34, 0.33, 0.52], [-0.08, 0.36, 0.56], [0.18, 0.34, 0.5], [0.44, 0.24, 0.44]].forEach(([x, w, h], i) => rib(x, w, h * (i === 2 ? 0.7 : 1), 0.04));
    for (const [y, w] of [[0.1, 0.24], [0.2, 0.32]]) k.beam([-0.62, y, w * 0.9], [0.5, y, w * 0.86], 0.026, WOOD).beam([-0.62, y, -w * 0.9], [0.24, y, -w], 0.026, WOOD);
    return k.beam([-0.1, 0, 0], [-0.42, 1.0, 0.12], 0.034, WOOD, { top: 0.6 }).beam([-0.52, 0.72, -0.2], [-0.14, 0.76, 0.4], 0.018, WOOD).box(0.2, 0.26, 0.01, '#cfc5ad', [-0.3, 0.44, 0.12], [0, 60, 8], { wild: 0.05 }).box(0.17, 0.14, 0.14, PALE, [0.32, 0.02, 0.44], [0, 24, 0]);
  },
  oysters() {
    const k = stones(new Kit(34), [[0, 0, 0.17], [0.28, 0.05, 0.12], [-0.25, 0.08, 0.14], [0.02, 0.27, 0.12]], '#8d877c');
    for (let i = 0; i < 20; i++) { const a = k.dice() * 6.28, r = k.dice() * 0.4; k.ball(0.07, k.dice() < 0.5 ? '#cfc7b8' : '#a9a294', [Math.cos(a) * r, 0.1 * (1 - r) + 0.03, Math.sin(a) * r], { fine: 0, flat: 0.42, wild: 0.03 }); }
    for (const [x, z] of [[0.08, 0.1], [-0.16, 0.14], [0.2, -0.06]]) k.ball(0.036, '#fffaf0', [x, 0.16, z], { glow: 0.25 });
    return k;
  },
  clam() {
    const k = new Kit(35), half = (lean, y) => { for (let i = -3; i <= 3; i++) k.beam([0, y, -0.24], [Math.sin(i * 0.32) * 0.5, y + Math.sin(lean) * 0.5 * Math.cos(i * 0.32), -0.24 + Math.cos(lean) * 0.56 * Math.cos(i * 0.32)], 0.05, i % 2 ? '#c9b7c6' : '#e3d5dc', { sides: 6, top: 1.9 }); };
    half(0.04, 0.05); half(0.95, 0.08);
    return stones(k.ball(0.2, '#e79aa8', [0, 0.12, 0.02], { flat: 0.35 }).ball(0.1, '#fffaf2', [0, 0.23, 0.06], { glow: 0.45 }), [[0.5, 0.1, 0.1], [-0.48, 0, 0.12]], STONE2);
  },
  chest() {
    const k = new Kit(36);
    k.box(0.52, 0.24, 0.34, WOOD, [0, 0, 0], [0, 16, 5]).box(0.54, 0.05, 0.36, GOLD, [0.0, 0.17, 0], [0, 16, 5]);
    for (const x of [-0.17, 0.17]) k.box(0.05, 0.26, 0.37, GOLD, [x * 0.96, 0, -x * 0.28], [0, 16, 5]);
    k.add(HALFTUBE(), [0.52, 0.3, 0.3], WOOD, [-0.04, 0.3, -0.18], [-58, 16, 0]);
    for (let i = 0; i < 12; i++) k.ball(0.05, i % 3 ? GOLD : '#fffaf0', [k.dice() * 0.34 - 0.17, 0.25 + k.dice() * 0.05, k.dice() * 0.18 - 0.08], { fine: 0, glow: 0.12 });
    return stones(k, [[0.4, 0.22, 0.08], [-0.42, 0.14, 0.09]], STONE2);
  },
};

/** The lighthouse grows in three stages. */
function lighthouse(stage) {
  const k = new Kit(11), rows = [[0.5, 0.44, 0, 0.62], [0.42, 0.36, 0.62, 0.5], [0.355, 0.31, 1.12, 0.48], [0.305, 0.27, 1.6, 0.5]];
  k.tube(0.72, 0.1, STONE2, [0, -0.04, 0], [0, 0, 0], { sides: 11, wild: 0.05 });
  rows.slice(0, stage === 1 ? 1 : stage === 2 ? 3 : 4).forEach(([r, top, y, h], i) => k.tube(r, h, i ? '#f2ead9' : STONE, [0, y + 0.04, 0], [0, i * 15, 0], { top: top / r, sides: 12, wild: 0.01, ...(i === 2 && { team: 1 }) }));
  k.box(0.17, 0.3, 0.05, DARK, [0, 0.06, 0.47]).box(0.07, 0.1, 0.05, WINDOW, [0, 0.82, 0.38], [0, 0, 0], { glow: stage > 1 ? 0.22 : 0 });
  if (stage === 3) {
    k.tube(0.42, 0.06, WOOD, [0, 2.1, 0], [0, 0, 0], { sides: 12 }).tube(0.2, 0.3, '#ffe9a0', [0, 2.16, 0], [0, 0, 0], { sides: 8, glow: 1.6 });
    for (const [x, z] of around(8, 0.38)) k.beam([x, 2.14, z], [x, 2.32, z], 0.012, DARK);
    for (const [x, z] of around(6, 0.22)) k.beam([x, 2.14, z], [x, 2.48, z], 0.016, DARK);
    return k.tube(0.33, 0.28, '#fff', [0, 2.46, 0], [0, 0, 0], { top: 0.08, sides: 10, team: 1 }).ball(0.05, GOLD, [0, 2.77, 0], { fine: 0 });
  }
  // Still being built: poles, planks and stones around it
  const high = stage === 1 ? 0.95 : 1.95, r = 0.62;
  for (const [x, z] of around(6, r, 0.3)) k.beam([x, 0, z], [x * 0.92, high, z * 0.92], 0.02, PALE);
  for (let y = 0.5; y < high; y += 0.5) around(6, r * 0.97, 0.3).forEach(([x, z], i, all) => { const n = all[(i + 1) % 6]; k.beam([x, y, z], [n[0], y, n[1]], 0.014, WOOD); });
  k.box(0.5, 0.03, 0.2, PALE, [0.32, high - 0.42, 0.46], [0, 38, 0]).beam([0.1, high - 0.1, 0.5], [0.62, high + 0.24, 0.62], 0.022, DARK).beam([0.6, high + 0.22, 0.62], [0.6, high - 0.3, 0.62], 0.007, PALE, { sides: 3 }).box(0.12, 0.1, 0.12, STONE, [0.6, high - 0.4, 0.62]);
  return stones(k, [[-0.68, 0.36, 0.09], [-0.58, 0.48, 0.08], [-0.74, 0.22, 0.07]]);
}

import * as THREE from 'three';
let fish = null, half = null;
function FISH() { return fish ??= new THREE.ConeGeometry(0.045, 0.2, 5).rotateZ(-Math.PI / 2).toNonIndexed(); }
function HALFTUBE() { return half ??= new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).toNonIndexed(); }

const ready = new Map();
/** The finished shape of a model. Every one is made only once. */
export function model(name) { if (!ready.has(name)) ready.set(name, MODELS[name]().done()); return ready.get(name); }
