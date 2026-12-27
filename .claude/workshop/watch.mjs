// The computer plays all three sides and we watch: node watch.mjs [moment] [moment] ...
// A moment: tide:when:far:x:z. When: 0 to 1 is the part of the low tide that is over, -5 is five seconds after that high tide began. x and z can be left out: 76:0:6.4 shows everything.
// SEED=3 another map, WHO=gentle,fair,fierce who plays the three sides, SCREEN=1 with everything on the screen, as if you were playing.
import { game } from './play.mjs';
const moments = process.argv.slice(2).length ? process.argv.slice(2) : ['2:0.4:76', '3:0.5:76', '4:-5:76', '6:0.5:76'], seed = Number(process.env.SEED ?? 2), who = (process.env.WHO ?? 'fair,fair,fair').split(','), g = await game();
await g.run(async ([seed, who, screen]) => {
  const { world } = await import('/scripts/world.js'), { Match } = await import('/scripts/match.js'), G = world.game;
  window.__world = world;
  if (screen) { const { Rival } = await import('/scripts/rival.js'); world.hud.options.hints = false; G.begin(who.slice(1), seed); G.minds.push(new Rival(G.match, 1, who[0])); }
  else { G.play(new Match({ seed, rivals: who.slice(1), you: 0 }), who); for (const e of document.querySelectorAll('.screen-page')) e.style.display = 'none'; }
}, [seed, who, !!process.env.SCREEN]);
for (const text of moments) {
  const [tide, when, far = 76, x = 0, z = 6.4] = text.split(':').map(Number), there = `(m) => m.over || m.tide > ${tide} || m.tide === ${tide} && ${when < 0 ? `(m.phase === 'low' || m.calm - m.rest >= ${-when} - early)` : `m.phase === 'low' && m.clock >= m.sea.seconds * ${when} - early`}`;
  // Quickly to a little before the moment, without drawing. The last seconds are played for real
  await g.run(([code, far, x, z]) => { const { game: G, camera, hud } = __world, m = G.match, there = new Function('early', `return ${code}`)(9); camera.look(x, z, far, true); let n = 0; while (!there(m) && n++ < 60000) G.update(0.05); for (const v of ['crowd', 'puffs']) { __world[v].clear?.(); __world[v].show?.(m); } hud.pings = []; }, [there, far, x, z]);
  for (let i = 0; i < 20 && !(await g.run((code) => new Function('early', `return ${code}`)(0)(__world.match), there)); i++) await g.step(20, 1000 / 30);
  await g.step(20);
  console.log(text, await g.run(() => { const m = __world.match; return `tide ${m.tide} ${m.phase} ${m.clock.toFixed(0)} s (${m.sea.kind}), people ${m.in.map((s) => m.sides[s].people.length).join('/')}, squads ${m.in.map((s) => m.sides[s].squads.length).join('/')}, finds ${m.finds.length}, over ${JSON.stringify(m.over)}`; }));
  await g.shot(`watch ${seed} ${text.replaceAll(':', ' ')}`);
}
if (await g.close()) process.exitCode = 1;
