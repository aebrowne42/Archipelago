// Playing with friends. One computer is the host: the small program in the folder `host` runs the match, and tells everybody how far the time may go.
// This script is your end of the line. It talks to the host, runs your own copy of the match (round.js), and keeps it in step with all the others.
// Only orders and a few numbers go over the net, never pictures or places, so even a slow line is enough.
import { save, clamp } from 'spritez';
import { world } from './world.js';
import { Round } from './round.js';

const HOSTED = globalThis.HOSTED;                 // is only there when the host program has sent this page
const TOKEN = 'archipelago:token';                // proves after a lost connection that it is still you. Forgotten when you close the page
const DEAR = ['fallen', 'lit', 'dimmed', 'over', 'high', 'low', 'led'];      // what you should hear of, also when you did not look
const TROUBLE = {
  password: 'That is not the password.', closed: 'The lobby is not open yet.', full: 'All three islands are taken.', removed: 'The host has sent you away.', name: 'Please write down your name.', taken: 'Somebody with this name is here already. Choose another one.',
  gone: 'You were away for too long, or the host has started anew. Please come in again.', silent: 'The host does not answer.', twice: 'You are playing in another window now.', short: 'The password needs at least three letters.', slow: 'Your connection cannot keep up.',
};
const { performance } = globalThis, now = () => performance.now();

class Party {
  constructor() {
    // line: 'out' (at the door), 'dial', 'in' or 'lost'. host: is this the computer of the host? open: may friends come in? beats: how far the time may go, and what happens on the way.
    // halt: who has stopped the time. waiting: for whom the time stands still. cushion: so many steps the host should be ahead of you, so that nobody sees when the net stutters.
    // dry: since when there was no step left to do. calm: that is only because the time stands still
    Object.assign(this, { awake: false, line: 'out', host: false, open: false, reached: true, lobby: null, trouble: '', token: '', beats: [], asked: new Map(), count: 0, halt: '', waiting: null, cushion: 4, owed: 0, playing: false, me: 0, tries: 0, astrays: 0, heard: 0, then: 0, dry: 0, calm: true });
  }
  /** As soon as the game and the screen are there. */
  wake() {
    this.awake = true;
    this.token = sessionStorage.getItem(TOKEN) ?? '';
    if (this.token) this.dial({}); else this.knock();
    setInterval(() => this.look(), 1000);
  }
  /** Every second: is the host still there? */
  look() {
    if (this.line === 'out' && !(this.looks = ((this.looks ?? 0) + 1) % 3)) this.knock();
    if (this.line === 'in' && now() - this.heard > 9000) this.socket?.close();
  }

  // ---------------------------------------------------------------- at the door

