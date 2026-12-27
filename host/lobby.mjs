// The lobby, as it is kept by the host: who sits at which island, who may do what, and when a match begins. Every message from a browser comes through here, and nothing
// in them is trusted: a message that makes no sense, or that somebody may not send, does nothing.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { CHARACTERS, PACE, RIVALS } from '../scripts/numbers.js';
import { Round } from '../scripts/round.js';
import { Table } from './table.mjs';

const HELLO = 8;                 // seconds. Whoever has not said who they are by then is sent away
const SILENT = 12;               // so long nothing was heard from somebody: the connection is dead, even if nobody has hung up
const GONE = 25;                 // so long the lobby keeps the place of somebody who has lost the connection. In a match they keep it until the end
const TALK = { each: 60, most: 240 };      // so many messages a second, and so many at once, are fine
const LINES = 40, HOUSE = 10;    // so many open lines at the same time, with everybody who is still at the door, and so many of them from the same house
export const LEAST = 3;          // letters in a password

const hash = (text) => createHash('sha256').update(text).digest(), same = (a, b) => timingSafeEqual(hash(a), hash(b));
const own = (list, name) => typeof name === 'string' && Object.hasOwn(list, name), seconds = () => performance.now() / 1000;
/** A name can be seen by everybody, so only letters, numbers, and a few signs are left of it. */
export const cleanName = (text) => [...String(text ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim();

/** Whoever types a wrong password again and again has to wait, longer every time. So nobody can try out thousands of them. */
export class Guard {
  constructor(clock = seconds) { this.clock = clock; this.list = new Map(); }
  /** People in the same house share an address. With the new long addresses (IPv6) the first half is the house. */
  house(from) { const a = String(from).replace(/^::ffff:/, ''); return a.includes(':') ? a.split(':').slice(0, 4).join(':') : a; }
  /** How many seconds they still have to wait. */
  wait(from) { const k = this.list.get(this.house(from)); return k ? Math.max(0, Math.ceil(k.until - this.clock())) : 0; }
  wrong(from) {
    const house = this.house(from), now = this.clock(), old = this.list.get(house), k = old && now - old.at < 3600 ? old : { times: 0, until: 0 };
    k.times++; k.at = now; k.until = k.times < 4 ? 0 : now + Math.min(900, 5 * 2 ** (k.times - 4));
    this.list.delete(house); this.list.set(house, k);
    if (this.list.size > 4000) this.list.delete(this.list.keys().next().value);
    return k.times;
  }
  right(from) { this.list.delete(this.house(from)); }
}

export class Lobby {
  /** `build`: the name of this version of the game. `links`: where friends find it. `say`: writes a line into the window of the host. */
  constructor({ build = '', links = {}, say = () => {}, seed = () => Math.floor(Math.random() * 1e6) } = {}) {
    Object.assign(this, { build, links, say, seed, password: '', pace: 'lively', table: null, tide: 0, lines: new Set(), guard: new Guard() });
    this.seats = ['gentle', 'gentle', 'fair'].map((mind) => ({ mind, player: null }));      // three islands. mind: how the computer plays there when nobody comes
    this.every = setInterval(() => this.tick(), 1000); this.every.unref();
  }
  get open() { return this.password !== ''; }
  get players() { return this.seats.map((s) => s.player).filter(Boolean); }
  sideOf(player) { return this.seats.findIndex((s) => s.player === player) + 1; }

  // ---------------------------------------------------------------- lines

  /** A new line. `host`: it comes from this computer. `from`: the address of the other end. */
  welcome(wire, { host = false, from = '' } = {}) {
    const house = this.guard.house(from);
    if (this.lines.size >= LINES || (!host && [...this.lines].filter((l) => this.guard.house(l.from) === house).length >= HOUSE)) { wire.drop(); return; }
    const line = { wire, host, from, player: null, since: seconds(), talk: TALK.most, at: seconds() };
    this.lines.add(line);
    wire.onText = (text) => this.hear(line, text);
    wire.onGone = () => { this.lines.delete(line); if (line.player?.line === line) this.lost(line.player); };
  }
  hear(line, text) {
    const now = seconds();
    line.talk = Math.min(TALK.most, line.talk + (now - line.at) * TALK.each) - 1; line.at = now;
    if (line.talk < 0) return line.wire.close(1008);
    let it;
    try { it = JSON.parse(text); } catch { return line.wire.close(1007); }
    if (!it || typeof it !== 'object' || Array.isArray(it)) return line.wire.close(1007);
    if (!line.player) { if (it.hello && typeof it.hello === 'object') this.hello(line, it.hello); else line.wire.close(1008); return; }
    const player = line.player, may = [...Object.keys(ASKS), ...(line.host ? Object.keys(HOST) : [])].find((k) => Object.hasOwn(it, k));
    if (may) (ASKS[may] ?? HOST[may]).call(this, player, it[may], it);
  }
  /** Every second: who is still there? */
  tick() {
    const now = seconds();
    for (const line of this.lines) {
      if (!line.player && now - line.since > HELLO) line.wire.drop();
      else if ((Date.now() - line.wire.heard) / 1000 > SILENT) line.wire.drop();
      else if (line.player) { line.wire.ping(); line.wire.send({}); }
    }
    for (const p of this.players) if (!p.line && !p.plays && now - p.gone > GONE) this.remove(p, `${p.name} has not come back.`);
  }

  // ---------------------------------------------------------------- the door

  refuse(line, no, wait) { line.wire.send({ no, wait }); line.wire.close(); }
  hello(line, { name, password, token, build }) {
    if (build !== this.build) return this.refuse(line, 'old');
    const known = typeof token === 'string' && token && this.players.find((p) => p.token === token);
    if (known) return this.attach(known, line);
    if (name === undefined) return this.refuse(line, 'gone');
    name = cleanName(name); password = typeof password === 'string' ? password.trim().slice(0, 40) : '';
    if (!name) return this.refuse(line, 'name');
    if (line.host) {      // this computer opens the lobby, and needs no password when it is open
      if (!this.open) { if (password.length < LEAST) return this.refuse(line, 'short'); this.password = password; this.say(`The lobby is open. The password is: ${password}`); }
    } else {
      if (!this.open) return this.refuse(line, 'closed');
      const wait = this.guard.wait(line.from);
      if (wait) return this.refuse(line, 'password', wait);
      if (!same(password, this.password)) { const times = this.guard.wrong(line.from); this.say(`Somebody at ${line.from} has tried a wrong password${times > 1 ? `, ${times} times now` : ''}.`); return this.refuse(line, 'password', this.guard.wait(line.from)); }
      this.guard.right(line.from);
    }
    // Somebody with this name has lost the connection? Then this is who has come back
    const old = this.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (old) return !old.line || (Date.now() - old.line.wire.heard) / 1000 > 4 ? this.attach(old, line) : this.refuse(line, 'taken');
    if (['you', 'nobody'].includes(name.toLowerCase())) return this.refuse(line, 'taken');
    const free = this.seats.filter((s) => !s.player), seat = this.table ? free.find((s) => this.table.free(this.seats.indexOf(s) + 1)) ?? free[0] : free[0];
    if (!seat) return this.refuse(line, 'full');
    seat.player = { name, token: '', who: '', ready: false, plays: false, line: null, gone: 0 };
    this.say(`${name} has come into the lobby.`);
    this.attach(seat.player, line);
  }
  /** From now on this line belongs to that player. */
  attach(player, line) {
    const old = player.line;
    player.line = line; line.player = player; player.token = randomBytes(18).toString('base64url');      // a new one every time, so an old one is worth nothing
    if (old && old !== line) { old.player = null; old.wire.send({ no: 'twice' }); old.wire.close(); }
    line.wire.send({ welcome: { token: player.token, host: line.host } });
    this.tell();
    if (player.plays && this.table) this.table.show(this.sideOf(player)); else player.plays = false;
  }
  lost(player) {
    player.line = null; player.gone = seconds();
    if (player.plays) { this.table?.lost(this.sideOf(player)); this.say(`${player.name} has lost the connection.`); }
    this.tell();
  }
  /** Their island is free again. In a match the computer plays on. */
  remove(player, words) {
    const side = this.sideOf(player);
    if (!side) return;
    this.seats[side - 1].player = null;
    this.say(words);
    if (player.line) { player.line.player = null; player.line = null; }
    if (player.plays) this.desert(side); else this.tell();
  }

  /** Somebody has left the match for good. When they were the last one, it is over. */
  desert(side) { this.table.left(side); if (this.table.people.size) this.tell(); else { this.say('Nobody plays any more, so the match has ended.'); this.finish(); } }

  // ---------------------------------------------------------------- what everybody sees

  /** Which characters does the computer play? The one that belongs to the temper, or any that is free. */
  cast() {
    const used = new Set(this.players.map((p) => p.who).filter(Boolean));
    return this.seats.map(({ mind, player }) => {
      if (player) return player.who;
      if (!mind) return '';
      const who = [mind, ...Object.keys(CHARACTERS)].find((k) => !used.has(k));
      used.add(who);
      return who;
    });
  }
  /** Tells everybody how things are. */
  tell() {
    const cast = this.cast(), m = this.table?.match;
    const seats = this.seats.map(({ mind, player: p }, i) => {
      const seat = m?.seats[i], played = m ? (this.table.free(i + 1) ? seat.mind || 'fair' : '') : mind;      // in a match: does the computer play there for good?
      return { name: p?.name ?? '', who: m ? seat.who : cast[i], ready: !!p && (p.line?.host ? !!p.who : p.ready), here: !!p?.line, plays: !!p?.plays, mind: played };
    });
    for (const p of this.players) p.line?.wire.send({ lobby: { phase: m ? 'match' : 'lobby', tide: m?.tide ?? 0, me: this.sideOf(p), pace: this.pace, seats, ...(p.line.host && { links: this.links, password: this.password }) } });
  }

  // ---------------------------------------------------------------- matches

  start(host) {
    if (this.table) return;
    // Whoever has not chosen gets a character that is free. The computer takes what is left
    for (const p of this.players) p.who ||= Object.keys(CHARACTERS).find((k) => !this.players.some((o) => o.who === k));
    const cast = this.cast(), seats = this.seats.map(({ mind, player }, i) => ({ who: cast[i], mind: player ? '' : mind, name: player?.name ?? '' }));
    if (seats.filter((s) => s.who).length < 2) { host.line?.wire.send({ say: 'Somebody else has to live there. Let the computer play, or wait for a friend.' }); return; }
    const { longer, waits } = PACE[this.pace];
    this.begin(Round.begin({ seed: this.seed(), longer, waits: !!waits, seats }));
    this.say(`A match begins: ${seats.filter((s) => s.who).map((s) => s.name || `${CHARACTERS[s.who].name} (computer)`).join(', ')}.`);
  }
  begin(round) {
    this.table = new Table(round, { send: (side, what) => this.seats[side - 1].player?.line?.wire.send(what), news: (e) => this.news(e) });
    this.seats.forEach(({ player }, i) => { if (!player) return; player.plays = true; this.table.seat(i + 1, player.name); });
    this.tell();
    for (const p of this.players) if (p.line) this.table.show(this.sideOf(p));
  }
  /** Something has happened in the match. */
  news(e) {
    if (e.type === 'high' || e.type === 'fallen' || e.type === 'led') this.tell();
    if (e.type === 'over') { const { side, how, tide } = e, { who, name } = this.table.match.seats[side - 1]; this.say(`${name || CHARACTERS[who].name} has won in tide ${tide}, ${how === 'light' ? 'with a lighthouse' : 'in war'}.`); this.finish(); }
  }
  /** The match is over, and everybody is back in the lobby. */
  finish() { this.table = null; for (const p of this.players) p.plays = p.ready = false; this.tell(); }

  /** About thirty times a second. */
  beat() { this.table?.beat(); }
  close() { clearInterval(this.every); for (const line of this.lines) line.wire.close(1001); }
}

// ---- what everybody may ask for. Called with `this` = the lobby, and with: the player, what was sent, and the whole message
const ASKS = {
  choose(p, who) { if (this.table || !own(CHARACTERS, who) || this.players.some((o) => o !== p && o.who === who)) return; if (p.who !== who) p.ready = false; p.who = who; this.tell(); },
  ready(p, on) { if (this.table || !p.who) return; p.ready = on === true; this.tell(); },
  here(p) { if (p.plays) this.table?.here(this.sideOf(p)); },
  do(p, list, { n }) { if (p.plays && Array.isArray(list) && Number.isSafeInteger(n)) this.table?.order(this.sideOf(p), list, n); },
  halt(p, on) { if (p.plays) this.table?.stop(on === true ? p.name : ''); },
  onward(p) { if (p.plays) this.table?.onward(); },
  astray(p) { if (p.plays && this.table) { this.say(`The match of ${p.name} was not the same any more, and was sent again.`); this.table.show(this.sideOf(p)); } },
  /** Leaves the match, but not the lobby. */
  leave(p) { if (!p.plays || !this.table) return; p.plays = false; this.say(`${p.name} has left the match.`); this.desert(this.sideOf(p)); },
  /** Takes over the own island, when the computer plays there. */
  enlist(p) { const side = this.sideOf(p); if (p.plays || !this.table?.free(side)) return; p.plays = true; this.table.enter(side, p.name); this.say(`${p.name} takes over an island.`); this.tell(); this.table.show(side); },
  quit(p) { this.remove(p, `${p.name} has left.`); },
};
// ---- and what only the host may ask for
const HOST = {
  pace(p, pace) { if (!this.table && own(PACE, pace)) { this.pace = pace; this.tell(); } },
  chair(p, n, { mind }) { const seat = Number.isInteger(n) && this.seats[n - 1]; if (!this.table && seat && !seat.player && (mind === '' || own(RIVALS, mind))) { seat.mind = mind; this.tell(); } },
  remove(p, n) { const o = Number.isInteger(n) && this.seats[n - 1]?.player; if (!o || o === p) return; const { line } = o; line?.wire.send({ no: 'removed' }); this.remove(o, `${o.name} was sent away.`); line?.wire.close(); },
  password(p, text) { const word = typeof text === 'string' ? text.trim().slice(0, 40) : ''; if (word.length >= LEAST) { this.password = word; this.say(`The password is now: ${word}`); this.tell(); } },
  start(p) { this.start(p); },
  end(p) { if (!this.table) return; for (const o of this.players) if (o.plays) o.line?.wire.send({ done: p.name }); this.say('The host has ended the match.'); this.finish(); },
};
