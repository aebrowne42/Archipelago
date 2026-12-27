// Lets the game run at its real speed and reports every gap between two frames that is too long: node smooth.mjs [tide] [seconds] [width] [height]
process.env.PLAIN = '1';   // my shader check would make the game wait for the graphics card
const { game, wait } = await import('./play.mjs'); import { hands } from './hands.mjs';
const [tide = 5, seconds = 30, width = 1920, height = 1080] = process.argv.slice(2).map(Number), g = await game({ width, height, steps: false, before: `{ const P = WebGL2RenderingContext.prototype, source = P.shaderSource, link = P.linkProgram; const names = new WeakMap(); window.__shaders = []; P.shaderSource = function (s, t) { names.set(s, /SHADER_NAME (.*)/.exec(t)?.[1] ?? '?'); return source.call(this, s, t); }; P.linkProgram = function (p) { __shaders.push(names.get(this.getAttachedShaders(p)?.[0]) ?? '?'); return link.call(this, p); }; }` }), h = hands({ ...g, step: () => wait(40) }), { W } = h;
await wait(1500);
await W(`const { Match } = await import('/scripts/match.js'), { Rival } = await import('/scripts/rival.js'); const k = new Match({ seed: 3, rivals: ['fair', 'fierce'] }); const minds = ['fair', 'fair', 'fierce'].map((n, i) => new Rival(k, i + 1, n));
  while (k.tide < a && !k.over) { minds.forEach((r) => r.step(0.05)); k.step(0.05); }
  world.game.begin(['fair', 'fierce'], 3); k.events.length = 0; world.game.play(k, k.rivals); world.game.minds = minds; hud.options.hints = false; window.__world = world;`, tide);
await wait(2500);
await g.run(() => { const m = __world.match, tell = m.tell; window.__gaps = []; window.__seen = []; m.tell = function (type, more) { __seen.push(type); return tell.call(this, type, more); }; __shaders.length = 0; let last = 0; const f = (t) => { if (last) __gaps.push([t - last, `${m.phase} ${m.clock.toFixed(1)} s`, [...__seen.splice(0), ...__shaders.splice(0).map((n) => `[new shader: ${n}]`)].join(' ')]); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
await wait(3000); await W('m.begin();'); await wait(seconds * 1000); await W('m.clock = Math.max(m.clock, m.sea.seconds - 3);'); await wait(3000);      // and the sea comes back, with a new ship and new things that float past
await W('Object.assign(me.stock, { food: 400, timber: 400, pearls: 60 }); const near = (t) => m.grid.x.map((_, i) => i).find((i) => !m.mayBuild(1, t, i)); for (const t of ["field", "cottage", "dike", "tower"]) m.build(1, t, near(t)); for (const f of m.finds.filter((f) => f.floats).slice(0, 4)) m.send(1, f.id); if (m.offers[0]) m.take(1, m.offers[0]);'); await wait(9000);
const gaps = await g.run(() => __gaps), sorted = gaps.map((x) => x[0]).sort((a, b) => a - b), slow = gaps.filter((x) => x[0] > 25);
console.log(`${gaps.length} frames in ${(gaps.reduce((a, x) => a + x[0], 0) / 1000).toFixed(0)} s at ${width}x${height}: typical gap ${sorted[gaps.length >> 1].toFixed(1)} ms, one in a hundred ${sorted[Math.floor(gaps.length * 0.99)].toFixed(1)} ms, worst ${sorted.at(-1).toFixed(0)} ms. Longer than 25 ms: ${slow.length}`);
for (const [d, when, what] of slow.slice(0, 20)) console.log(`  ${d.toFixed(0)} ms at ${when} ${what}`);
const late = gaps.filter((x) => x[2].includes('new shader')); console.log(late.length ? `shaders that came late:\n${late.map((x) => `  ${x[1]} (gap ${x[0].toFixed(0)} ms) ${x[2]}`).join('\n')}` : 'no shader came late');
await g.close();
