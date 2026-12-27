// Makes all sounds and the music of the game out of numbers: node make-sounds.mjs [folder]
import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[2] ?? '../../assets/sounds', RATE = 22050, TAU = Math.PI * 2; fs.mkdirSync(out, { recursive: true });
let seed = 7; const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }, noise = () => rnd() * 2 - 1;
const make = (seconds, f) => { const o = new Float32Array(Math.round(seconds * RATE)); for (let i = 0; i < o.length; i++) o[i] = f(i / RATE, i); return o; };
const env = (t, up, down) => Math.min(1, t / up) * Math.exp(-Math.max(0, t - up) / down);
const low = (s, hz) => { let y = 0; return s.map((x, i) => (y += (x - y) * (1 - Math.exp(-TAU * (typeof hz === 'function' ? hz(i / RATE) : hz) / RATE)))); };
const high = (s, hz) => { const l = low(s, hz); return s.map((x, i) => x - l[i]); };
const band = (s, a, b) => high(low(low(s, b), b), a);
const mix = (...all) => { const o = new Float32Array(Math.max(...all.map(([s, at = 0]) => s.length + Math.round(at * RATE)))); for (const [s, at = 0, v = 1] of all) { const d = Math.round(at * RATE); for (let i = 0; i < s.length; i++) o[i + d] += s[i] * v; } return o; };
const NOTES = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }, hz = (n) => 440 * 2 ** ((NOTES[n.slice(0, -1)] + (Number(n.at(-1)) + 1) * 12 - 69) / 12);

/** An open place by the water: many soft echoes. `loop`: the end rings on into the beginning. */
function space(s, { wet = 0.25, tail = 1.4, dull = 3000, loop = false } = {}) {
  const extra = loop ? 0 : Math.round(tail * RATE * 0.9), n = s.length + extra, sum = new Float32Array(n), rounds = loop ? 2 : 1;
  for (const ms of [31.7, 37.1, 41.3, 47.9, 55.3]) { const d = Math.round(ms * RATE / 1000), g = 10 ** (-3 * (d / RATE) / tail), k = 1 - Math.exp(-TAU * dull / RATE), ring = new Float32Array(d); let l = 0, p = 0; for (let r = 0; r < rounds; r++) for (let i = 0; i < n; i++) { l += (ring[p] - l) * k; const v = (s[i] ?? 0) + l * g; ring[p] = v; p = (p + 1) % d; if (r === rounds - 1) sum[i] += v / 5; } }
  for (const ms of [5.3, 1.9]) { const d = Math.round(ms * RATE / 1000), ring = new Float32Array(d); let p = 0; for (let r = 0; r < rounds; r++) { const first = r < rounds - 1 ? sum.slice() : sum; for (let i = 0; i < n; i++) { const e = ring[p], b = first[i] + e * 0.6; ring[p] = b; p = (p + 1) % d; first[i] = e - 0.6 * b; } } }
  return sum.map((x, i) => (s[i] ?? 0) * (1 - wet * 0.5) + x * wet);
}

