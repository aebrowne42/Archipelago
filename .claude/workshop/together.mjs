// Friends who play together: does every computer really see the same match? node together.mjs [matches] [first seed]
// Every match runs three times side by side and gets the same orders, some clever, some silly, some complete nonsense:
//   host    the match as the host runs it
//   friend  somebody whose screen asks the rules for all kinds of things between two steps, in a browser whose Math.sin and so on are a tiny bit different
//   late    somebody who loses the connection every few seconds, and gets the whole match from the host each time
// After every second all three have to be the same, to the last digit. It uses half of the computer's cores.
// Before that it reads the rules, and complains about everything in them that could give another result on another computer.
import fs from 'node:fs'; import os from 'node:os'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Round } from '../../scripts/round.js'; import { BUILDINGS, CHARACTERS, PEOPLE, TROOPS } from '../../scripts/numbers.js'; import { NONSENSE, dice, wish } from './wishes.mjs';
import { callBy, feared, hands, leaveBy, waters } from '../../scripts/people.js';

const DT = 0.05, GOODS = ['food', 'timber', 'pearls'];
const real = Object.fromEntries(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'hypot', 'pow', 'exp', 'log', 'cbrt', 'tanh', 'random'].map((k) => [k, Math[k]]));
/** Another browser: every sum that may differ does differ. */
const abroad = (yes) => { for (const k in real) Math[k] = yes ? (...a) => real[k](...a) * (1 + 3e-13) : real[k]; };

/** What the screen of a friend asks for. None of it may change anything. */
function curious(m, d) {
  const side = 1 + Math.floor(d() * 3), i = Math.floor(d() * m.grid.count), s = m.sides[side], f = m.finds[Math.floor(d() * m.finds.length)], speed = [PEOPLE.speed, PEOPLE.speed * PEOPLE.loaded, TROOPS.spears.speed, TROOPS.stilts.speed][Math.floor(d() * 4)], wade = [0, 0.1, m.wadeOf(side), TROOPS.stilts.wade][Math.floor(d() * 4)], people = d() < 0.5;
  m.spread(side, i, { speed, wade, people }); m.lastCalls(side, { speed, wade, people }); m.shining; m.sea; m.tideOf(m.tide + 1); m.level; m.berth; m.sail(side, i); m.times(wade); m.truce(1, 2); m.careful(side); m.wealth(side); m.harvest(side); m.canUndo(side); m.mayMove(side, 1); m.besieged(side, i);
  if (f) { hands(m, side, f); callBy(m, side, f); leaveBy(m, side, f); waters(m, side, f.tile); feared(m, side, m.grid.x[f.tile], m.grid.z[f.tile]); m.sees(side, f); }
  for (const type of Object.keys(BUILDINGS)) { m.price(side, type); m.mayBuild(side, type, i); m.yieldAt(side, type, i); }
  for (const q of s.squads) m.slowest([q]);
}

/** Where do two of them differ? */
function differ(a, b, path = '', out = []) {
  if (out.length > 5 || Object.is(a, b) || (a == null && b == null) || (a === 0 && b === 0)) return out;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) { out.push(`${path}: ${JSON.stringify(a)} | ${JSON.stringify(b)}`); return out; }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differ(a[k], b[k], `${path}.${k}`, out);
  return out;
}
const state = (r) => { const { match, minds } = JSON.parse(r.pack()); return { match: JSON.parse(match), minds }; };

