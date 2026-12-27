// Friends who play together, in real browsers and with the real host program: node friends.mjs [part]
//   door    names, passwords, choosing characters, and what only the host may do
//   play    three people on three islands: does everybody have their own island in front of them, do their clicks work, and is it the same match everywhere?
//   line    lost connections, closed windows, a page that nobody looks at, stopping the time, leaving and coming back
//   whole   a whole match in fast motion, to the last page, and then a second one. Prints how much goes over the net
//   far     friends with a long line, and with a bad one: does the picture stand still, and how long does it take until an order is done?
// Without a name all of them run at the same time. SHOTS says where pictures go.
import { spawn } from 'node:child_process'; import { SHOTS, check, farAway, party, wait } from './party.mjs'; import { dice, wish } from './wishes.mjs';
const PARTS = ['door', 'play', 'line', 'whole', 'far'], [part] = process.argv.slice(2);
if (!part) {
  const t0 = Date.now(), run = (name) => new Promise((done) => { let text = ''; const p = spawn(process.execPath, [import.meta.filename, name], { env: process.env }); p.stdout.on('data', (d) => { text += d; }); p.stderr.on('data', (d) => { text += d; }); p.on('exit', (code) => done({ name, text, code })); });
  const all = await Promise.all(PARTS.map(run));
  for (const r of all) console.log(`---- ${r.name}: ${(r.text.match(/^ {2}ok/gm) ?? []).length} ok, ${(r.text.match(/^WRONG/gm) ?? []).length} wrong\n${r.text}`);
  const bad = all.filter((r) => r.code || /^WRONG|^STOPPED/m.test(r.text)); console.log(`${bad.length ? `WRONG: ${bad.map((r) => r.name).join(', ')}` : 'everything is fine'}. Took ${((Date.now() - t0) / 1000).toFixed(0)} s, pictures in ${SHOTS}`); process.exit(bad.length ? 1 : 0);
}
const p = await party({ seed: { door: 5, play: 5, line: 8, whole: 11, far: 5 }[part] });
/** Stops the time, waits until everybody has done every step, and compares. */
const same = async (all, what, astrays = 0) => {
  const { table } = p; table.stop('the test'); await Promise.all(all.map((f) => f.until(`m.tick >= ${table.match.tick}`, 6000).catch(() => {})));
  const sums = await Promise.all(all.map((f) => f.do('return [m.tick, party.round.sum(), party.astrays, party.cushion.toFixed(1)];'))), mine = [table.match.tick, table.round.sum()];
  check(sums.every(([t, s]) => t === mine[0] && s === mine[1]), `${what}: everybody has the same match at step ${mine[0]}${sums.every(([t, s]) => t === mine[0] && s === mine[1]) ? '' : ` ${JSON.stringify([mine, ...sums])}`}`);
  if (!astrays) check(sums.every(([, , astray]) => astray === 0), `nobody had to be sent the match again (in reserve: ${sums.map((s) => s[3]).join(', ')} steps)`);
  table.stop(''); await wait(200);
};
/** All of them want all kinds of things for a while. */
const busy = async (all, seconds, d, many = 5) => { const to = Date.now() + seconds * 1000, out = { asked: 0, done: 0 }; while (Date.now() < to && p.table) { for (const f of all) { const m = p.table?.match, side = f.side; if (!m || !m.in.includes(side)) continue; out.asked++; f.order(wish(m, side, d)).then((a) => { if (!a.why) out.done++; }).catch(() => {}); } await wait(1000 / many); } await wait(400); return out; };