// ---- instruments
const sine = (f, seconds, up, down, bend = 0) => { let p = 0; return make(seconds, (t) => { p += TAU * f * (1 + bend * Math.exp(-t * 28)) / RATE; return Math.sin(p) * env(t, up, down); }); };
const kalimba = (f, v = 1) => { const p = rnd(); return make(1.9, (t) => v * (Math.sin(TAU * f * t) * env(t, 0.003, 0.55) + 0.22 * Math.sin(TAU * f * 2 * t + p) * env(t, 0.002, 0.2) + 0.16 * v * Math.sin(TAU * f * 5.4 * t) * env(t, 0.001, 0.035))); };
const marimba = (f, v = 1) => make(0.7, (t) => v * (Math.sin(TAU * f * t) * env(t, 0.002, 0.16) + 0.3 * v * Math.sin(TAU * f * 3.93 * t) * env(t, 0.001, 0.04)));
/** A plucked string: a little noise that runs in a circle and gets softer. */
function harp(f, v = 1, seconds = 3.4) { const d = RATE / f, n = Math.floor(d - 0.5), frac = d - 0.5 - n, ring = Float32Array.from({ length: n + 2 }, noise); let soft = low(ring, 900 + f * 3 * v); const o = new Float32Array(Math.round(seconds * RATE)), keep = 0.9985 - 0.35 / f; let p = 0, last = 0; const L = n + 1, buf = soft.slice(0, L); for (let i = 0; i < o.length; i++) { const a = buf[p], b = buf[(p + 1) % L], x = a * frac + b * (1 - frac), y = (x + last) * 0.5 * keep; last = x; buf[p] = y; p = (p + 1) % L; o[i] = x * v * Math.min(1, (o.length - i) / (RATE * 0.2)); } const top = o.reduce((m, x) => Math.max(m, Math.abs(x)), 1e-6); return o.map((x) => x / top * v); }
const pad = (f, seconds, v = 1) => { const ps = [0, 1, 2].map(() => rnd() * 6), ds = [-0.0022, 0, 0.0026], hs = [1, 0.42, 0.2, 0.09]; return make(seconds + 1.6, (t) => { let x = 0; for (let k = 0; k < 3; k++) for (let h = 0; h < 4; h++) x += hs[h] * Math.sin(TAU * f * (h + 1) * (1 + ds[k]) * t + ps[k] * (h + 1)); return x / 3 * v * Math.min(1, t / 1.1) * Math.min(1, (seconds + 1.6 - t) / 1.6) * (0.9 + 0.1 * Math.sin(t * 2.1 + ps[0])); }); };
const flute = (f, seconds, v = 1) => { let p = 0; const air = band(make(seconds + 0.2, noise), f * 0.9, f * 2.2); return make(seconds + 0.2, (t, i) => { p += TAU * f * (1 + 0.0045 * Math.min(1, Math.max(0, t - 0.25) * 3) * Math.sin(TAU * 5.1 * t)) / RATE; const e = Math.min(1, t / 0.09) * Math.min(1, (seconds + 0.2 - t) / 0.2); return v * e * (Math.sin(p) + 0.2 * Math.sin(2 * p) + 0.07 * Math.sin(3 * p) + air[i] * 0.22); }); };
const tom = (f, v = 1, down = 0.2) => { let p = 0; const skin = low(make(0.05, noise), 1500); return make(down * 5, (t, i) => { p += TAU * f * (1 + 0.75 * Math.exp(-t * 32)) / RATE; return v * (Math.sin(p) * env(t, 0.002, down) + (skin[i] ?? 0) * 0.7 * env(t, 0.001, 0.012)); }); };
const slap = (v = 1) => { const n = band(make(0.12, noise), 700, 3600); return n.map((x, i) => v * 1.5 * x * env(i / RATE, 0.001, 0.022)); };
const shaker = (v = 1) => { const n = high(make(0.09, noise), 5200); return n.map((x, i) => v * x * env(i / RATE, 0.014, 0.018)); };
const block = (f, v = 1) => make(0.12, (t) => v * (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 1.51 * t)) * env(t, 0.001, 0.018));
const bell = (f, seconds, v = 1) => make(seconds, (t) => v * [[0.5, 0.35, 1.3], [1, 1, 1], [1.19, 0.5, 0.7], [1.5, 0.35, 0.5], [2, 0.55, 0.45], [2.52, 0.25, 0.25], [2.98, 0.22, 0.2], [4.1, 0.16, 0.1]].reduce((s, [k, a, d]) => s + a * Math.sin(TAU * f * k * t) * env(t, 0.002, d * seconds * 0.38), 0) / 2.6);
const wave = (seconds, up, bright) => { const n = make(seconds, noise), a = low(n, (t) => 260 + bright * Math.sin(Math.PI * Math.min(1, t / seconds)) ** 1.5), b = high(low(n, 7000), 3000); return a.map((x, i) => { const t = i / RATE, e = Math.min(1, t / up) ** 1.6 * Math.min(1, (seconds - t) / (seconds - up)) ** 1.8; return e * (x * 2.2 + b[i] * 0.22 * e); }); };

function save(name, s, peak = 0.8, { loop = false } = {}) {
  const mean = s.reduce((a, x) => a + x, 0) / s.length, top = s.reduce((m, x) => Math.max(m, Math.abs(x - mean)), 1e-6), n = s.length, f = loop ? 0 : Math.round(0.03 * RATE), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round((s[i] - mean) / top * peak * (f ? Math.min(1, (n - 1 - i) / f, i / 20) : 1) * 32767), 44 + i * 2);
  fs.writeFileSync(path.join(out, `${name}.wav`), b);
}
/** A piece that can be played round and round: whatever rings on after the end comes in again at the beginning. */
function piece(beats, bpm, play) {
  const n = Math.round(beats * 60 / bpm * RATE), o = new Float32Array(n), beat = 60 / bpm;
  play((s, at, v = 1) => { const d = Math.round(at * beat * RATE); for (let i = 0; i < s.length; i++) o[(i + d) % n] += s[i] * v; }, beat);
  return o;
}

