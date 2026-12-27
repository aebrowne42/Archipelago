// How long does one frame take, everything included? node perf.mjs [width] [height]. Below 16 ms means 60 frames per second.
import { game } from './play.mjs'; import { hands } from './hands.mjs';
const [width = 1920, height = 1080] = process.argv.slice(2).map(Number), g = await game({ width, height }), h = hands(g), { W } = h;
await W(`const { Match } = await import('/scripts/match.js'), { Rival } = await import('/scripts/rival.js'); const k = new Match({ seed: 3, rivals: ['fair', 'fierce'] }); const minds = ['fair', 'fair', 'fierce'].map((n, i) => new Rival(k, i + 1, n));
  while (k.tide < 7 && !k.over) { minds.forEach((r) => r.step(0.05)); k.step(0.05); }
  world.game.begin(['fair', 'fierce'], 3); k.events.length = 0; world.game.play(k, k.rivals); world.game.minds = minds; hud.options.hints = false;`);
await g.step(30); console.log(await W('return `tide ${m.tide} (${m.sea.kind}), ${m.house.filter(Boolean).length} buildings, ${m.in.reduce((a, s) => a + m.sides[s].squads.length, 0)} squads, ${m.in.reduce((a, s) => a + m.sides[s].people.length, 0)} people, ${m.finds.length} finds`;'));
// Draws frame after frame and waits every time until the graphics card is really done
const measure = async (name, code) => { if (code) await W(code); await g.step(20); const r = await g.run(async () => { const c = document.querySelector('canvas'), gl = c.getContext('webgl2'), one = new Uint8Array(4), all = [], js = []; for (let i = 0; i < 90; i++) { const t0 = __clock(); __step(16.7); const t1 = __clock(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); const t2 = __clock(); js.push(t1 - t0); all.push(t2 - t0); } const s = (l, p) => l.slice().sort((x, y) => x - y)[Math.floor(l.length * p)]; return { typical: s(all, 0.5), slow: s(all, 0.95), worst: Math.max(...all), script: s(js, 0.5) }; }); console.log(`${name.padEnd(22)} ${width}x${height}: typical ${r.typical.toFixed(1)} ms, one in twenty ${r.slow.toFixed(1)} ms, worst ${r.worst.toFixed(1)} ms (scripts and preparing ${r.script.toFixed(1)} ms)`); };
await g.run(() => { window.__clock = () => Performance.prototype.now.call(performance); });   // the real clock: the one the game sees is moved by the test
await measure('high tide, near', 'camera.home();'); await measure('high tide, whole map', 'camera.all(true);');
await W('m.begin();'); await h.skip(38); await g.step(5);
await measure('low tide, whole map', 'camera.all(true);'); await measure('low tide, near', 'camera.look(0, 0, 18, true);');
await g.close();
