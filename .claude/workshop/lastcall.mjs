// Is the red sign honest? It turns red as soon as somebody there will not come home without a call. Whoever clicks it in time has to get
// everybody home, and nobody may ever drown without a red sign.
//   node lastcall.mjs                     everything, in parts that run at the same time
//   node lastcall.mjs maps 60 0,6         on 60 maps, somebody clicks 0 or 6 seconds after a sign has turned red (999: never)
//   node lastcall.mjs matches 1 25        whole matches with raids and crabs, seeds 1 to 25, in which nobody ever calls
import { spawn } from 'node:child_process';
import { Match } from '../../scripts/match.js'; import { Rival } from '../../scripts/rival.js'; import { callBy } from '../../scripts/people.js';
const [what, ...rest] = process.argv.slice(2);

if (!what) for (const part of ['maps 40 0', 'maps 40 3', 'maps 40 6', 'maps 40 999', 'matches 1 5', 'matches 6 10', 'matches 11 15', 'matches 16 20', 'matches 21 25', 'matches 26 30']) spawn(process.execPath, [import.meta.filename, ...part.split(' ')], { stdio: 'inherit' });

if (what === 'maps') for (const delay of rest[1].split(',').map(Number)) {
  let sent = 0, drowned = 0, silent = 0, signs = 0, tides = 0, alone = 0; const notice = [];
  for (let seed = 1; seed <= Number(rest[0]); seed++) for (const kind of ['small', 'middle', 'great']) {
    const m = new Match({ seed, rivals: ['fair', 'fair'] }); m.moons[1] = kind; m.finds = []; m.forget(); m.layFinds(true); for (const k of [2, 3]) Object.assign(m.sides[k], { people: [], squads: [] }); tides++;
    if (seed % 3 === 0) { m.sides[1].lore.push('boots'); m.forget(); }
    m.begin(); m.crabs = []; const red = new Map(), dice = m.dice;
    for (let t = 0; m.phase === 'low'; t += 0.1) {
      // Send everybody somewhere, all the time: the far places too
      if (Math.round(t * 10) % 20 === 0) for (const f of [...m.finds].filter((f) => f.seen).sort(() => dice() - 0.5).slice(0, 2)) { f.left = 60; if (!red.has(f.id) && m.clock < m.sea.seconds * 0.7 && !m.send(1, f.id)) sent++; }
      for (const f of [...m.finds]) {
        const until = callBy(m, 1, f);
        if (!until) { red.delete(f.id); continue; }
        if (!red.has(f.id)) { red.set(f.id, m.clock); signs++; notice.push(until - m.clock); }
        if (m.clock - red.get(f.id) >= delay) m.callBack(1, f.id);
      }
      const before = new Map(m.sides[1].people.map((p) => [p.id, { ...p }]));
      m.step(0.1); m.crabs = []; for (const e of m.events.splice(0)) if (e.type === 'swept' && e.person && e.side === 1) { drowned++; if (!before.get(e.person).until) silent++; if (before.get(e.person).self) alone++; }
    }
  }
  notice.sort((a, b) => a - b);
  console.log(`${delay > 99 ? 'never clicked       ' : `clicked after ${String(delay).padStart(4)} s`}: ${drowned} of ${sent} drowned (${(drowned / tides).toFixed(2)} each tide), ${silent} without a red sign, ${alone} who had gone by themselves; ${(signs / tides).toFixed(2)} red signs each tide, time to react ${notice[0]?.toFixed(1)} s at least, ${notice[notice.length >> 1]?.toFixed(1)} s in the middle`);
}

if (what === 'matches') {
  let drowned = 0, silent = 0, tides = 0, alone = 0;
  for (let seed = Number(rest[0]); seed <= Number(rest[1]); seed++) {
    const m = new Match({ seed, rivals: ['fair', 'fierce'] }), minds = [new Rival(m, 1, 'fair'), new Rival(m, 2, 'fair'), new Rival(m, 3, 'fierce')], gather = minds[0].gather.bind(minds[0]);
    // The computer sends the people of side 1 out, but does not see who is busy, and so it calls nobody home. Most of them go by themselves (`self`), and those must always come home
    minds[0].gather = function () { const all = this.me.people; this.me.people = all.filter((p) => p.state !== 'go' && p.state !== 'work'); gather(); this.me.people = all; };
    while (!m.over && !m.sides[1].out && m.tide < 11) {
      const n = m.tide; minds.forEach((r) => r.step(0.1));
      const people = new Map(m.sides[1].people.map((p) => [p.id, p])); m.step(0.1); if (m.tide > n) tides++;
      for (const p of m.sides[1].people) if (p.until) p.warned = m.tide;
      for (const e of m.events.splice(0)) if (e.type === 'swept' && e.person && e.side === 1) { drowned++; const p = people.get(e.person); if (p.self) alone++; if (!p.until && p.warned !== m.tide) { silent++; console.log(`  seed ${seed}, tide ${m.tide}, second ${m.clock.toFixed(1)}: somebody drowned without a red sign`); } }
    }
  }
  console.log(`${tides} tides of real matches: ${drowned} drowned, ${silent} without a red sign, ${alone} who had gone by themselves`);
}
