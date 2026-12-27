// The portraits of the characters, made from the same building blocks as everything else. Only make-pictures.mjs needs this: the game shows the finished pictures.
// Everybody looks towards +z, and y = 0 is at the shoulders.
import { Kit } from '/scripts/kit.js';

const L = { low: 1 }, OWN = { team: 1, low: 1 }, FLAT = [0, 0, 0], both = (f) => { f(-1); f(1); };

/** Chest, neck and head. `skin`: their colour, and `red` for nose and cheeks. */
function person(seed, skin, red, { eyes = '#2b2320', brows = '', wide = 1 } = {}) {
  const k = new Kit(seed);
  k.tube(0.56 * wide, 1.1, '#fff', [0, -1.14, 0], FLAT, { ...OWN, top: 0.53, sides: 10 }).tube(0.14, 0.2, skin, [0, -0.08, 0], FLAT, { ...L, sides: 8 });
  k.ball(0.33, skin, [0, 0.36, 0], { ...L, flat: 1.06, fine: 2 }).ball(0.062, red, [0, 0.33, 0.335], L);
  both((s) => { k.ball(0.2 * wide, '#fff', [s * 0.36 * wide, -0.24, 0], OWN).ball(0.07, skin, [s * 0.33, 0.35, 0], L).ball(0.042, eyes, [s * 0.125, 0.42, 0.292], L).ball(0.013, '#ffffff', [s * 0.125 + 0.014, 0.437, 0.331], { ...L, fine: 0 }); if (brows) k.box(0.13, 0.028, 0.04, brows, [s * 0.13, 0.49, 0.285], [0, s * 18, s * -8], L); });
  return k;
}
const cheeks = (k, color) => { both((s) => k.ball(0.06, color, [s * 0.2, 0.29, 0.245], { ...L, flat: 0.7 })); return k; };
const smile = (k, color, w = 0.075, y = 0.185) => k.beam([-w, y + 0.035, 0.272], [-w * 0.35, y, 0.305], 0.014, color, L).beam([-w * 0.4, y, 0.305], [w * 0.4, y, 0.305], 0.015, color, L).beam([w * 0.35, y, 0.305], [w, y + 0.035, 0.272], 0.014, color, L);