// ---- small sounds
save('pick', mix([block(880, 0.8)], [marimba(660, 0.5), 0.01]), 0.35);
save('no', mix([tom(120, 0.8, 0.07)], [tom(95, 1, 0.09), 0.11]), 0.5);
save('send', mix([marimba(hz('D5'), 0.7)], [marimba(hz('G5'), 1), 0.075], [slap(0.12)]), 0.42);
save('whistle', space((() => { let p = 0; const air = high(make(0.62, noise), 2500); return make(0.62, (t, i) => { const f = t < 0.2 ? 1500 + t * 4200 : 2340 - Math.max(0, t - 0.34) * 3300; p += TAU * f / RATE; return (Math.sin(p) + air[i] * 0.16) * Math.min(1, t / 0.03, (0.62 - t) / 0.1); }); })(), { wet: 0.3, tail: 0.7 }), 0.32);
save('build', space(mix(...[0, 0.17, 0.34].flatMap((t, k) => [[tom(190 - k * 14, 0.7, 0.05), t], [slap(0.9), t], [block(520 + k * 30, 0.3), t]]), [tom(75, 1, 0.16), 0.52]), { wet: 0.16, tail: 0.5 }), 0.6);
save('hammer', space(mix([slap(0.7)], [block(640, 0.7)], [tom(210, 0.5, 0.035)]), { wet: 0.14, tail: 0.35 }), 0.42);
// The bell of a buoy far out: it swings, so the clapper hits twice, not quite even
save('buoy', space(mix([bell(587, 2.6, 1)], [bell(587, 2.2, 0.55), 0.34]), { wet: 0.5, tail: 2.2, dull: 2200 }), 0.5);
save('undo', mix([marimba(hz('G5'), 0.8)], [marimba(hz('D5'), 0.8), 0.07], [marimba(hz('B4'), 0.7), 0.14]), 0.38);
save('march', mix([tom(105, 1, 0.1)], [slap(0.5), 0.0], [tom(105, 0.7, 0.08), 0.14], [tom(140, 0.8, 0.08), 0.21]), 0.55);
save('attack', space(mix([tom(82, 1, 0.16)], [tom(82, 0.8, 0.12), 0.13], [tom(110, 1, 0.12), 0.26], [slap(1), 0.26], [slap(0.7), 0.13]), { wet: 0.2, tail: 0.6 }), 0.7);
save('goods', mix([marimba(hz('B5'), 0.5)], [block(1250, 0.25), 0.02], [marimba(hz('E6'), 0.4), 0.05]), 0.28);
const horn = (f, seconds) => { let p = 0; return low(make(seconds, (t) => { p += TAU * f * (1 + 0.02 * Math.min(0, t * 12 - 1)) / RATE; let x = 0; for (let h = 1; h < 9; h++) x += Math.sin(p * h) / h ** 1.1; return x * Math.min(1, t / 0.07, (seconds - t) / 0.16); }), 1300); };
save('horn', space(mix([horn(hz('A3'), 0.42)], [horn(hz('E4'), 0.8), 0.4]), { wet: 0.35, tail: 1.3 }), 0.6);
save('ship', space(mix([bell(784, 1.5, 0.9)], [bell(784, 1.7, 1), 0.24], [low(make(1.6, (t) => noise() * env(t, 0.4, 0.5)), 700), 0, 1.1]), { wet: 0.4, tail: 1.6 }), 0.42);
save('warn', space(mix([bell(1180, 0.9, 1)], [bell(1180, 1.2, 1), 0.2]), { wet: 0.22, tail: 0.7 }), 0.5);
save('bell', space(mix(...[0, 0.62, 1.24].map((t) => [bell(392, 3.4, 1), t])), { wet: 0.3, tail: 1.8 }), 0.75);
save('splash', space(mix([wave(1.0, 0.06, 2600)], [(() => { let p = 0; return make(0.5, (t) => { p += TAU * (180 + t * 700) / RATE; return Math.sin(p) * env(t, 0.01, 0.1) * 0.5; }); })(), 0.12]), { wet: 0.2, tail: 0.6 }), 0.55);
save('clash', mix([block(1900, 0.6)], [slap(0.7)], [(() => { const n = band(make(0.1, noise), 2500, 6000); return n.map((x, i) => x * env(i / RATE, 0.001, 0.02)); })(), 0, 0.8]), 0.4);
save('arrow', (() => { const n = make(0.24, noise), l = band(n, 900, 3200); return l.map((x, i) => { const t = i / RATE; return x * Math.min(1, t / 0.02) * Math.exp(-t * 14); }); })(), 0.22);
save('crumble', space(mix(...Array.from({ length: 13 }, (_, k) => [tom(60 + rnd() * 90, 0.5 + rnd() * 0.5, 0.05 + rnd() * 0.08), k * 0.05 + rnd() * 0.07]), ...Array.from({ length: 10 }, () => [slap(0.4 + rnd() * 0.5), rnd() * 0.7]), [low(make(1.1, (t) => noise() * env(t, 0.03, 0.3)), 420), 0, 1.6]), { wet: 0.22, tail: 0.9 }), 0.8);
save('fall', mix([tom(150, 0.7, 0.06)], [low(make(0.2, (t) => noise() * env(t, 0.004, 0.05)), 900), 0, 0.8]), 0.35);
save('claim', space(mix(...['G4', 'B4', 'D5', 'G5'].map((n, i) => [harp(hz(n), 0.8, 1.8), i * 0.09]), [horn(hz('G4'), 0.5), 0.27, 0.13], [horn(hz('D5'), 0.7), 0.27, 0.1]), { wet: 0.3, tail: 1.2 }), 0.6);
save('learned', space(mix(...['E5', 'G5', 'B5', 'D6', 'G6'].map((n, i) => [kalimba(hz(n), 0.8), i * 0.075])), { wet: 0.4, tail: 1.6 }), 0.5);
save('welcome', space(mix([marimba(hz('G4'), 0.9)], [marimba(hz('B4'), 0.9), 0.1], [marimba(hz('D5'), 1), 0.2]), { wet: 0.2, tail: 0.6 }), 0.45);
save('ebb', space(mix([wave(4.2, 1.1, 1700)], [bell(130.8, 4, 0.6), 0], [tom(55, 0.8, 0.5), 0]), { wet: 0.25, tail: 1.6 }), 0.7);
save('flood', space(mix([wave(3.6, 1.3, 1300)], ...['G3', 'D4', 'G4', 'B4', 'D5'].map((n, i) => [harp(hz(n), 0.45, 3), 0.9 + i * 0.12])), { wet: 0.35, tail: 1.8 }), 0.6);
save('turn', space(mix([bell(98, 4.4, 1)], ...Array.from({ length: 14 }, (_, k) => [tom(70, 0.15 + k * 0.045, 0.13), 0.25 + k * 0.085]), [tom(58, 1.1, 0.4), 1.5]), { wet: 0.3, tail: 1.6 }), 0.75);
save('shine', space(mix(...['D4', 'A4', 'D5', 'F#5', 'A5', 'D6'].map((n, i) => [pad(hz(n), 2.2, 0.5), i * 0.12]), ...['D5', 'F#5', 'A5', 'D6'].map((n, i) => [kalimba(hz(n), 0.6), 0.3 + i * 0.12])), { wet: 0.4, tail: 2 }), 0.65);
save('won', space(mix(...[['G4', 0, 0.35], ['G4', 0.36, 0.17], ['A4', 0.54, 0.17], ['B4', 0.72, 0.5], ['D5', 1.26, 0.5], ['G5', 1.8, 1.7]].flatMap(([n, t, l]) => [[horn(hz(n), l), t, 0.3], [horn(hz(n) / 2, l), t, 0.26], [harp(hz(n), 0.8), t]]), ...['G3', 'D4', 'B4', 'D5'].map((n) => [horn(hz(n), 1.7), 1.8, 0.16]), ...[0, 0.36, 0.72, 1.26, 1.8].map((t) => [tom(82, 0.7, 0.2), t]), ...['B5', 'D6', 'G6'].map((n, i) => [kalimba(hz(n), 0.6), 2 + i * 0.1])), { wet: 0.35, tail: 2 }), 0.75);
save('lost', space(mix(...[['E4', 0, 0.7], ['D4', 0.75, 0.7], ['B3', 1.5, 0.7], ['E3', 2.25, 1.9]].flatMap(([n, t, l]) => [[flute(hz(n) * 2, l, 0.5), t], [harp(hz(n), 0.8), t], [pad(hz(n) / 2, l, 0.4), t]]), [wave(3, 1.2, 700), 1.8, 0.35]), { wet: 0.4, tail: 2 }), 0.6);
// Gulls: a cry that jumps up and slides down, three times, from far away
const cry = (f, l) => { let p = 0; return make(l, (t) => { const k = t / l; p += TAU * f * (0.72 + 0.5 * Math.sin(Math.min(1, k * 2.6) * Math.PI * 0.5) - 0.42 * k) / RATE; return (Math.sin(p) + 0.55 * Math.sin(2 * p) + 0.35 * Math.sin(3 * p)) * Math.min(1, k * 9, (1 - k) * 3); }); };
save('gull', space(mix([cry(1150, 0.42)], [cry(1220, 0.34), 0.55, 0.9], [cry(1180, 0.3), 0.98, 0.8], [cry(1120, 0.28), 1.36, 0.55]), { wet: 0.6, tail: 1.7, dull: 1800 }), 0.3);
// The sea, round and round
{ const n = Math.round(16 * RATE), long = make(18, noise), deep = low(low(long, 420), 420), fizz = band(long, 1800, 6500), o = new Float32Array(n), swell = (t) => 0.42 + 0.3 * Math.sin(TAU * t / 8 - 1) + 0.2 * Math.sin(TAU * t / 5.333 + 2) + 0.12 * Math.sin(TAU * t / 3.2);
  for (let i = 0; i < n; i++) { const t = i / RATE, s = Math.max(0.08, swell(t)), v = (k) => deep[k] * 5 * (0.35 + s) + fizz[k] * 0.5 * s ** 2.2, m = i < RATE * 2 ? i / RATE / 2 : 1; o[i] = m < 1 ? v(i) * Math.sqrt(m) + v(i + n) * Math.sqrt(1 - m) * 1 : v(i); }
  save('sea', o, 0.6, { loop: true }); }

