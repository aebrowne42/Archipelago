// For tests of playing with friends: starts the real host program on a free port that only this computer can reach, and opens the game in several Chromes.
// Used by friends.mjs. Every page has its own window, its own memory, and its own copy of the match, like a friend far away.
import fs from 'node:fs'; import net from 'node:net'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module'; import { packGame } from '../../host/pack.mjs'; import { startServer } from '../../host/server.mjs';
const { chromium } = createRequire('file:///C:/spritez/package.json')('playwright-core');
export const SHOTS = process.env.SHOTS ?? path.join(os.tmpdir(), 'archipelago'); fs.mkdirSync(SHOTS, { recursive: true });
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const check = (ok, what) => { console.log(`${ok ? '  ok  ' : 'WRONG '} ${what}`); if (!ok) process.exitCode = 1; return ok; };

/** A long and bad line to a port of this computer. Everything takes `delay` ms each way, and up to `jitter` more. About every `every` seconds it is stuck for `stuck` ms. */
export const farAway = (to, { delay = 0, jitter = 0, stuck = 0, every = 5 } = {}) => new Promise((done) => {
  const now = () => performance.now(), server = net.createServer((a) => {
    const b = net.connect(to, '127.0.0.1'), pipe = (from, on) => {
      const list = []; let last = 0, jam = now() + every * 1000 * (0.5 + Math.random());
      const pump = () => { while (list.length && list[0][0] <= now()) on.write(list.shift()[1]); if (list.length) setTimeout(pump, Math.max(1, list[0][0] - now())); };
      from.on('data', (d) => { let at = now() + delay + Math.random() * jitter; if (stuck && now() > jam) { jam = now() + every * 1000 * (0.5 + Math.random()); at += stuck; } last = at = Math.max(last, at); list.push([at, d]); if (list.length === 1) setTimeout(pump, at - now()); });
      from.on('error', () => {}); from.on('close', () => setTimeout(() => on.destroy(), delay + jitter + 20)); from.setNoDelay(true);
    };
    pipe(a, b); pipe(b, a);
  });
  server.listen(0, '127.0.0.1', () => done(server.address().port)); server.unref();
});
/** `seed`: which map. `house`: also for other computers in this house, not only for this one. */
export async function party({ seed = 5, house = false, port = 0 } = {}) {
  const on = house ? undefined : '127.0.0.1';
  const said = [], game = await packGame({ peek: true }), start = (port) => startServer({ port, on, game, say: (t) => said.push(t), links: (p) => ({ near: `http://192.0.2.7:${p}`, lan: '192.0.2.7' }), seed: () => seed });
  let host = await start(port);
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const all = { said, browser, problems: [], get host() { return host; }, get lobby() { return host.lobby; }, get table() { return host.lobby.table; },
    /** The program of the host is closed, and started again on the same port. */
    async restart() { const { port } = host; host.stop(); await wait(300); host = await start(port); },
    async end() { for (const p of all.problems) console.log(`WRONG  ${p.slice(0, 700)}`); if (all.problems.length) process.exitCode = 1; await browser.close(); host.stop(); setTimeout(() => process.exit(), 300); } };
  process.on('unhandledRejection', async (e) => { console.log(`STOPPED: ${String(e.stack ?? e).split('\n').slice(0, 6).join('\n')}\n${[...all.problems, ...said.slice(-5)].join('\n').slice(0, 1500)}`); await browser.close().catch(() => {}); process.exit(1); });

  /** Somebody opens the page. `mine`: on the computer of the host itself. `at`: under which address. `port`: another one, see farAway. */
  all.friend = async (name, { mine = false, width = 1280, height = 720, at = '', port = 0 } = {}) => {
    const room = await browser.newContext({ viewport: { width, height } }), f = { name, room };
    f.watch = (page) => { page.setDefaultTimeout(8000); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels|WebSocket connection|Failed to load resource|net::ERR/.test(m.text())) all.problems.push(`${name}: ${m.text()}`); }); page.on('pageerror', (e) => all.problems.push(`${name}: ${e.stack}`)); return page; };
    f.address = () => `http://${at || (mine ? 'localhost' : `${name.toLowerCase().replace(/[^a-z0-9]/g, '')}.localhost`)}:${port || host.port}/`;
    f.ready = async (what = '.door .motto:not(:empty), .lobby h1:not(:empty), .clock h2:not(:empty)') => { await f.page.waitForFunction((s) => !document.querySelector('#ui').classList.contains('loading') && !!document.querySelector(s), what, { timeout: 40000 }); };
    f.page = f.watch(await room.newPage()); await f.page.goto(f.address(), { timeout: 60000 }); await f.ready();      // the very first page takes a while: the graphics card has to get ready
    /** Runs a piece of code inside the page. `world`, `m` (the match), `me` (their side) and `a` are known there. */
    f.do = (code, a) => f.page.evaluate(new Function('a', `const world = WORLD, m = world.match, { me, hand, hud, camera, signs, party, game } = world; ${code}`), a);
    /** Waits until something is true, and then a little longer, so that it is on the screen too. */
    f.until = async (code, ms = 8000) => { await f.page.waitForFunction(new Function(`const world = WORLD, m = world.match, { me, hud, party, game } = world; return ${code}`), null, { timeout: ms }); await wait(60); };
    /** Waits until this is there, and what is written in it too. */
    f.sees = async (s, timeout = 8000) => { await f.page.waitForSelector(s, { timeout }); await wait(120); };
    f.press = (s) => f.page.locator(s).first().click();
    f.there = (s) => f.page.evaluate((s) => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().width > 0; }, s);
    f.text = (s) => f.page.evaluate((s) => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() ?? '', s);
    f.shot = (n) => f.page.screenshot({ path: path.join(SHOTS, `${n}.png`) });
    f.type = async (key, text) => { await f.page.fill(`[data-door=${key}]`, text); };
    f.enter = async (password = '') => { await f.page.waitForSelector('.door [data-do=enter].main'); await f.type('name', name); if (password) await f.type('password', password); await f.press('[data-do=enter]'); await f.ready('.lobby h1:not(:empty), .clock h2:not(:empty)'); };
    /** An order, as if a button had been pressed. Gives back the answer. */
    f.order = (list) => f.page.evaluate((list) => new Promise((done) => { WORLD.game.order(list, done); setTimeout(() => done({ why: 'no answer' }), 5000); }), list);
    /** Where a hex is on the screen, and a click on it. */
    f.at = (tile, up = 0) => f.do('signs.aim(); const y = world.board.heightAt(m.grid.x[a.tile], m.grid.z[a.tile]), p = signs.place(m.grid.x[a.tile], (a.up ? Math.max(y, world.sea.object.position.y) : y) + a.up, m.grid.z[a.tile]); return { x: p.x, y: p.y };', { tile, up });
    f.click = async (tile, up = 0, button = 'left') => { const p = await f.at(tile, up); await f.page.mouse.move(p.x, p.y); await wait(90); await f.page.mouse.down({ button }); await wait(60); await f.page.mouse.up({ button }); await wait(90); };
    return f;
  };
  return all;
}