export const FACES = {
  /** A beard like a wave, a captain's cap, and a basket full of herring. */
  holm() {
    const k = person(1, '#dd9d73', '#cf7f5c', { brows: '#cfc8ba', wide: 1.08 });
    k.ball(0.27, '#e6e0d3', [0, 0.155, 0.1], { ...L, flat: 0.92, wild: 0.05 }).ball(0.16, '#e6e0d3', [0, 0.0, 0.15], { ...L, wild: 0.04 }); both((s) => k.ball(0.105, '#f1ece1', [s * 0.085, 0.235, 0.29], { ...L, flat: 0.55 }).ball(0.1, '#e6e0d3', [s * 0.28, 0.27, 0.08], { ...L, flat: 1.4, wild: 0.03 }));
    k.tube(0.345, 0.12, '#1f3040', [0, 0.555, -0.015], [-6, 0, 0], { ...L, sides: 14 }).tube(0.36, 0.13, '#f4efe4', [0, 0.66, -0.03], [-6, 0, 0], { ...L, top: 1.16, sides: 14 }).box(0.42, 0.03, 0.2, '#16222e', [0, 0.545, 0.36], [14, 0, 0], L).ball(0.05, '#e8b23c', [0, 0.63, 0.325], L);
    both((s) => k.box(0.17, 0.06, 0.05, '#f4efe4', [s * 0.13, -0.1, 0.24], [-16, 0, s * -34], L)); for (const y of [-0.3, -0.46]) k.ball(0.036, '#e8b23c', [0.0, y, 0.4 - y * 0.1], L);
    k.tube(0.14, 0.3, '#b8934a', [0.47, -0.16, -0.2], FLAT, { ...L, top: 1.3, sides: 9 }).ring(0.182, 0.028, '#8a6440', [0.47, 0.14, -0.2], [90, 0, 0], L).box(0.07, 0.5, 0.05, '#8a6440', [0.27, -0.5, 0.33], [-14, 0, 4], L);
    for (const [x, a, c] of [[0.38, 16, '#8fb0c0'], [0.475, -3, '#c7dbe3'], [0.57, -20, '#a9c3cf']]) { const lean = a / 57.3, top = [x - Math.sin(lean) * 0.27, 0.08 + Math.cos(lean) * 0.27, -0.14]; k.tube(0.06, 0.24, c, [x, 0.08, -0.14], [0, 0, a], { ...L, top: 0.3, sides: 6 }).gable(0.03, 0.11, 0.17, c, top, [180 - a, 90, 0], L); }
    return k;
  },
  /** A shawl, round glasses, and a gull that knows everything first. */
  gentle() {
    const k = cheeks(person(2, '#efc6a4', '#e5a488', { brows: '#f3efe6', wide: 0.95 }), '#eba68e');
    k.ball(0.37, '#fff', [0, 0.41, -0.07], { ...OWN, flat: 1.04, fine: 2 }).ball(0.3, '#efebe2', [0, 0.53, 0.1], { ...L, flat: 0.62, wild: 0.03 }).ball(0.12, '#efebe2', [0, 0.76, -0.08], { ...L, wild: 0.02 });
    both((s) => k.ring(0.095, 0.013, '#d9a53a', [s * 0.125, 0.415, 0.345], FLAT, L).beam([s * 0.21, 0.42, 0.33], [s * 0.34, 0.43, 0.05], 0.011, '#d9a53a', L)); k.beam([-0.03, 0.425, 0.35], [0.03, 0.425, 0.35], 0.011, '#d9a53a', L); smile(k, '#b5614f');
    k.tube(0.42, 0.2, '#fff', [0, -0.24, 0.01], FLAT, { ...OWN, top: 0.55, sides: 10 }).ball(0.08, '#fff', [0, -0.09, 0.22], OWN); both((s) => k.beam([0, -0.1, 0.24], [s * 0.12, -0.36, 0.36], 0.05, '#fff', { ...OWN, top: 1.5 }));
    // The gull
    k.ball(0.125, '#f7f5ef', [-0.52, 0.1, -0.02], { ...L, flat: 0.9 }).ball(0.085, '#ffffff', [-0.47, 0.25, 0.04], L).beam([-0.45, 0.245, 0.11], [-0.42, 0.225, 0.2], 0.024, '#f0a02c', { ...L, top: 0.2 }).ball(0.016, '#20242a', [-0.44, 0.275, 0.115], { ...L, fine: 0 }).ball(0.1, '#9fb0ba', [-0.6, 0.12, 0.0], { ...L, flat: 0.75 }).beam([-0.62, 0.1, -0.06], [-0.76, 0.03, -0.2], 0.045, '#2b323a', { ...L, top: 0.2 }); both((s) => k.beam([-0.52 + s * 0.035, 0.01, 0], [-0.52 + s * 0.035, -0.1, 0], 0.012, '#f0a02c', L));
    return k;
  },
  /** One is tall and has the beard, the other one has the hammer. */
  fair() {
    const a = cheeks(person(3, '#d8986f', '#c67c5a', { brows: '#5a3a26' }), '#cf8763'), b = cheeks(person(4, '#eab990', '#dd9270', { brows: '#b5562a', wide: 1.05 }), '#e39c7c');
    a.ball(0.25, '#6b4630', [0, 0.17, 0.09], { ...L, flat: 0.95, wild: 0.05 }).ball(0.34, '#6b4630', [0, 0.42, -0.06], { ...L, wild: 0.02 }); both((s) => a.ball(0.085, '#7a5238', [s * 0.07, 0.24, 0.3], { ...L, flat: 0.55 })); a.ball(0.35, '#fff', [0, 0.5, -0.04], { ...OWN, flat: 0.72 }).tube(0.345, 0.075, '#f2ead8', [0, 0.5, -0.02], [-8, 0, 0], { ...L, sides: 12 }).ball(0.07, '#f2ead8', [0, 0.78, -0.06], L);
    b.ball(0.335, '#c4622e', [0, 0.42, -0.06], { ...L, wild: 0.03 }); both((s) => b.ball(0.1, '#c4622e', [s * 0.09, 0.225, 0.3], { ...L, flat: 0.5 }).ball(0.07, '#c4622e', [s * 0.19, 0.2, 0.26], { ...L, flat: 0.6 }).box(0.09, 0.44, 0.03, '#75604a', [s * 0.2, -0.56, 0.36], [-10, 0, 0], L)); b.tube(0.34, 0.12, '#fff', [0, 0.56, -0.03], [-10, 0, 0], { ...OWN, top: 0.92, sides: 12 }).box(0.36, 0.03, 0.18, '#fff', [0, 0.55, 0.32], [10, 0, 0], OWN);
    const k = new Kit(5).with(a, -0.23, 0.18, -0.16, 10, 0.72).with(b, 0.26, -0.06, 0.12, -12, 0.7);
    return k.beam([0.66, -0.72, 0.36], [0.6, -0.02, 0.3], 0.03, '#b8905c', L).box(0.25, 0.11, 0.11, '#8f979c', [0.595, -0.04, 0.3], [0, 0, 6], L);
  },
  /** A collar like a wave, a silver circlet, and a spear within reach. */
  fierce() {
    const k = person(6, '#f1d6c4', '#e0ab98', { brows: '#17151a', wide: 0.98 });
    k.ball(0.36, '#1b1920', [0, 0.42, -0.075], { ...L, flat: 1.05, fine: 2 }); both((s) => k.beam([s * 0.27, 0.5, 0.05], [s * 0.36, -0.2, 0.1], 0.1, '#1b1920', { ...L, sides: 6, top: 0.75 }).beam([0, 0.68, 0.21], [s * 0.25, 0.5, 0.2], 0.075, '#1b1920', { ...L, sides: 6 }));
    k.tube(0.352, 0.045, '#d9dee7', [0, 0.545, -0.015], [-10, 0, 0], { ...L, sides: 16 }).ball(0.042, '#d23b3b', [0, 0.6, 0.345], L); k.box(0.11, 0.026, 0.03, '#b23a3f', [0, 0.185, 0.295], FLAT, L); both((s) => k.ball(0.022, '#d9dee7', [s * 0.34, 0.24, 0.06], L));
    both((s) => k.box(0.06, 0.46, 0.34, '#fff', [s * 0.33, -0.22, -0.04], [-4, s * -26, s * -20], OWN).box(0.03, 0.44, 0.3, '#8c2f3a', [s * 0.297, -0.2, -0.01], [-4, s * -26, s * -20], L)); k.ball(0.06, '#d9dee7', [0, -0.16, 0.32], L); both((s) => k.beam([0, -0.16, 0.32], [s * 0.26, -0.13, 0.24], 0.014, '#d9dee7', L));
    return k.beam([0.52, -0.66, -0.2], [0.47, 0.4, -0.24], 0.024, '#b8905c', L).tube(0.065, 0.25, '#aab3ba', [0.47, 0.38, -0.24], [0, 0, 3], { ...L, top: 0.04, sides: 4 }).tube(0.042, 0.055, '#8c2f3a', [0.47, 0.33, -0.24], [0, 0, 3], { ...L, sides: 6 });
  },
  /** Under this hat something is always growing. */
  cay() {
    const k = cheeks(person(7, '#8f5b3d', '#7f4b32', { eyes: '#1d1512', brows: '#231914', wide: 1.12 }), '#a5654a');
    k.ball(0.35, '#231914', [0, 0.42, -0.08], { ...L, wild: 0.05 }); both((s) => k.ball(0.17, '#231914', [s * 0.33, 0.3, -0.06], { ...L, wild: 0.05 }).ball(0.13, '#231914', [s * 0.37, 0.13, -0.05], { ...L, wild: 0.04 }).ring(0.055, 0.013, '#f0b93a', [s * 0.335, 0.19, 0.08], FLAT, L)); smile(k, '#e07f74', 0.09);
    k.tube(0.64, 0.035, '#e9cb7d', [0, 0.585, 0.0], [-9, 0, 0], { ...L, sides: 16, wild: 0.02 }).tube(0.36, 0.22, '#dfbd69', [0, 0.6, -0.02], [-9, 0, 0], { ...L, top: 0.82, sides: 12 }).tube(0.37, 0.065, '#fff', [0, 0.605, -0.02], [-9, 0, 0], { ...OWN, sides: 12, top: 0.97 });
    k.beam([0.17, 0.58, 0.33], [0.2, 0.79, 0.31], 0.018, '#5f8a3c', L).beam([0.18, 0.66, 0.33], [0.36, 0.75, 0.34], 0.045, '#7fae4a', { ...L, top: 0.15 }).beam([0.18, 0.66, 0.33], [0.02, 0.76, 0.34], 0.045, '#6f9e40', { ...L, top: 0.15 }).ball(0.075, '#ee6f7c', [0.2, 0.81, 0.31], { ...L, flat: 0.8 }).ball(0.034, '#ffd968', [0.2, 0.82, 0.375], L);
    both((s) => k.ball(0.15, '#f6efe0', [s * 0.13, -0.1, 0.17], { ...L, flat: 0.42 })); return k;
  },
  /** Three of the seven. The others are already marching. */
  voe() {
    const band = (k) => k.tube(0.345, 0.075, '#fff', [0, 0.52, -0.02], [-12, 0, 0], { ...OWN, sides: 14, top: 0.98 }), hair = (k, c) => k.ball(0.36, c, [0, 0.43, -0.075], { ...L, wild: 0.03 }).ball(0.3, c, [0, 0.58, 0.07], { ...L, flat: 0.55, wild: 0.02 });
    const a = smile(band(hair(cheeks(person(8, '#eebd97', '#de9777', { brows: '#a94c22' }), '#e79b80'), '#c25a28')), '#b04a44'), b = smile(band(hair(cheeks(person(9, '#c78a60', '#b3754f', { brows: '#2d1f18' }), '#c97c5c'), '#35261e')), '#9c4038'), c = smile(band(hair(cheeks(person(10, '#f3d2b8', '#e5a78e', { brows: '#c79a45' }), '#efb09a'), '#ecca74')), '#bd5a50');
    both((s) => { a.beam([s * 0.3, 0.36, 0], [s * 0.42, -0.1, 0.12], 0.085, '#c25a28', { ...L, top: 0.6 }).ball(0.06, '#fff', [s * 0.415, -0.1, 0.12], OWN); c.ball(0.15, '#ecca74', [s * 0.32, 0.62, -0.04], { ...L, wild: 0.03 }); }); b.ball(0.17, '#35261e', [0, 0.83, -0.1], { ...L, wild: 0.03 });
    const k = new Kit(11).with(b, -0.36, 0.2, -0.3, 14, 0.6).with(c, 0.36, 0.2, -0.3, -14, 0.6).with(a, 0, -0.06, 0.16, 0, 0.7);
    for (const [x, y] of [[-0.13, 0.6], [0.13, 0.66]]) k.beam([x, -0.5, -0.62], [x, y, -0.62], 0.018, '#b8905c', L).tube(0.05, 0.19, '#aab3ba', [x, y, -0.62], FLAT, { ...L, top: 0.05, sides: 4 });
    return k;
  },
};
