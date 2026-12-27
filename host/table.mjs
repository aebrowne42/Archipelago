// A match that friends play, as it runs on the computer of the host. This is the only place where a clock is read: from here all the others hear how far the time may go.
// About thirty times a second there is a beat: { t } is the step up to which everybody may go, { o } are orders of players and { l } people who come and go, both to be done before
// the first of these steps, and { s } is a number that has to be the same on every computer (see sum() in round.js).
import { Round } from '../scripts/round.js';

// Seconds. When somebody loses the connection, the time stands still for them: so long every time, and so long in the whole match. After that the computer looks after their island until
// they are back. After `soon` the others can decide to go on without them
export const PATIENCE = { each: 45, all: 150, soon: 3 };
const STEPS = 60, CHECK = 60;        // steps in a second (BEAT in round.js), and how many there are between two numbers for comparing
const LOST = 0.25;                   // seconds. When this computer was busy for longer than that, the rest of the time is simply lost
const seconds = () => performance.now() / 1000;

export class Table {
  /** `send(side, what)` reaches one player. `news(event)` hears what happens in the match. */
  constructor(round, { send, news = () => {} }) {
    Object.assign(this, { round, send, news, orders: [], leads: [], owed: 0, last: seconds(), checked: 0, halt: '', said: 'null', speed: 1 });      // speed: only tests change it
    // Everybody who plays, by side. here: they have the match on their screen. kept: the computer plays for them right now. patience: seconds that are left for waiting. since: how long they have been missing
    this.people = new Map();
  }
  get match() { return this.round.match; }

  // ---------------------------------------------------------------- who is there

  /** Somebody plays from the beginning on. */
  seat(side, name) { this.people.set(side, { name, here: false, kept: false, patience: PATIENCE.all, since: 0 }); }
  /** Does the computer play this island for good, so that somebody could take it over? */
  free(side) { return this.match.in.includes(side) && !this.match.over && !this.people.has(side); }
  /** Somebody new takes over an island. The computer goes on playing it until they are there. */
  enter(side, name) { this.people.set(side, { name, here: false, kept: true, patience: PATIENCE.all, since: 0 }); }

  /** Sends the whole match as it is right now. From then on the beats are enough. */
  show(side) { const p = this.people.get(side); if (!p) return; p.hears = true; p.here = false; this.send(side, { state: this.round.pack(), me: side, halt: this.halt, waiting: this.waiting }); }
  /** They have it on their screen. */
  here(side) {
    const p = this.people.get(side);
    if (!p?.hears || p.here) return;
    p.here = true; p.since = 0;
    if (p.kept) { p.kept = false; this.leads.push([side, '', p.name]); }
  }
  /** The connection is gone. */
  lost(side) { const p = this.people.get(side); if (p) p.here = p.hears = false; }
  /** They have left, and will not be back. */
  left(side, mind = 'fair') { if (this.people.delete(side) && this.match.in.includes(side)) this.leads.push([side, mind]); }

  /** For whom does the time stand still? */
  missing() { return [...this.people].filter(([side, p]) => !p.here && !p.kept && this.match.in.includes(side)); }
  /** They have waited long enough, or the others do not want to wait any longer. */
  onward(force = false) { for (const [side, p] of this.missing()) if (force || p.since >= PATIENCE.soon) { p.kept = true; p.since = 0; this.leads.push([side, 'keeper']); } }
  wait(past) {
    for (const [side, p] of this.missing()) { p.since += past; p.patience -= past; if (p.since >= PATIENCE.each || p.patience <= 0) { p.kept = true; p.since = 0; this.leads.push([side, 'keeper']); } }
    const names = this.missing().map(([, p]) => p.name), left = Math.ceil(Math.min(...this.missing().map(([, p]) => Math.min(PATIENCE.each - p.since, p.patience)), 999));
    this.waiting = names.length ? { names, left } : null;
    const say = JSON.stringify(this.waiting);
    if (say !== this.said) { this.said = say; this.all({ waiting: this.waiting }); }
    return names.length > 0;
  }

  // ---------------------------------------------------------------- the time

  all(what) { const text = JSON.stringify(what); for (const [side, p] of this.people) if (p.hears) this.send(side, text); }
  order(side, list, n) { if (this.people.get(side)?.here && this.orders.length < 300) this.orders.push([side, list, n]); }
  /** Somebody stops the time for everybody, or lets it go on. */
  stop(name) { if (this.halt === name) return; this.halt = name; this.all({ halt: name }); }

  beat() {
    const { round, match } = this, at = seconds(), past = Math.min(LOST, at - this.last);
    this.last = at;
    if (match.over || ![...this.people.values()].some((p) => p.here)) return;      // when nobody is there, the match waits for them
    if (this.wait(past) || this.halt) return;
    this.owed += past * STEPS * this.speed;
    let steps = Math.floor(this.owed);
    this.owed -= steps;
    const { leads, orders } = this, beat = {};
    if (!steps && !leads.length && !orders.length) return;
    this.leads = []; this.orders = [];
    if (leads.length) { beat.l = leads; for (const [side, mind, name] of leads) round.lead(side, mind, name); }
    if (orders.length) { beat.o = orders; for (const [side, list] of orders) round.try('obey', side, list); }
    while (steps-- > 0 && !match.over) round.try('step');
    beat.t = match.tick;
    if (match.tick >= this.checked + CHECK && !match.over) { this.checked = match.tick; beat.s = round.sum(); }
    this.all(beat);
    for (const e of match.events.splice(0)) this.news(e);
  }
}
