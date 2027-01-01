// Squads that guard a little island: node guard.mjs [maps]. Two questions, and every line runs in its own worker:
// 1. Somebody comes over the sea floor. How does it end, with and without fortifying? Nobody who is fortified may be lured away, and one squad of bows should need nearly a whole tide.
// 2. Does the sea take soldiers who stand on an island when it comes back? That has to be 0, also when three squads share it. SCRIPTS=folder tries another copy of the rules.
import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
if (isMainThread) {
  const maps = Number(process.argv[2] ?? 36), jobs = [...[['spears', 'bows', 1], ['spears', 'bows', 2], ['spears', 'bows', 3], ['spears', 'spears', 1], ['spears', 'stilts', 1], ['bows', 'bows', 1], ['bows', 'spears', 1], ['stilts', 'bows', 1]].flatMap(([mine, theirs, many]) => [false, true].map((hold) => ({ mine, theirs, many, hold, maps }))), ...[1, 3].flatMap((own) => [false, true].map((hold) => ({ own, hold, maps })))];
  const queue = [...jobs.entries()], out = [], go = () => new Promise((ok, no) => { const [n, job] = queue.shift() ?? []; if (!job) return ok(); new Worker(import.meta.filename, { workerData: job }).on('message', (r) => { out[n] = r; }).on('error', no).on('exit', () => go().then(ok, no)); });
  await Promise.all(Array.from({ length: 8 }, go));
  for (const r of out) { console.log(r.text); if (r.bad) process.exitCode = 1; }
} else {
  const from = process.env.SCRIPTS ? pathToFileURL(path.resolve(process.env.SCRIPTS)).href + '/' : new URL('../../scripts/', import.meta.url).href;
  const { Match } = await import(from + 'match.js'), { newSquad, placeFor } = await import(from + 'fight.js'), { ORDERS } = await import(from + 'orders.js'), { mine, theirs, many, own = 1, hold, maps } = workerData;
  let n = 0, kept = 0, beat = 0, foes = 0, seconds = 0, swept = 0, men = 0, far = 0;
  for (let seed = 1; seed <= maps; seed++) for (const kind of theirs ? [theirs] : ['spears', 'stilts', 'bows']) {
    const m = new Match({ seed, waits: true }), { grid } = m; m.tide = 3; m.forget(); m.begin(); m.crabs = []; for (const s of m.in) { m.sides[s].squads = []; m.sides[s].people = []; }
    while (m.clock < m.sea.seconds * 0.22) m.step(0.1);
    const isle = m.isles[3 + (seed % 9)], to = isle.middle, squads = m.sides[1].squads, land = isle.tiles.filter((i) => m.kind[i] !== 'rock'), ways = grid.x.map((_, i) => i).filter((i) => grid.steps(i, to) === 6 && m.height[i] < 0 && m.dry(i, 0) && m.spread(2, i, { speed: 1.6, wade: 0.08, people: false }).at[to] < Infinity);
    isle.owner = 1; for (const t of isle.tiles) m.owner[t] = 1;
    for (let k = 0; k < own; k++) squads.push(newSquad(m, 1, mine ?? (k % 2 ? 'bows' : 'spears'), placeFor(m, 1, to)));
    const guards = [...squads]; if (hold) ORDERS.hold(m, 1, guards.map((q) => q.id), true);
    for (let t = 0; t < 4; t += 0.1) m.step(0.1);
    if (!ways.length) continue;
    const list = Array.from({ length: many ?? 1 }, () => newSquad(m, 2, kind, ways[seed % ways.length])); m.sides[2].squads.push(...list); n++; men += own * 5;
    for (let t = 0; m.phase === 'low' && (!theirs || (t < 90 && guards[0].men.length && list.some((e) => e.men.length))); t += 0.1) {
      for (const e of list) if (e.men.length && !e.way.length && !e.busy && !e.goal && !m.rising) m.order(2, e.id, { tile: to });
      m.step(0.1); seconds += 0.1; for (const e of m.events.splice(0)) if (e.type === 'swept' && e.side === 1) swept++;
      for (const q of guards) for (const k of q.men) far = Math.max(far, Math.min(...land.map((i) => Math.hypot(grid.x[i] - k.x, grid.z[i] - k.z))));
    }
    if (guards[0].men.length) kept++; if (!list.some((e) => e.men.length)) beat++; foes += list.reduce((a, e) => a + e.men.length, 0);
  }
  const how = hold ? 'FORTIFIED' : 'free     ', lured = hold && far > 2.3;
  parentPort.postMessage(theirs ? { bad: lured, text: `${mine.padEnd(6)} ${how} against ${many} ${theirs.padEnd(6)}: ${String(kept).padStart(2)} of ${n} hold, ${String(beat).padStart(2)} beat them, ${(seconds / n).toFixed(0).padStart(2)} s, ${far.toFixed(1)} m out at most${lured ? '   WRONG: lured away' : ''}` }
    : { bad: swept > 0, text: `${own} squad${own > 1 ? 's' : ' '} ${how} on one island for a whole tide: the sea took ${swept} of ${men} soldiers${swept ? '   WRONG' : ''}` });
}