  /** Is the host there? Has the lobby been opened? And is this the computer of the host? */
  async knock() {
    try { const { host, open } = await (await fetch('hi', { cache: 'no-store' })).json(); Object.assign(this, { host, open, reached: true }); } catch { this.reached = false; }
  }
  join(name, password) { save.set('friend', { name, password: this.host ? password : '' }); this.trouble = ''; this.dial({ name, password }); }
  dial(hello) {
    if (this.line !== 'lost') this.line = 'dial';
    const socket = this.socket = new WebSocket(`${location.protocol.replace('http', 'ws')}//${location.host}/play`), mine = () => this.socket === socket;
    socket.onopen = () => { if (mine()) { this.heard = now(); this.send({ hello: { ...hello, token: this.token, build: HOSTED.build } }); } };
    socket.onmessage = (e) => { if (mine()) { this.heard = now(); this.hear(JSON.parse(e.data)); } };
    socket.onclose = () => { if (mine()) this.dropped(); };
  }
  send(what) { if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(what)); }

  /** The line is gone. Whoever was in tries again by themselves, until the host answers. */
  dropped() {
    this.socket = null;
    this.asked.clear();
    if (this.line === 'dial') { this.line = 'out'; this.trouble ||= 'silent'; this.knock(); return; }
    if (this.line === 'out') return;
    this.line = 'lost';
    setTimeout(() => { if (this.line === 'lost') this.dial({}); }, Math.min(3000, 300 * ++this.tries));
  }
  /** You are out again: you have left, or the host does not let you in. */
  refused(why, wait = 0) {
    if (why === 'old' && sessionStorage.getItem('reloaded') !== HOSTED.build) { sessionStorage.setItem('reloaded', HOSTED.build); location.reload(); return; }      // the host has a newer game than this page
    Object.assign(this, { trouble: why, wait: wait ? now() + wait * 1000 : 0, line: 'out', lobby: null, playing: false, halt: '', waiting: null, beats: [], tries: 0 });
    if (why !== 'password') this.keep('');
    const { socket } = this; this.socket = null; socket?.close();
    this.asked.clear();
    this.knock();
    if (world.game.state !== 'title') world.game.title('join'); else world.hud.open('join');
  }
  quit() { this.send({ quit: 1 }); this.refused(''); }
  keep(token) { this.token = token; if (token) sessionStorage.setItem(TOKEN, token); else sessionStorage.removeItem(TOKEN); }
  /** What went wrong at the door, in words. */
  get problem() { const s = this.wait ? Math.ceil((this.wait - now()) / 1000) : 0; return this.trouble ? `${TROUBLE[this.trouble] ?? 'That did not work.'}${s > 0 ? ` Wait ${s} seconds.` : ''}` : ''; }

  // ---------------------------------------------------------------- what the host says

  hear(it) {
    if (it.no !== undefined) return this.refused(it.no, it.wait);
    if (it.welcome) { Object.assign(this, { line: 'in', tries: 0, trouble: '', host: it.welcome.host }); this.keep(it.welcome.token); }
    if (it.lobby) this.meet(it.lobby);
    if (it.say) { this.note = it.say; this.noteAt = now(); }      // drawLobby shows it for a while
    if (it.done && this.playing) this.leave();
    if (it.state) this.start(Round.unpack(it.state), it.me, this.playing);
    if (it.halt !== undefined) { this.halt = it.halt; this.calm = true; }
    if (it.waiting !== undefined) { this.waiting = it.waiting; this.calm = true; }
    if (it.t !== undefined && this.playing) {
      if (this.dry && !this.calm && now() - this.dry < 600) this.cushion = Math.min(24, this.cushion + 1 + (now() - this.dry) * 0.036);      // it came late, so next time you need more in reserve
      this.dry = 0; this.calm = false;
      this.beats.push(it);
      if (now() - this.then > 700) this.hurry();
    }
  }
  /** Who sits at which island, who is ready, and so on. `mine`: that is you. */
  meet(lobby) {
    this.lobby = lobby;
    if (world.game.state === 'title' && world.hud.page !== 'lobby') world.hud.open('lobby');
  }
  get mine() { return this.lobby?.seats[this.lobby.me - 1] ?? null; }
  /** A match begins, or you come back to one. `again`: only your copy was lost, so the picture stays where it is. */
  start(round, me, again = false) {
    Object.assign(this, { round, me, beats: [], owed: 0, dry: 0, calm: true, playing: true, then: now() });
    this.asked.clear();
    world.game.join(round, me, again);
    this.send({ here: 1 });
  }
  /** Back to the lobby. */
  leave() { Object.assign(this, { playing: false, round: null, beats: [], halt: '', waiting: null }); world.game.title('lobby'); }

  // ---------------------------------------------------------------- the match

  /** What you want to do goes to the host. It comes back with a beat, and is then done on every computer at the same moment. */
  order(list, then) {
    if (this.line !== 'in' || this.halt || this.waiting) { then?.({ why: this.line === 'in' ? 'Time stands still' : 'The connection is gone' }); return; }
    this.asked.set(++this.count, then);
    this.send({ do: list, n: this.count });
  }
  /** So many steps the host has allowed that are not done yet. */
  get ahead() { return this.beats.length ? this.beats.at(-1).t - this.round.match.tick : 0; }
  get silent() { return this.line === 'in' && now() - this.heard > 2500; }

  /** Called in every frame. Goes a little faster when there is too much in reserve, and a little slower when there is too little. */
  run() {
    const at = now(), real = Math.min(0.25, (at - this.then) / 1000), { ahead } = this;
    this.then = at;
    if (ahead > 90) { this.owed = 0; while (this.ahead > this.cushion && now() - at < 12 && this.tick()); return; }      // far behind: as fast as it goes, but the picture still moves
    this.owed += real * 60 * (1 + clamp((ahead - this.cushion) / 25, -0.12, 0.6));
    while (this.owed >= 1 && this.tick()) this.owed--;
    if (this.owed < 1) this.cushion = Math.max(3, this.cushion - real * (0.05 + this.cushion * 0.05)); else { this.owed = 0; this.dry ||= at; }
  }
  /** While nobody looks at this page there are no frames. Then it goes on as the beats come in, and only remembers what was important. */
  hurry() {
    while (this.tick());
    const { events } = this.round.match;
    events.splice(0, events.length, ...events.filter((e) => DEAR.includes(e.type)).slice(-20));
    this.owed = this.dry = 0;
  }
  /** One step. False when the host has not allowed it yet. */
  tick() {
    const { round, beats } = this, { match } = round;
    while (beats.length) {
      const [b] = beats;
      if (!b.begun) {      // first everything that happens at this moment: somebody comes or goes, and the orders of all players
        b.begun = true;
        for (const [side, mind, name] of b.l ?? []) round.lead(side, mind, name);
        for (const [side, list, n] of b.o ?? []) { const answer = round.try('obey', side, list); if (side === this.me && this.asked.has(n)) { const then = this.asked.get(n); this.asked.delete(n); then?.(answer); } }
      }
      if (match.tick < b.t && !match.over) { round.try('step'); return true; }
      if (b.s !== undefined && !match.over && b.s !== round.sum()) { this.astrays++; beats.length = 0; this.send({ astray: match.tick }); return false; }      // should never happen. If it does, the host sends the whole match again
      beats.shift();
    }
    return false;
  }
}

if (HOSTED) world.party = new Party();
if (HOSTED?.peek) globalThis.WORLD = world;      // only for tests, see .claude/workshop/friends.mjs
