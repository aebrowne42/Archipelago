// How do different players do against two rivals? node beginner.mjs [rival] [rival] [matches] [first seed]     without names: all three pairs
// player: knows the game, does one thing every 2.5 seconds. slow: one thing every 7 seconds. peaceful: never attacks, builds the lighthouse. sleepy: one thing every 14 seconds, few squads.
// raider: like player, but with a large army that goes to war early and often. TRY='{"fair":{"think":4}}' tries out other numbers for the rivals, WHO=player,peaceful asks only for those. It uses half of the computer's cores.
import os from 'node:os'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Match } from '../../scripts/match.js'; import { Rival } from '../../scripts/rival.js'; import { RIVALS } from '../../scripts/numbers.js';
const base = { ...RIVALS.fair, harvest: 1, spares: false, helps: false, seconds: 1, envy: 0.6, greed: 0.6 }, WHO = {
  player: { ...base, think: 2.5, hands: 2, care: 10, war: 1.4, squads: 0.8, dreams: 7 },
  slow: { ...base, think: 7, hands: 2, care: 14, war: 1.8, squads: 0.6, dreams: 8 },
  peaceful: { ...base, think: 5, hands: 2, care: 14, war: 99, squads: 0.6, dreams: 7, envy: 0, greed: 0 },
  raider: { ...base, think: 2.5, hands: 2, care: 8, war: 1.05, squads: 1.8, dreams: 14, envy: 0.8, greed: 1.4 },
  sleepy: { ...base, think: 14, hands: 2, care: 20, war: 2.5, squads: 0.4, dreams: 9, envy: 0, greed: 0 },
};
const names = process.argv.slice(2).filter((a) => RIVALS[a]), [many = '12', first = '1'] = process.argv.slice(2).filter((a) => !RIVALS[a]), pairs = names.length === 2 ? [names] : [['gentle', 'fair'], ['gentle', 'fierce'], ['fair', 'fierce']];
for (const [k, more] of Object.entries(JSON.parse(process.env.TRY ?? '{}'))) Object.assign(RIVALS[k], more);
Object.assign(RIVALS, WHO);
const asked = (process.env.WHO?.split(',') ?? Object.keys(WHO));

if (!isMainThread) for (const [pair, who, seed] of workerData) {
  const rivals = seed % 2 ? pair : [...pair].reverse(), m = new Match({ seed, rivals }), minds = [new Rival(m, 2, rivals[0]), new Rival(m, 3, rivals[1]), new Rival(m, 1, who)]; let seconds = 0, wars = 0, lights = 0; const tore = [];
  while (!m.over && m.tide < 25) {
    minds.forEach((k) => k.step(0.1)); m.step(0.1); seconds += 0.1;
    for (const e of m.events.splice(0)) { if (e.type === 'fallen') tore.push(e); if (e.type === 'march' && e.against === 1 && !e.light) wars++; if (e.type === 'dimmed' && e.side === 1) lights++; }
  }
  const by = m.over?.side ?? 0;
  parentPort.postMessage({ pair: pair.join(' + '), who, seed, won: by === 1, by: by > 1 ? rivals[by - 2] : by ? 'you' : 'nobody', how: m.over?.how ?? 'no end', tides: m.tide, minutes: seconds / 60, wars, lights, tore: tore.filter((e) => e.by === 1).length });
} else {
  const t0 = Date.now(), jobs = pairs.flatMap((pair) => asked.flatMap((who) => Array.from({ length: Number(many) }, (_, k) => [pair, who, Number(first) + k]))), cores = Math.min(jobs.length, Number(process.env.CORES) || Math.max(1, Math.floor(os.cpus().length / 2))), all = [];
  await Promise.all(Array.from({ length: cores }, (_, w) => new Promise((done, fail) => new Worker(import.meta.filename, { argv: process.argv.slice(2), workerData: jobs.filter((_, k) => k % cores === w) }).on('message', (r) => all.push(r)).on('error', fail).on('exit', done))));
  for (const pair of pairs.map((p) => p.join(' + '))) for (const who of asked) {
    const mine = all.filter((r) => r.pair === pair && r.who === who), won = mine.filter((r) => r.won), lost = mine.filter((r) => !r.won), mid = (k) => mine.map((r) => r[k]).sort((a, b) => a - b)[mine.length >> 1], count = (l, f) => Object.entries(l.reduce((s, r) => ({ ...s, [f(r)]: (s[f(r)] ?? 0) + 1 }), {})).map(([k, n]) => `${n} ${k}`).join(', ') || '-';
    console.log(`${pair.padEnd(15)} ${who.padEnd(8)}: won ${String(won.length).padStart(2)} of ${mine.length} (${count(won, (r) => r.how)}), lost (${count(lost, (r) => `${r.by} ${r.how}`)}), ${mid('tides')} tides, ${mid('minutes').toFixed(0)} min, raided ${(mine.reduce((a, r) => a + r.wars, 0) / mine.length).toFixed(1)} times, own light put out ${(mine.reduce((a, r) => a + r.lights, 0) / mine.length).toFixed(1)} times, tore down ${mine.reduce((a, r) => a + r.tore, 0)} Halls`);
  }
  console.log(`took ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