function play(seed) {
  const d = dice(seed * 977 + 1), who = Object.keys(CHARACTERS).sort((a, b) => real.sin(seed * 9 + a.length * 5) - real.sin(seed * 7 + b.length * 3)), minds = [['', '', ''], ['', '', 'fierce'], ['', 'gentle', ''], ['fair', '', 'fierce'], ['', '', 'fair'], ['', 'none', '']][seed % 6];
  const seats = minds.map((mind, i) => ({ who: mind === 'none' ? '' : who[i], mind: mind === 'none' ? '' : mind })), setup = { seed, seats, longer: [1, 0.7, 1.3][seed % 3], waits: seed % 7 === 3 };
  const all = { host: Round.begin(setup), friend: Round.begin(setup), late: Round.begin(setup) }, out = { seed, wrong: '', seconds: 0, orders: {}, events: {}, nonsense: 0, resumed: 0, largest: 0 }, away = [0, 0, 0, 0];
  const people = () => [1, 2, 3].filter((k) => seats[k - 1].who && !seats[k - 1].mind && all.host.match.in.includes(k)), each = (f) => { const answers = {}; for (const k in all) { abroad(k === 'friend'); answers[k] = f(all[k], k); } abroad(false); return answers; };
  const same = (what, answers) => { const [a, b, c] = Object.values(answers).map((x) => JSON.stringify(x)); if (!out.wrong && (a !== b || a !== c)) out.wrong = `${what} at ${out.seconds.toFixed(1)} s (tide ${all.host.match.tide}, ${all.host.match.phase}): ${a} | ${b} | ${c}`; };
  for (let n = 0; n < 60 / DT * 32 && !all.host.match.over && !out.wrong; n++) {
    const { match: m } = all.host;
    out.seconds += DT;
    if (n % 900 === 450) each((r) => { for (const k of [1, 2, 3]) if (r.match.in.includes(k)) for (const g of GOODS) r.match.sides[k].stock[g] += g === 'pearls' ? 12 : 60; });      // gifts from the workshop, so that lighthouses and wars happen soon
    if (n % 6000 === 5000) { const k = m.in[Math.floor(d() * m.in.length)], armed = m.others(k).find((s) => m.sides[s].squads.length); if (armed) each((r) => { const { match } = r, [q] = match.sides[armed].squads, i = match.grid.near[match.halls[k]].find((t) => match.height[t] >= 0) ?? match.halls[k]; match.house[match.halls[k]].hp = 12; Object.assign(q, { tile: i, x: match.grid.x[i], z: match.grid.z[i], way: [], goal: null }); q.men.forEach((man) => { man.x = q.x; man.z = q.z; man.hp = 400; }); }); }      // a Hall that is about to fall, with enemies at the door
    for (const side of people()) {
      if (!away[side] && d() < DT / 90) { away[side] = 1; same('gone', each((r) => r.lead(side, 'keeper') ?? 0)); } else if (away[side] === 1 && d() < DT / 25) { away[side] = 0; same('back', each((r) => r.lead(side) ?? 0)); }
      if (away[side] || d() > DT * 1.6) continue;
      const order = wish(m, side, d), answers = each((r) => r.obey(side, JSON.parse(JSON.stringify(order)))), key = order[0] === 'march' ? order[2] : order[0];
      same(`the answer to ${JSON.stringify(order)}`, answers); out.orders[key] = (out.orders[key] ?? 0) + (answers.host.why ? 0 : 1);
    }
    if (d() < DT / 4) { const side = [0, 1, 2, 3, 4, '1', null][Math.floor(d() * 7)], order = NONSENSE[Math.floor(d() * NONSENSE.length)]; same(`nonsense ${JSON.stringify(order)}`, each((r) => r.obey(side, order))); out.nonsense++; }
    if (d() < 0.35) { abroad(true); curious(all.friend.match, d); abroad(false); }
    if (d() < DT / 6) { const text = all.host.pack(); out.largest = Math.max(out.largest, text.length); all.late = Round.unpack(text); out.resumed++; }
    each((r) => r.step(DT));
    for (const e of m.events) out.events[e.type] = (out.events[e.type] ?? 0) + 1;
    each((r) => { r.match.events.length = 0; });
    if (n % 20 === 0) { const sums = each((r) => r.sum()); if (sums.host !== sums.friend || sums.host !== sums.late) { const h = state(all.host); out.wrong = `tick ${m.tick}, tide ${m.tide} ${m.phase}: friend ${differ(h, state(all.friend)).join('; ') || 'same'} || late ${differ(h, state(all.late)).join('; ') || 'same'}`; } }
  }
  if (!out.wrong) { const h = state(all.host), a = differ(h, state(all.friend)), b = differ(h, state(all.late)); if (a.length || b.length) out.wrong = `at the end: friend ${a.join('; ')} || late ${b.join('; ')}`; }
  const { match: m } = all.host; out.end = `${m.over ? `${m.over.how} by ${m.over.side}` : 'goes on'}, tide ${m.tide}, ${m.in.length} left`; out.seats = seats.map((s) => s.mind || (s.who ? 'person' : 'nobody')).join('/');
  return out;
}

