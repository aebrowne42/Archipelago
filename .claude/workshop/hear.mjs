// Looks at the sound files, because nobody here can hear them: length, loudness, where the sound lies, clicks at the ends and in loops. node hear.mjs [folder]
import fs from 'node:fs'; import path from 'node:path';
const dir = process.argv[2] ?? '../../assets/sounds', db = (v) => `${(20 * Math.log10(v || 1e-6)).toFixed(0)} dB`.padStart(7), LOOPS = ['sea', 'calm', 'low1', 'low2', 'low3'];
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.wav'))) {
  const b = fs.readFileSync(path.join(dir, f)), rate = b.readUInt32LE(24), n = (b.length - 44) / 2, x = Float32Array.from({ length: n }, (_, i) => b.readInt16LE(44 + i * 2) / 32768);
  let peak = 0, sum = 0, clipped = 0, loud = 0; for (const v of x) { peak = Math.max(peak, Math.abs(v)); sum += v * v; if (Math.abs(v) > 0.995) clipped++; }
  const win = Math.floor(rate * 0.05); for (let i = 0; i + win < n; i += win) { let s = 0; for (let k = 0; k < win; k++) s += x[i + k] ** 2; loud = Math.max(loud, Math.sqrt(s / win)); }
  // How much of it is deep (below 250 Hz), middle, and bright (above 2500 Hz)?
  const k1 = 1 - Math.exp(-6.283 * 250 / rate), k2 = 1 - Math.exp(-6.283 * 2500 / rate); let a = 0, c = 0, deep = 0, mid = 0, bright = 0; for (const v of x) { a += (v - a) * k1; c += (v - c) * k2; deep += a * a; mid += (c - a) ** 2; bright += (v - c) ** 2; } const all = deep + mid + bright;
  const loop = LOOPS.includes(f.slice(0, -4)); let jump = 0; for (let i = 1; i < n; i++) jump = Math.max(jump, Math.abs(x[i] - x[i - 1]));
  console.log(`${f.padEnd(13)}${(n / rate).toFixed(2).padStart(6)} s  peak ${peak.toFixed(2)}  loudest ${db(loud)}  average ${db(Math.sqrt(sum / n))}  deep/middle/bright ${[deep, mid, bright].map((v) => String(Math.round(v / all * 100)).padStart(3)).join(' ')}  ${loop ? `where the loop closes ${Math.abs(x[0] - x[n - 1]).toFixed(3)} (biggest jump inside ${jump.toFixed(3)})` : `ends ${Math.abs(x[0]).toFixed(3)} ${Math.abs(x[n - 1]).toFixed(3)}`}${clipped ? `  CLIPPED ${clipped}` : ''}${sum === 0 || Number.isNaN(sum) ? '  SILENT' : ''}`);
}