if (part === 'door') {
  const a = await p.friend('Anna', { mine: true, width: 1600, height: 900 }), b = await p.friend('Ben');
  check((await a.text('.door .motto')).startsWith('You are the host') && (await a.text('[data-do=enter]')) === 'Open the lobby', 'on the computer of the host the page asks for a password');
  check((await b.text('.door .motto')).includes('not opened the lobby') && !(await b.there('[data-do=enter].main')), 'a friend who is too early is told to wait');
  await b.shot('door-early'); await b.type('name', 'Ben'); await b.press('[data-do=enter]'); await wait(300); check(await b.there('.door'), 'and cannot come in');
  await a.type('name', 'Anna'); await a.type('password', 'ab'); await a.press('[data-do=enter]'); await a.until('party.trouble === "short"'); check((await a.text('.says')).includes('three letters') && !p.lobby.open, 'a password of two letters is too short');
  await a.type('password', 'muschel'); await a.page.keyboard.press('Enter'); await a.ready('.lobby h1:not(:empty)'); check(p.lobby.open && p.lobby.password === 'muschel', 'the Enter key opens the lobby');
  await b.sees('[data-do=enter].main'); check((await b.page.inputValue('[data-door=name]')) === 'Ben', 'the friend sees by themselves that it is open, and what they wrote is still there');
  await b.type('password', 'falsch'); await b.press('[data-do=enter]'); await b.until('party.trouble === "password"'); check((await b.text('.says')).includes('not the password') && p.lobby.players.length === 1, 'a wrong password does not open the door');
  await b.type('name', '  '); await b.type('password', 'muschel'); await b.press('[data-do=enter]'); await b.until('party.trouble === "name"'); check(true, 'nobody comes in without a name');
  await b.type('name', 'anna'); await b.type('password', 'muschel'); await b.press('[data-do=enter]'); await b.until('party.trouble === "taken"'); check(true, 'nobody can take the name of somebody who is there');
  await b.type('name', '<img src=x onerror=alert(1)> Ben'); await b.type('password', 'muschel'); await b.press('[data-do=enter]'); await b.ready('.lobby h1:not(:empty)'); check(p.lobby.players[1].name === 'img srcx onerror', `signs that do not belong into a name are left out: "${p.lobby.players[1].name}"`);
  await b.press('[data-do=quit]'); await b.sees('.door'); await wait(200); check(p.lobby.players.length === 1 && (await b.text('.says')) === '', 'they can leave again');
  await b.enter('muschel'); await wait(300); check((await a.text('.seats')).includes('Ben'), 'the host sees who has come in');
  await a.press('[data-do="choose:voe"]'); await b.until('party.lobby.seats[0].who === "voe"'); check(!(await b.there('[data-do="choose:voe"]')) && (await b.text('.hero.taken .by')) === 'Anna', 'a character that somebody has taken cannot be chosen any more');
  await b.do('party.send({ choose: "voe" })'); await wait(200); check(p.lobby.players[1].who === '', 'not even with a trick');
  await b.press('[data-do="choose:gentle"]'); await a.until('party.lobby.seats[1].who === "gentle"'); check((await a.text('.seats .seat:nth-child(3)')).includes('The Tarn Brothers'), 'the computer takes a character that is free');
  await a.shot('lobby-host'); await b.shot('lobby-friend');
  await b.do('party.send({ start: 1 }); party.send({ pace: "waits" }); party.send({ chair: 3, mind: "fierce" }); party.send({ remove: 1 }); party.send({ password: "meins" }); party.send({ end: 1 });'); await wait(400);
  check(!p.table && p.lobby.pace === 'lively' && p.lobby.seats[2].mind === 'fair' && p.lobby.players.length === 2 && p.lobby.password === 'muschel', 'a friend cannot do what only the host may do');
  check(!(await b.do('return !!(party.lobby.password || party.lobby.links);')) && !(await b.there('[data-do=launch]')) && !(await b.there('.links h3')), 'and does not hear the password or the address from the host');
  await a.press('[data-do="chair:3 fierce"]'); await a.until('party.lobby.seats[2].who === "fierce"'); await a.press('[data-do="chair:3 "]'); await a.until('party.lobby.seats[2].who === ""'); check(true, 'the host chooses who lives on a free island, or that nobody does');
  await a.press('[data-do^="pace:"]'); await b.until('party.lobby.pace === "relaxed"'); check((await b.text('.pace')).includes('Relaxed'), 'and how fast the sea is');
  await b.press('[data-do=ready]'); await a.until('party.lobby.seats[1].ready'); check((await a.text('[data-do=launch]')) === 'Start the match', 'when everybody is ready, the host can start');
  await a.type('word', 'ebbe'); await a.press('[data-do=word]'); await a.until('party.lobby.password === "ebbe"'); await wait(100); check((await a.text('[data-link=word]')) === 'ebbe', 'the host can change the password');
  await a.press('[data-do="copy:word"]'); await wait(200); check((await a.text('.rise.word')) === 'Copied.' && await a.do('const r = document.querySelector(".rise.word span").getBoundingClientRect(); return document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).length > 0 && getComputedStyle(document.querySelector(".rise.word")).zIndex === "3";'), 'a click copies the password, and says so in front of the page'); await a.type('address', 'http://203.0.113.7:29429/'); await wait(200); check((await a.text('[data-link=far]')) === 'http://203.0.113.7:29429', 'the link for friends far away');
  await a.press('[data-do="remove:2"]'); await b.sees('.door'); check((await b.text('.says')).includes('sent you away'), 'the host can send somebody away');
  await a.press('[data-do="chair:2 "]'); await a.until('party.lobby.seats[1].who === ""'); await a.press('[data-do=launch]'); await wait(300); check(!p.table && (await a.text('.lobby .wait')).startsWith('Somebody else has to live there'), 'nobody can play all alone');
  await b.sees('[data-do=enter].main'); await b.type('password', 'muschel'); await b.press('[data-do=enter]'); await b.until('party.trouble === "password"'); await b.enter('ebbe'); check(p.lobby.players.length === 2, 'the old password is worth nothing any more');
  const c = await p.friend('Cleo'), e = await p.friend('Emil'); await c.enter('ebbe'); await e.type('name', 'Emil'); await e.type('password', 'ebbe'); await e.press('[data-do=enter]'); await e.until('party.trouble === "full"'); check((await e.text('.says')).includes('All three islands are taken'), 'a fourth one is told that there is no room');
  await a.shot('lobby-full'); check(p.said.some((t) => t.includes('wrong password')), 'the window of the host tells about wrong passwords');
  // Computers on which it cannot work: are they told why?
  const odd = async (trick, more = {}) => { const page = await (await p.browser.newContext({ viewport: { width: 1280, height: 720 }, ...more })).newPage(); await page.addInitScript(trick); await page.goto(b.address()); await page.waitForFunction(() => !document.querySelector('#ui').classList.contains('loading') && !!document.querySelector('.spot.center, .door .motto:not(:empty)'), null, { timeout: 40000 }); await wait(400); const text = await page.evaluate(() => document.querySelector('#ui').innerText); await page.close(); return text; };
  check((await odd('HTMLCanvasElement.prototype.getContext = () => null;')).includes('cannot draw in 3D'), 'a browser that cannot draw in 3D says so, instead of loading for ever');
  check((await odd('const { getParameter } = WebGL2RenderingContext.prototype; WebGL2RenderingContext.prototype.getParameter = function (k) { return k === 37446 ? "SwiftShader" : getParameter.call(this, k); };')).includes('without your graphics card'), 'one that draws without the graphics card is told what helps');
  check((await odd('', { isMobile: true, hasTouch: true })).includes('computer with a mouse'), 'and a phone, that it needs a mouse');
}

