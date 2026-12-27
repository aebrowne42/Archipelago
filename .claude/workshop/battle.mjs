// The computer plays all three sides, without pictures: node battle.mjs [matches] [side 1] [side 2] [side 3] [first seed]   for example: node battle.mjs 40 fair gentle fierce
// Shows who wins, how long it takes, and who marches against whom. Good for finding out what a changed number really does.
// LONG=1 shows every tide, QUIET=1 only the sum. TRY='{"fair":{"think":4}}' tries out other numbers. It uses half of the computer's cores.
import os from 'node:os'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Match } from '../../scripts/match.js'; import { Rival } from '../../scripts/rival.js'; import { RIVALS } from '../../scripts/numbers.js';
const DT = 0.1, ALL = [1, 2, 3];
for (const [k, more] of Object.entries(JSON.parse(process.env.TRY ?? '{}'))) RIVALS[k] = { ...RIVALS[k] ?? RIVALS.fair, ...more };

function play(seed, names, long) {
  const m = new Match({ seed, rivals: names.slice(1), you: 0 }), minds = names.map((n, i) => new Rival(m, i + 1, n)), log = {}, lines = [], list = [...minds.slice(seed % 3), ...minds.slice(0, seed % 3)];     // they take turns with who looks at the map first
  let seconds = 0, low = 0, row = [], kind = ''; const wars = [0, 0, 0, 0].map(() => [0, 0, 0, 0]), at = [0, 0, 0, 0], falls = [], both = new Set();
  const state = () => ALL.map((s) => { const x = m.sides[s]; return x.out ? 'gone' : `${x.people.length}p ${x.squads.length}s ${m.ready(s).length - 1}h ${m.isles.filter((k) => k.owner === s).length - 1}i ${Object.values(x.stock).join('/')} ${x.lore.length}L${m.houses(s, 'light')[0]?.stage ?? 0}`; });
  while (!m.over && m.tide < 30) {
    list.forEach((r) => r.step(DT)); m.step(DT); seconds += DT; if (m.phase === 'low') low += DT;
    for (const s of ALL) { const w = m.sides[s].mind.war; if (w !== at[s]) { at[s] = w; if (w) wars[s][w]++; } }
    for (const s of ALL) if (ALL.filter((k) => at[k] === s).length > 1) both.add(`${m.tide} ${s}`);
    for (const e of m.events.splice(0)) {
      const k = e.type === 'swept' && e.person ? 'sweptPeople' : e.type; (log[k] ??= [0, 0, 0, 0])[e.side ?? 0]++;
      if (e.type === 'fallen') falls.push([e.side, e.by, m.tide]);
      if (long && e.type === 'low') { row = state(); kind = m.sea.kind; }
      if (long && (e.type === 'high' || e.type === 'over')) lines.push(`  ${String(m.over ? m.tide : m.tide - 1).padStart(2)} ${kind.padEnd(6)} ${String(Math.round(seconds)).padStart(4)} s | ${row.map((r) => r.padEnd(40)).join(' | ')}`);
    }
  }
  const n = (k) => log[k]?.slice(1).join('/') ?? '0/0/0';
  return { seed, side: m.over?.side ?? 0, how: m.over?.how ?? 'none', tides: m.tide, minutes: seconds / 60, low: low / 60, lines, wars, falls, both: [...both].map((b) => Number(b.split(' ')[1])), slowest: 0,
    line: `seed ${String(seed).padStart(3)}: side ${m.over?.side ?? '-'} by ${(m.over?.how ?? 'nobody').padEnd(9)} in tide ${String(m.tide).padStart(2)}, ${(seconds / 60).toFixed(0).padStart(2)} min. drowned people ${n('sweptPeople')} soldiers ${n('swept')}, slain people ${n('slain')} soldiers ${n('fell')}, ruined ${n('ruined')}, claimed ${n('claimed')}${falls.map(([s, by, t]) => `, ${s} fell to ${by} in tide ${t}`).join('')}` };
}

if (!isMainThread) { for (const seed of workerData.seeds) parentPort.postMessage(play(seed, workerData.names, workerData.long)); }
else {
  const [many = 20, one = 'fair', two = 'fair', three = 'fair', first = 1] = process.argv.slice(2), names = [one, two, three], long = !!process.env.LONG, t0 = Date.now(), all = [], cores = Math.max(1, Math.min(Number(many), Number(process.env.CORES) || Math.floor(os.cpus().length / 2)));
  await Promise.all(Array.from({ length: cores }, (_, w) => new Promise((done, fail) => {
    const seeds = Array.from({ length: Number(many) }, (_, k) => Number(first) + k).filter((_, k) => k % cores === w);
    new Worker(import.meta.filename, { workerData: { seeds, names, long } }).on('message', (r) => all.push(r)).on('error', fail).on('exit', done);
  })));
  all.sort((a, b) => a.seed - b.seed);
  if (!process.env.QUIET) for (const r of all) { if (long) console.log(r.lines.join('\n')); console.log(r.line); }
  const mid = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)], wins = (s) => all.filter((r) => r.side === s).length, tides = all.map((r) => r.tides), how = {}, sum = (f) => all.reduce((a, r) => a + f(r), 0);
  for (const r of all) how[r.how] = (how[r.how] ?? 0) + 1;
  console.log(`${names.join(', ')}: ${ALL.map(wins).join(' : ')} (${wins(0)} without an end), ${JSON.stringify(how)}, middle ${mid(tides)} tides (${Math.min(...tides)} to ${Math.max(...tides)}), ${mid(all.map((r) => r.minutes)).toFixed(0)} minutes (${mid(all.map((r) => r.low)).toFixed(0)} of them low tide). Took ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log(`  wars in each match: ${ALL.flatMap((a) => ALL.filter((b) => b !== a).map((b) => `${a}>${b} ${(sum((r) => r.wars[a][b]) / all.length).toFixed(1)}`)).join('  ')}; two against one: ${ALL.map((s) => (sum((r) => r.both.filter((k) => k === s).length) / all.length).toFixed(1)).join(' / ')} tides; Halls that fell: ${ALL.map((s) => sum((r) => r.falls.filter((f) => f[0] === s).length)).join(' / ')}`);
}
