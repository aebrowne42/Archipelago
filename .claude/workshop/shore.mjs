// Two squads on two islands with water between them that is too deep to wade: does anybody walk into the sea for nothing? node shore.mjs [maps]
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const from = process.env.SCRIPTS ? pathToFileURL(path.resolve(process.env.SCRIPTS)).href + '/' : new URL('../../scripts/', import.meta.url).href;      // SCRIPTS=folder tries another copy of the rules
const { Match } = await import(from + 'match.js'), { newSquad } = await import(from + 'fight.js'), { TROOPS } = await import(from + 'numbers.js');
const maps = Number(process.argv[2] ?? 40);
for (const [mine, theirs] of [['stilts', 'bows'], ['spears', 'bows'], ['stilts', 'spears'], ['bows', 'bows'], ['bows', 'stilts']]) {
  let places = 0, wet = 0, lost = 0, theirLoss = 0, hurt = 0;
  for (let seed = 1; seed <= maps; seed++) {
    const land = new Match({ seed, waits: true }), { grid } = land, shore = grid.x.map((_, i) => i).filter((i) => land.height[i] >= 0 && land.kind[i] !== 'rock');
    // Hexes of two little islands that are 3 hexes of water apart, so close that the squads notice each other, and stilts cannot wade across
    const island = (i) => { const done = new Set([i]), list = [i]; while (list.length) for (const n of grid.near[list.pop()]) if (!done.has(n) && land.dry(n, TROOPS.stilts.wade + 0.1)) { done.add(n); list.push(n); } return done; }, pairs = [];
    for (const a of shore) if (land.isle[a] > 2) { const dry = island(a); for (const b of shore) if (land.isle[b] > 2 && !dry.has(b) && grid.steps(a, b) === 4 && Math.hypot(grid.x[a] - grid.x[b], grid.z[a] - grid.z[b]) < 6.1) pairs.push([a, b]); }
    for (const [a, b] of pairs.slice(0, 2)) {
      const m = new Match({ seed, waits: true }); m.crabs = []; for (const s of m.in) { m.sides[s].squads = []; m.sides[s].people = []; }
      const q = newSquad(m, 1, mine, a), e = newSquad(m, 2, theirs, b); m.sides[1].squads.push(q); m.sides[2].squads.push(e); places++;
      const all = (k) => k.men.reduce((n, x) => n + x.hp, 0), full = all(q);
      for (let t = 0; t < 40; t += 0.1) { m.step(0.1); m.events.length = 0; for (const k of q.men) if (m.height[grid.at(k.x, k.z)] < 0) wet += 0.1; }
      lost += 5 - q.men.length; theirLoss += 5 - e.men.length; hurt += (full - all(q)) / full;
    }
  }
  console.log(`${mine} facing ${theirs}: ${places} places, ${(wet / places / 5).toFixed(1)} of 40 s in the water, ${(lost / places).toFixed(1)} of 5 lost (${Math.round(hurt / places * 100)}% of their health), the others lost ${(theirLoss / places).toFixed(1)}`);
}