if (part === 'play') {
  const a = await p.friend('Anna', { mine: true }), b = await p.friend('Ben'), c = await p.friend('Cleo'), all = [a, b, c], d = dice(3);
  await a.enter('muschel'); await b.enter('muschel'); await c.enter('muschel'); all.forEach((f, i) => { f.side = i + 1; });
  await a.press('[data-do="choose:holm"]'); await b.press('[data-do="choose:fierce"]'); await c.press('[data-do="choose:cay"]'); await b.press('[data-do=ready]'); await c.press('[data-do=ready]'); await wait(200);
  await a.press('[data-do=launch]'); await Promise.all(all.map((f) => f.until('game.state === "play" && m.tick > 60'))); check(true, 'three people are in the match');
  for (const f of all) {
    await wait(700);      // the camera glides home
    const s = await f.do('const i = m.halls[me], p = signs.place(m.grid.x[i], 0.5, m.grid.z[i]), [l, r] = [me % 3 + 1, (me + 1) % 3 + 1].map((k) => { const j = m.halls[k]; signs.aim(); return signs.place(m.grid.x[j], 0.5, m.grid.z[j]); }); return { me, x: p.x / innerWidth, y: p.y / innerHeight, left: l.x < r.x, up: l.y < p.y && r.y < p.y, lore: m.sides[me].lore.join(), name: world.folk[me].role };');
    check(s.me === f.side && Math.abs(s.x - 0.5) < 0.12 && s.y > 0.3 && s.y < 0.65 && s.left && s.up, `${f.name} has their own island in front of them (${s.name}, ${(s.x * 100).toFixed(0)}% / ${(s.y * 100).toFixed(0)}%), with one neighbour on the left and one on the right`);
    await f.shot(`play-${f.name}`);
  }
  // Real clicks: a building, somebody for a pearl, a squad
  for (const f of all) {
    await f.press('[data-do="build:field"]'); const tile = await f.do('return [...hand.gains].sort((x, y) => m.grid.steps(x[0], m.halls[me]) - m.grid.steps(y[0], m.halls[me]) || x[0] - y[0])[0][0];'); await f.click(tile);
    for (const o of all) await o.until(`!!m.house[${tile}]`, 3000).catch(() => {}); const seen = await Promise.all(all.map((o) => o.do('const h = m.house[a]; return h ? `${h.type} ${h.side}` : `nothing (${hand.mode}, ${hand.hover?.tile}, ${m.mayBuild(me, "field", a)})`;', tile))); check(seen.every((t) => t === `field ${f.side}`), `${f.name} builds a field with two clicks, and everybody sees it${seen.every((t) => t === `field ${f.side}`) ? '' : ` ${tile}: ${seen}`}`);
    if (await f.do('return !!hand.mode;')) await f.page.keyboard.press('Escape');      // as long as there is timber for one more, the next click would build again
    const find = await f.do('const h = m.halls[me]; signs.aim(); return m.finds.filter((f) => !f.floats && m.sees(me, f) && m.grid.steps(f.tile, h) < 8).map((f) => ({ id: f.id, tile: f.tile, at: signs.place(m.grid.x[f.tile], world.sea.object.position.y + 0.95, m.grid.z[f.tile]) })).filter(({ at }) => document.elementFromPoint(at.x, at.y)?.tagName === "CANVAS").map(({ id, tile }) => ({ id, tile }))[0];');
    if (find) { await f.click(find.tile, 0.95); await wait(400); }
    check(!!find && p.table.match.sides[f.side].people.some((q) => q.find === find.id), `a click of ${f.name} sends somebody to a find on the sea floor`);
    const squad = await f.do('const q = m.sides[me].squads[0]; signs.aim(); const at = signs.place(q.x, 1.9 + world.board.heightAt(q.x, q.z), q.z), goal = m.grid.x.map((_, i) => i).filter((i) => m.owner[i] === me && !m.house[i] && m.height[i] >= 0 && m.kind[i] === "grass" && m.grid.steps(i, q.tile) >= 2 && m.grid.steps(i, m.halls[me]) <= 3)[0]; return { x: at.x, y: at.y, goal, id: q.id };');
    await f.page.mouse.click(squad.x, squad.y, { delay: 60 }); await wait(150); const picked = await f.do('return hand.picked.size;'); await f.click(squad.goal); await wait(500);
    const q = p.table.match.sides[f.side].squads.find((k) => k.id === squad.id); check(picked === 1 && (q.post === squad.goal || q.goal?.tile === squad.goal || q.way.length > 0) && (await f.do('return hand.picked.size;')) === 0, `${f.name} clicks a squad, then a place: it goes there and is let go`);
  }
  await same(all, 'after some clicks');
  p.table.speed = 3; const n = await busy(all, 22, d); p.table.speed = 1; check(n.done > 60, `${n.done} of ${n.asked} orders were possible, at triple speed (tide ${p.table.match.tide}, ${p.table.match.phase})`);
  await same(all, 'after a wild while'); for (const f of all) await f.shot(`wild-${f.name}`);
  // Somebody's copy goes wrong: it is noticed, and sent again
  await b.do('m.sides[1].stock.food += 1;'); const t0 = Date.now(); await b.until('party.astrays === 1'); check(true, `a copy that has gone wrong is noticed after ${((Date.now() - t0) / 1000).toFixed(1)} s`); await wait(1000); await same(all, 'and it is repaired', 1);
}

