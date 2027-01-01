// One match together with everybody who thinks for somebody: the rules (match.js), and the computer players (rival.js). When friends play together, every
// computer has its own copy of this and takes the same steps, so the only things that go over the net are the orders of the players. For that to work, nothing in
// here may depend on anything but the match itself: no clock, no mouse, and no chance that does not come from the dice of the match.
import { Match } from './match.js';
import { Rival } from './rival.js';
import { obey } from './orders.js';

export const BEAT = 1 / 60;      // seconds in one step, when friends play together. It has to be the same for everybody
const STATES = ['idle', 'build', 'go', 'work', 'back'], number = new Float64Array(1), halves = new Uint32Array(number.buffer);

export class Round {
  constructor(match, minds = []) { this.match = match; this.minds = minds; }
  /** A new match for friends: { seed, longer, waits, seats }, see match.js. The computer plays every seat that has a mind. */
  static begin(setup) { const m = new Match(setup); return new Round(m, m.in.filter((k) => m.seats[k - 1].mind).map((k) => new Rival(m, k, m.seats[k - 1].mind))); }

  /** One step. Every time another rival is the first to look at the map. */
  step(dt = BEAT) {
    const { minds, match } = this, n = match.tick % (minds.length || 1);
    match.fresh();
    for (let k = 0; k < minds.length; k++) minds[(n + k) % minds.length].step(dt);
    match.step(dt);
  }
  /** What a player wants. Gives back { why }, and '' means that it is done. */
  obey(side, order) { return obey(this.match, side, order); }
  /** With friends, a mistake in the rules must not end the evening. It is written down, and as it happens to everybody at the same moment, everybody goes on from the same place. */
  try(what, ...more) { try { return this[what](...more); } catch (e) { if (!this.broken) console.error('A mistake in the rules:', e); this.broken = true; return { why: 'That did not work' }; } }

  /**
   * Somebody has gone, or is back. 'keeper': the computer looks after the island until they return. The name of a temper: it plays on to win. '': a person plays again, and that is `name`.
   */
  lead(side, mind = '', name = '') {
    const { match: m } = this, s = m.sides[side], seat = m.seats[side - 1];
    if (!m.in.includes(side) || m.over) return;
    if (name) seat.name = name;
    m.fresh();
    this.minds = this.minds.filter((r) => r.side !== side);
    seat.away = !!mind;
    seat.mind = mind === 'keeper' ? '' : mind;
    m.humans = m.in.filter((k) => !m.seats[k - 1].mind);
    if (mind && mind !== 'keeper') for (const q of s.squads) q.hold = false;      // it plays on in its own way
    if (mind) this.minds.push(new Rival(m, side, mind)); else { s.skill.harvest = 1; s.agreed = false; if (s.mind) s.mind.war = 0; }
    m.tell('led', { side, mind });
    m.settle();
  }

  pack() { return JSON.stringify({ match: this.match.pack(), minds: this.minds.map((r) => r.pack()) }); }
  static unpack(text) { const { match, minds } = JSON.parse(text), m = Match.unpack(match); return new Round(m, minds.map((k) => Rival.unpack(m, k))); }

  /** One number that stands for everything on the map. If it is the same on two computers, the match is the same on both. */
  sum() {
    const { match: m } = this;
    let h = 17;
    const add = (...list) => { for (const n of list) { number[0] = n || 0; h = Math.imul(h ^ halves[0], 16777619); h = Math.imul(h ^ halves[1] ^ (h >>> 13), 16777619); } };
    add(m.tick, m.tide, m.phase === 'low', m.clock, m.rest, m.serial, m.dice.state, m.arrows.length, m.in.length, m.humans.length);
    for (const s of m.sides.slice(1)) {
      add(s.out, s.stock.food, s.stock.timber, s.stock.pearls, s.lore.length, s.coming.length, s.grudge[1], s.grudge[2], s.grudge[3]);
      for (const p of s.people) add(p.id, p.x, p.z, p.hp, STATES.indexOf(p.state), p.find, p.work, p.way.length, p.until);
      for (const q of s.squads) { add(q.id, q.x, q.z, q.post, q.way.length, q.hold ? 1 : 0, q.dug); for (const k of q.men) add(k.x, k.z, k.hp, k.cool); }
    }
    for (const c of m.crabs) for (const k of c.men) add(k.x, k.z, k.hp);
    for (const b of m.built) add(b.tile, b.side, b.hp, b.stage, b.cool, b.site?.left);
    for (const f of m.finds) add(f.id, f.tile, f.left);
    for (const i of m.isles) add(i.owner, i.hold);
    for (const r of this.minds) add(r.side, r.wait);
    return h >>> 0;
  }
}
