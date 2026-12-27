// Is one character better than the others? node gifts.mjs [matches] [temper] [first seed]
// Every character brings a gift (`knows` in numbers.js). Here three different characters meet in every match, all three played by the same computer player, and everybody meets
// everybody equally often, on every island. If all gifts were worth the same, each would win a third. TRY='{"cay":{"knows":"boots","brings":{"food":10}}}' tries out others.
// The temper is how the computer plays: fierce, fair or gentle. 120 matches take about four minutes on half of the computer's cores.
import os from 'node:os'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Match } from '../../scripts/match.js'; import { Rival } from '../../scripts/rival.js'; import { CHARACTERS, LORE } from '../../scripts/numbers.js';
const DT = 0.1, KEYS = Object.keys(CHARACTERS);
for (const [k, gift] of Object.entries(JSON.parse(process.env.TRY ?? '{}'))) Object.assign(CHARACTERS[k], gift);

/** The three who meet in match number n: all 120 ways to put three of six on three islands, in an order that mixes them well. */
const TRIOS = KEYS.flatMap((a) => KEYS.flatMap((b) => KEYS.filter((c) => a !== b && b !== c && a !== c).map((c) => [a, b, c])));
const trio = (n) => TRIOS[(n * 47) % TRIOS.length];

function play(n, seed, temper) {
  const who = trio(n), m = new Match({ seed, seats: who.map((k) => ({ who: k, mind: '', name: k })) }), minds = who.map((_, i) => new Rival(m, i + 1, temper)), list = [...minds.slice(seed % 3), ...minds.slice(0, seed % 3)];
  while (!m.over && m.tide < 30) { m.fresh(); list.forEach((r) => r.step(DT)); m.step(DT); m.events.length = 0; }
  return { who, won: m.over ? who[m.over.side - 1] : '', side: m.over?.side ?? 0, how: m.over?.how ?? 'none', tide: m.tide };
}

if (!isMainThread) { for (const [n, seed] of workerData.list) parentPort.postMessage(play(n, seed, workerData.temper)); }
else {
  const [many = 120, temper = 'fierce', first = 1] = process.argv.slice(2), t0 = Date.now(), all = [], cores = Math.max(1, Math.min(Number(many), Number(process.env.CORES) || Math.floor(os.cpus().length / 2)));
  const jobs = Array.from({ length: Number(many) }, (_, n) => [n, Number(first) + n]);
  await Promise.all(Array.from({ length: cores }, (_, w) => new Promise((done, fail) => { new Worker(import.meta.filename, { workerData: { list: jobs.filter((_, k) => k % cores === w), temper } }).on('message', (r) => all.push(r)).on('error', fail).on('exit', done); })));
  const how = {}; for (const r of all) how[r.how] = (how[r.how] ?? 0) + 1;
  console.log(`${temper}, ${all.length} matches from seed ${first}: ${KEYS.map((k) => { const there = all.filter((r) => r.who.includes(k)), won = there.filter((r) => r.won === k).length, p = won / there.length; return `${k} (${LORE[CHARACTERS[k].knows]?.name ?? 'no gift'}${Object.entries(CHARACTERS[k].brings ?? {}).map(([g, n]) => `, ${n} ${g}`).join('')}) ${won}/${there.length} = ${(p * 100).toFixed(0)}% ±${(100 * Math.sqrt(p * (1 - p) / there.length)).toFixed(0)}`; }).join(', ')}. Sides ${[1, 2, 3].map((s) => all.filter((r) => r.side === s).length).join(':')}, ${JSON.stringify(how)}, ${(all.reduce((a, r) => a + r.tide, 0) / all.length).toFixed(1)} tides. Took ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