if (part === 'line') {
  const a = await p.friend('Anna', { mine: true }), b = await p.friend('Ben'), all = [a, b]; a.side = 1; b.side = 2;
  await a.enter('muschel'); await b.enter('muschel'); await a.press('[data-do="chair:3 "]'); await a.press('[data-do="choose:voe"]'); await b.press('[data-do="choose:fair"]'); await b.press('[data-do=ready]'); await a.until('party.lobby.seats[1].ready'); await a.press('[data-do=launch]');
  await Promise.all(all.map((f) => f.until('game.state === "play" && m.tick > 60'))); const t = () => p.table.match.tick, stands = async (ms = 400) => { const x = t(); await wait(ms); return t() === x; };
  // The line breaks for a moment
  await b.do('party.socket.close();'); await a.until('party.waiting?.names[0] === "Ben"', 3000).catch(() => {}); await b.until('party.line === "in" && !party.waiting && m.tick > 0', 6000); await wait(500); check(!(await stands()), 'a line that breaks for a moment is mended by itself'); await same(all, 'after that');
  // He loads the page anew
  await b.page.reload(); await b.ready('.clock h2:not(:empty)'); await wait(600); check((await b.do('return me;')) === 2 && !(await stands()), 'after loading the page anew, he is back on his island'); await same(all, 'after that');
  // The time is stopped
  await a.page.keyboard.press('Escape'); await a.sees('[data-do="halt:on"]'); check(!(await stands()), 'the time goes on while somebody has the options open'); await a.press('[data-do="halt:on"]'); await b.until('party.halt === "Anna"'); await wait(300); check(await stands(), 'Anna stops the time for everybody'); check((await b.text('.party')).includes('Anna has stopped the time'), 'and Ben reads why'); await b.shot('halt');
  const no = await b.order(['welcome']); check(no.why === 'Time stands still', 'meanwhile nobody can do anything'); await b.press('[data-do="halt:off"]'); await wait(400); check(!(await stands()), 'everybody can let it go on');
  // Nobody looks at the page: no frames any more
  await b.do('window.__real = window.requestAnimationFrame; window.__list = []; window.requestAnimationFrame = (f) => window.__list.push(f);'); await wait(4000); const behind = t() - await b.do('return m.tick;'); check(behind < 90, `a page that nobody looks at still keeps up (${behind} steps behind)`);
  await b.do('window.requestAnimationFrame = window.__real; for (const f of window.__list) window.requestAnimationFrame(f);'); await wait(600); await same(all, 'when he looks again');
  // He closes the window, and the others go on without him
  await b.page.close(); await a.sees('.party .panel'); check((await a.text('.party')).includes('Waiting for Ben') && await stands(), 'when Ben closes his window, the time stands still'); await a.shot('waiting');
  check(!(await a.there('[data-do=onward]')), 'nobody can go on right away'); await a.sees('[data-do=onward]', 6000); await a.press('[data-do=onward]'); await wait(500); check(!(await stands()) && p.table.match.seats[1].away, 'after a few seconds Anna can go on, and the computer looks after his island'); check((await a.text('.foes')).includes('is gone for the moment'), 'she sees that he is away');
  await wait(1500); b.page = b.watch(await b.room.newPage()); await b.page.goto(b.address()); await b.ready(); await b.enter('muschel'); await b.ready('.clock h2:not(:empty)'); await wait(900); check(!p.table.match.seats[1].away && (await b.do('return me;')) === 2, 'with his name and the password he gets his island back'); await same(all, 'after that');
  // He leaves on purpose, and comes back
  await b.page.keyboard.press('Escape'); await b.press('[data-do=leave]'); await b.press('[data-do=gone]'); await b.sees('.lobby'); await wait(500); check(!(await stands()) && p.table.match.seats[1].mind === 'fair', 'he leaves the match: the time goes on, and the computer plays'); await wait(1500); await b.shot('lobby-running'); await b.press('[data-do=enlist]'); await b.ready('.clock h2:not(:empty)'); await wait(900); check(p.table.match.seats[1].mind === '' && p.table.match.human(2), 'and takes his island again'); await same(all, 'after that');
  // A friend who comes later takes over from the computer
  await b.page.keyboard.press('Escape'); await b.press('[data-do=leave]'); await b.press('[data-do=gone]'); await b.sees('.lobby [data-do=quit]'); await b.press('[data-do=quit]'); const c = await p.friend('Cleo'); await c.enter('muschel'); await c.press('[data-do=enlist]'); await c.ready('.clock h2:not(:empty)'); await wait(700); c.side = 2; check((await a.text('.foes')).includes('Cleo') && p.table.match.seats[1].name === 'Cleo', 'somebody new can take over an island that the computer plays'); await same([a, c], 'after that');
  // The host closes the program and starts it again
  await p.restart(); await a.sees('.door', 12000); check((await a.text('.says')).includes('started anew'), 'when the program of the host was closed, everybody stands at the door again');
  // The host ends the match for all
  await a.sees('[data-do=enter].main'); await a.enter('muschel'); await c.sees('[data-do=enter].main', 12000); await c.enter('muschel'); await a.press('[data-do=launch]'); await c.ready('.clock h2:not(:empty)'); await wait(500); await a.page.keyboard.press('Escape'); await a.press('[data-do=stop]'); await a.press('[data-do=over]'); await c.sees('.lobby'); await a.sees('.lobby'); check(!p.table, 'the host can end the match for everybody');
  await a.press('[data-do=launch]'); await a.ready('.clock h2:not(:empty)'); await c.ready('.clock h2:not(:empty)'); await a.page.keyboard.press('Escape'); await a.press('[data-do=leave]'); await a.press('[data-do=gone]'); await c.page.keyboard.press('Escape'); await c.press('[data-do=leave]'); await c.press('[data-do=gone]'); await wait(400); check(!p.table, 'when the last one leaves, the match is over');
}