if (!isMainThread) { for (const seed of workerData) { try { parentPort.postMessage(play(seed)); } catch (e) { parentPort.postMessage({ seed, wrong: e.stack, orders: {}, events: {}, seconds: 0, nonsense: 0, resumed: 0, largest: 0, end: '', seats: '' }); } } }
else {
  const RULES = ['match', 'people', 'fight', 'rival', 'general', 'land', 'tide', 'paths', 'hex', 'round', 'orders', 'numbers', 'exact'], BAD = /Math\.(random|sin|cos|tan|asin|acos|atan2?|sinh|cosh|tanh|hypot|pow|exp|expm1|log\w*|cbrt)\b|\*\*|\bDate\b|\bperformance\b|\bworld\b|\bdocument\b|\bwindow\b|from 'spritez'|from 'three'/;
  const code = (line) => line.replace(/\/\*.*?\*\//g, '').replace(/^\s*\/?\*.*/, '').replace(/(^|\s)\/\/.*/, '').replace(/'(?:[^'\\]|\\.)*'/g, (s) => (/^'(spritez|three)'$/.test(s) ? s : "''"));
  for (const f of RULES) fs.readFileSync(new URL(`../../scripts/${f}.js`, import.meta.url), 'utf8').split('\n').forEach((line, n) => { const [found] = code(line).match(BAD) ?? []; if (found) { console.log(`WRONG  scripts/${f}.js:${n + 1} uses ${found}, which is not the same on every computer. See exact.js and match.dice`); process.exitCode = 1; } });
  const [many = 12, first = 1] = process.argv.slice(2).map(Number), t0 = Date.now(), all = [], cores = Math.max(1, Math.min(many, Number(process.env.CORES) || Math.floor(os.cpus().length / 2)));
  await Promise.all(Array.from({ length: cores }, (_, w) => new Promise((done, fail) => { new Worker(import.meta.filename, { workerData: Array.from({ length: many }, (_, k) => first + k).filter((_, k) => k % cores === w) }).on('message', (r) => all.push(r)).on('error', fail).on('exit', done); })));
  const sum = (key) => { const t = {}; for (const r of all) for (const k in r[key]) t[k] = (t[k] ?? 0) + r[key][k]; return Object.entries(t).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', '); };
  for (const r of all.sort((a, b) => a.seed - b.seed)) console.log(`seed ${String(r.seed).padStart(3)} ${r.seats.padEnd(22)} ${(r.seconds / 60).toFixed(0).padStart(2)} min., ${r.end}. ${r.wrong ? `WRONG: ${r.wrong}` : 'the same'}`);
  console.log(`orders that were possible: ${sum('orders')}\nwhat happened: ${sum('events')}`);
  const wrong = all.filter((r) => r.wrong).length;
  console.log(`${all.length - wrong} of ${all.length} matches were the same on all computers, ${wrong} WRONG. ${all.reduce((n, r) => n + r.nonsense, 0)} times nonsense, ${all.reduce((n, r) => n + r.resumed, 0)} times back after a lost connection (at most ${Math.round(Math.max(...all.map((r) => r.largest)) / 1000)} KB). Took ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exitCode = wrong ? 1 : 0;
}
