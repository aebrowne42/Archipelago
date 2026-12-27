// Does a squad ever stand still although its way is dry? node stuck.mjs [matches] [first seed]
import { Match } from '../../scripts/match.js'; import { Rival } from '../../scripts/rival.js'; import { TROOPS } from '../../scripts/numbers.js';
const many = Number(process.argv[2] ?? 12), first = Number(process.argv[3] ?? 1);
let stuck = 0, marches = 0, seconds = 0, longest = 0, lone = 0; const places = [];
for (let seed = first; seed < first + many; seed++) {
  const m = new Match({ seed, rivals: ['fierce', 'fair'], you: 0 }), minds = ['fair', 'fierce', 'fair'].map((n, i) => new Rival(m, i + 1, n)), still = new Map();
  while (!m.over && m.tide < 10) {
    minds.forEach((r) => r.step(0.1)); m.step(0.1); if (m.events.some((e) => e.type === 'low' || e.type === 'high')) still.clear(); m.events.length = 0;
    for (const s of m.in) for (const q of m.sides[s].squads) {
      const k = still.get(q.id) ?? { x: q.x, z: q.z, t: 0 }, moved = Math.hypot(q.x - k.x, q.z - k.z) > 0.05, siege = q.goal?.house !== undefined && Math.hypot(m.grid.x[q.goal.house] - q.x, m.grid.z[q.goal.house] - q.z) < Math.max(3.1, TROOPS[q.kind].reach + 0.3), ready = q.way.length && !q.busy && !siege && !(q.held > 0) && m.dry(q.way[0].into, q.goal?.pace?.wade ?? TROOPS[q.kind].wade);
      if (moved || !ready) { if (k.t > 3) { stuck++; seconds += k.t; longest = Math.max(longest, k.t); places.push(`${seed}/${m.tide} ${q.kind} of ${s} at ${m.phase} ${m.clock.toFixed(0)} s for ${k.t.toFixed(0)} s, goal ${JSON.stringify(q.goal)?.slice(0, 60)}, way ${q.way.length}${q.flee ? ', flees' : ''}, waited ${(q.waited ?? 0).toFixed(1)}`); } still.set(q.id, { x: q.x, z: q.z, t: 0 }); if (moved) marches += 0.1; } else { k.t += 0.1; still.set(q.id, k); }
      if (m.phase === 'low' && q.men.some((a) => Math.hypot(a.x - q.x, a.z - q.z) > 4) && !q.busy) lone += 0.1;
    }
  }
}
console.log(`${many} matches: ${stuck} times a squad stood still for more than 3 s on a dry way (longest ${longest.toFixed(0)} s, together ${seconds.toFixed(0)} s, while they marched for ${marches.toFixed(0)} s). A soldier was far from his banner for ${lone.toFixed(0)} s`); if (places.length) console.log('map/tide: ' + places.slice(0, 14).join('\n          '));