if (part === 'whole') {
  const a = await p.friend('Anna', { mine: true }), b = await p.friend('Ben'), all = [a, b], d = dice(9); a.side = 1; b.side = 2;
  await a.enter('muschel'); await b.enter('muschel'); await a.press('[data-do="chair:3 fierce"]'); await a.press('[data-do="choose:holm"]'); await b.press('[data-do="choose:gentle"]'); await b.press('[data-do=ready]'); await a.until('party.lobby.seats[1].ready'); await a.press('[data-do=launch]'); await Promise.all(all.map((f) => f.until('game.state === "play" && m.tick > 30')));
  // How much goes over the net?
  const wires = [...p.lobby.lines].map((l) => l.wire.socket), out = () => wires.map((s) => [s.bytesWritten, s.bytesRead]), one = out(), t0 = Date.now(), quiet = await busy(all, 10, d, 1), two = out(), s = (Date.now() - t0) / 1000;
  console.log(`       ${quiet.asked} orders in ${s.toFixed(0)} s. To every player go ${wires.map((_, i) => ((two[i][0] - one[i][0]) / s / 1024).toFixed(1)).join(' and ')} KB a second, back come ${wires.map((_, i) => ((two[i][1] - one[i][1]) / s / 1024).toFixed(2)).join(' and ')}. The whole match has ${(p.table.round.pack().length / 1024).toFixed(0)} KB`);
  // Gifts for everybody, so that it does not take all evening. The match has changed, so everybody gets it anew
  for (const k of [1, 2, 3]) Object.assign(p.table.match.sides[k].stock, { food: 900, timber: 900, pearls: 200 }); for (const k of [1, 2]) p.table.show(k); await wait(1500); p.table.speed = 24;
  const start = Date.now(); let far = 0; while (p.table && Date.now() - start < 75000) { const n = await busy(all, 2, d, 3); far = Math.max(far, ...(p.table ? await Promise.all(all.map((f) => f.do('return party.ahead;'))) : [0])); } check(!p.table, `the match came to an end after ${((Date.now() - start) / 1000).toFixed(0)} s in fast motion. The browsers were at most ${far} steps behind`);
  await Promise.all(all.map((f) => f.sees('.end table.all', 20000))); const [x, y] = await Promise.all(all.map((f) => f.text('.end h1'))); check(x !== y || x === 'The computer has won', `everybody reads who has won: "${x}" / "${y}"`); await a.shot('end-Anna'); await b.shot('end-Ben');
  const sums = await Promise.all(all.map((f) => f.do('return [m.tick, m.over.side, m.over.how, party.astrays].join(" ");'))); check(sums[0] === sums[1], `on every screen it ended in the same way: ${sums.join(' | ')}`); check(p.said.some((t) => t.includes('has won in tide')), `the window of the host says: ${p.said.at(-1)}`);
  await b.press('[data-do=tolobby]'); await b.sees('.lobby'); check(await a.there('.end table.all'), 'one is back in the lobby, the other one still looks at the last page'); await b.press('[data-do=ready]'); await a.press('[data-do=tolobby]'); await a.until('party.lobby.seats[1].ready'); await a.press('[data-do=launch]'); await Promise.all(all.map((f) => f.until('game.state === "play" && m.tick > 60 && m.tide === 1'))); check(true, 'and then they play again'); await same(all, 'in the second match');
}
if (part === 'far') {
  const a = await p.friend('Anna', { mine: true }), b = await p.friend('Ben', { port: await farAway(p.host.port, { delay: 45, jitter: 12 }) }), c = await p.friend('Cleo', { port: await farAway(p.host.port, { delay: 90, jitter: 50, stuck: 450, every: 6 }) }), all = [a, b, c], d = dice(5); all.forEach((f, i) => { f.side = i + 1; });
  for (const f of all) await f.enter('muschel'); await a.press('[data-do=launch]'); await Promise.all(all.map((f) => f.until('game.state === "play" && m.tick > 60')));
  // Watches every frame: how long does the match stand still between two steps?
  for (const f of all) await f.do('window.__still = []; let last = m.tick, at = performance.now(); const look = () => { const now = performance.now(); if (m.tick !== last) { __still.push(now - at); last = m.tick; at = now; } requestAnimationFrame(look); }; requestAnimationFrame(look); window.__waits = []; const { order } = party; party.order = function (list, then) { const t = performance.now(); return order.call(this, list, (x) => { __waits.push(performance.now() - t); then?.(x); }); };');
  await wait(4000); for (const f of all) await f.do('__still.length = 0;'); const t0 = Date.now(); await busy(all, 25, d, 2); const s = (Date.now() - t0) / 1000;
  for (const [f, what, most] of [[a, 'on the computer of the host', 250], [b, 'with a long line (100 ms there and back)', 450], [c, 'with a bad line (180 to 280 ms, stuck for half a second now and then)', 900]]) {
    const { still, waits, cushion } = await f.do('return { still: __still, waits: __waits.sort((x, y) => x - y), cushion: party.cushion };'), mid = waits[Math.floor(waits.length / 2)], long = still.filter((n) => n > 120);
    check(mid < most && long.reduce((x, n) => x + n, 0) / s < 60, `${what}: an order is done after ${mid.toFixed(0)} ms, at most ${waits.at(-1).toFixed(0)}. In ${s.toFixed(0)} s the picture stood still ${long.length} times${long.length ? `, ${Math.max(...long).toFixed(0)} ms at most` : ''} (${cushion.toFixed(0)} steps in reserve)`);
  }
  await same(all, 'after all that');
}
check(!p.problems.length, 'nothing was wrong in the browsers'); await p.end();
