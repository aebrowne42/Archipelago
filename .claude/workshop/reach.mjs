// Can the little islands be reached? How long does it take, at every size of tide: node reach.mjs [maps]
import { Match } from '../../scripts/match.js'; import { TROOPS, CLAIM } from '../../scripts/numbers.js';
const many = Number(process.argv[2] ?? 150), rows = {}, bad = [];
for (let seed = 1; seed <= many; seed++) {
  const m = new Match({ seed });
  for (const size of ['small', 'middle', 'great']) {
    m.moons[1] = size; m.forget();
    const from = [1, 2, 3].map((s) => m.spread(s, m.halls[s], { speed: TROOPS.spears.speed, wade: TROOPS.spears.wade, people: false }));
    const row = rows[size] ??= { none: 0, near: [], fair: [], halls: 0, all: 0 };
    m.isles.forEach((isle) => { if (isle.home) return; const [a, , b] = from.map((f) => f.at[isle.middle]).sort((x, y) => x - y); row.all++; if (a === Infinity) { row.none++; if (size === 'middle') bad.push(`${seed}:${isle.name}`); } else row.near.push(a); if (isle.name === 'stones') row.fair.push(Math.abs(a - b)); });
    if (from[0].at[m.halls[2]] < Infinity && from[0].at[m.halls[3]] < Infinity) row.halls++;
  }
}
const mid = (l) => { l = l.filter(isFinite).sort((a, b) => a - b); return l.length ? `${Math.round(l[0])} / ${Math.round(l[l.length >> 1])} / ${Math.round(l.at(-1))} s` : '-'; };
for (const [k, r] of Object.entries(rows)) console.log(`${k.padEnd(7)} ${r.none} of ${r.all} little islands out of reach; the others after (fastest / middle / slowest) ${mid(r.near)}; between the first and the last at the stones ${mid(r.fair)}; both other Halls can be reached on ${r.halls} of ${many} maps`);
console.log('out of reach at a middle tide:', bad.slice(0, 24).join(' '));