// ---- high tide: a slow piece for harp, flute and kalimba. 16 bars in G, 66 beats a minute
save('calm', space(piece(64, 66, (put, beat) => {
  const bars = ['G2 D3 A3 B3 D4', 'F#2 D3 A3 D4 F#4', 'E2 B2 G3 D4 E4', 'C3 G3 B3 E4 G4', 'G2 D3 B3 D4 G4', 'B2 F#3 A3 D4 F#4', 'C3 G3 D4 E4 G4', 'D3 A3 D4 G4 A4', 'E2 B2 G3 D4 G4', 'C3 G3 C4 E4 G4', 'B2 G3 B3 D4 G4', 'D3 A3 D4 F#4 A4', 'E2 B2 G3 B3 E4', 'C3 G3 B3 E4 G4', 'A2 E3 G3 C4 E4', 'D3 A3 C4 D4 F#4'].map((b) => b.split(' '));
  bars.forEach((c, b) => {
    put(sine(hz(c[0]), 2.6, 0.03, 0.9), b * 4, 0.34);
    c.slice(1, 4).forEach((n) => put(pad(hz(n), 4 * beat, 0.09), b * 4));
    const order = b < 4 ? [0, 1, 2, 3, null, 4, null, 2] : [0, 1, 2, 3, 4, 3, 2, 1];
    order.forEach((k, i) => { if (k !== null) put(harp(hz(c[k]), 0.34 + (i === 0 ? 0.16 : 0) + rnd() * 0.1), b * 4 + i / 2 + (rnd() - 0.5) * 0.02, 0.62); });
  });
  const song = { 5: 'B4 1.5 D5 .5 E5 1 D5 1', 6: 'A4 3', 7: 'G4 1 A4 1 B4 1 D5 1', 8: 'A4 3.4', 9: 'G5 1.5 F#5 .5 E5 1 D5 1', 10: 'E5 3', 11: 'D5 1.5 B4 .5 A4 1 G4 1', 12: 'A4 3.4', 13: 'B4 1 D5 1 E5 1 G5 1', 14: 'E5 2.5 D5 .5 B4 1', 15: 'C5 1.5 B4 .5 A4 1 G4 1', 16: 'A4 2.6' };
  for (const [bar, line] of Object.entries(song)) { const w = line.split(' '); let at = (bar - 1) * 4; for (let i = 0; i < w.length; i += 2) { put(flute(hz(w[i]), w[i + 1] * beat * 0.94, 0.17), at + 0.02); at += Number(w[i + 1]); } }
  for (const [at, n] of [[2.5, 'D6'], [3, 'B5'], [6.5, 'A5'], [10, 'G5'], [10.5, 'B5'], [14, 'E6'], [14.5, 'D6'], [23, 'A5'], [31, 'D6'], [31.5, 'A5'], [47, 'F#5'], [47.5, 'A5'], [62, 'D6'], [62.5, 'C6'], [63, 'A5']]) put(kalimba(hz(n), 0.17), at);
}), { wet: 0.42, tail: 2.2, dull: 2400, loop: true }), 0.62, { loop: true });

// ---- low tide: three loops of the same length that fit on top of each other. 8 bars in E minor, 112 beats a minute
const roots = ['E2', 'E2', 'G2', 'A2', 'E2', 'E2', 'C3', 'D3'], riff = [['E4', 'G4', 'B4'], ['E4', 'A4', 'B4'], ['D4', 'G4', 'B4'], ['E4', 'A4', 'C5'], ['E4', 'G4', 'B4'], ['E4', 'G4', 'D5'], ['E4', 'G4', 'C5'], ['F#4', 'A4', 'D5']];
save('low1', space(piece(32, 112, (put) => { for (let b = 0; b < 8; b++) {
  for (const [at, f, v] of [[0, 78, 1], [1.5, 104, 0.6], [2, 78, 0.85], [3, 104, 0.55], [3.5, 128, 0.5]]) put(tom(f, v, 0.17), b * 4 + at, 0.62);
  for (let i = 0; i < 8; i++) put(shaker(i % 2 ? 1 : 0.5), b * 4 + i / 2, 0.34);
  for (const [at, v] of [[0, 1], [1.5, 0.7], [2.5, 0.8]]) put(harp(hz(roots[b]), 0.7 * v, 0.9), b * 4 + at, 0.6);
  for (const [at, k, v] of [[0.5, 0, 0.5], [1, 1, 0.6], [2, 2, 0.7], [2.5, 1, 0.45], [3.5, 0, 0.45]]) put(marimba(hz(riff[b][k]), v), b * 4 + at, 0.34);
} }), { wet: 0.16, tail: 0.7, loop: true }), 0.6, { loop: true });
save('low2', space(piece(32, 112, (put) => { for (let b = 0; b < 8; b++) {
  for (const at of [1, 3]) put(slap(1), b * 4 + at, 0.62);
  for (const [at, f] of [[0.75, 150], [1.75, 150], [2.75, 175], [3.25, 150], [3.75, 200]]) put(tom(f, 0.6, 0.08), b * 4 + at, 0.5);
  for (const [at, k] of [[0, 2], [0.75, 1], [1.5, 2], [2.25, 0], [3, 1], [3.5, 2]]) put(marimba(hz(riff[b][k]) * 2, 0.55), b * 4 + at, 0.34);
  put(horn(hz(roots[b]) * 2, 1.5), b * 4, 0.055);
} }), { wet: 0.18, tail: 0.7, loop: true }), 0.55, { loop: true });
save('low3', space(piece(32, 112, (put) => { for (let b = 0; b < 8; b++) {
  for (let i = 0; i < 16; i++) put(tom(i % 4 ? 92 : 70, 0.4 + (i % 4 ? 0 : 0.4) + (b % 2) * i * 0.02, 0.08), b * 4 + i / 4, 0.5);
  for (let i = 0; i < 8; i++) put(block(i % 2 ? 1050 : 1400, 0.6), b * 4 + i / 2, 0.2);
  for (let i = 0; i < 16; i++) put(marimba(hz(['E5', 'B4', 'E5', b === 7 ? 'F#5' : 'F5'][i % 4]), 0.4 + (b % 2) * 0.12), b * 4 + i / 4, 0.17);
} }), { wet: 0.2, tail: 0.8, loop: true }), 0.55, { loop: true });
const files = fs.readdirSync(out).filter((f) => f.endsWith('.wav')); console.log(`${files.length} sounds, ${(files.reduce((a, f) => a + fs.statSync(path.join(out, f)).size, 0) / 1e6).toFixed(1)} MB`);
