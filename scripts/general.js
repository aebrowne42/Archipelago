// How a rival leads its squads: it defends what it has, marches against somebody, takes little islands, and hunts.
// An army gathers on a little island close to its goal, looks how strong the others are, and then goes on together. So you can see it coming,
// and whoever is well defended is often left alone. Whom it goes for depends on its temper, which is in numbers.js, and on who has hurt it.
import { RAMS, TROOPS } from './numbers.js';
import { dugIn, offTheSeaFloor } from './fight.js';
import { hypot } from './exact.js';

const WORTH = { spears: 1, bows: 1.05, stilts: 1.15, crab: 2.1 };
/** How strong a squad is: 1 for a complete one. */
export const powerOf = (q) => q.men.reduce((sum, m) => sum + m.hp / TROOPS[q.kind].hp, 0) / (q.side ? 5 : 1) * WORTH[q.kind];
export const total = (list) => list.reduce((sum, q) => sum + powerOf(q), 0);
const close = (list, at, far) => list.filter((q) => hypot(q.x - at.x, q.z - at.z) < far);

export class General {
  constructor(match, side, plan) { Object.assign(this, { match, side, plan, war: null, tide: 0, whim: [0, 0, 0, 0] }); }
  get me() { return this.match.sides[this.side]; }
  get hall() { return this.match.halls[this.side]; }
  /** The squads of all others, but not of somebody who stands on our side for now. */
  get enemies() { const { match: m, side } = this; return m.others(side).filter((s) => !m.truce(s, side)).flatMap((s) => m.sides[s].squads); }
  army(side) { return total(this.match.sides[side].squads); }
  /** The strongest of the others: that is who it has to be careful of. */
  get strongest() { return Math.max(0, ...this.match.others(this.side).map((s) => this.army(s))); }
  /** Does it take from others what they have? If not, it only strikes back. */
  get bold() { return this.plan.envy + this.plan.greed > 0; }
  get light() { return (s) => this.match.houses(s, 'light')[0]; }
  /** When could this squad be where? */
  reach(q) { return this.match.spread(this.side, q.tile, { speed: TROOPS[q.kind].speed, wade: TROOPS[q.kind].wade, people: false }); }
  order(q, goal) { this.match.order(this.side, q.id, goal); }

  /** The sea is back: a new beginning. */
  begin() {
    const { match: m } = this;
    Object.assign(this, { tide: m.tide, war: null, tired: false, whim: this.whim.map(() => m.dice() * 0.6) });
    this.me.mind.war = 0;
    this.station();
  }

  lead() {
    const { match: m, side } = this, { grid } = m;
    this.homes = m.houses(side).filter((h) => m.isle[h.tile] === side - 1);
    this.nearHome = (q) => this.homes.some((h) => grid.steps(h.tile, q.tile) <= 4);
    const free = this.ready(), peace = this.defend(free);
    if (m.phase === 'high') return this.goOn(free);
    this.march(free, peace);
    if (this.guard) { for (const q of free) if (!q.way.length && grid.steps(q.tile, this.light(side).tile) > 2) this.order(q, { tile: this.light(side).tile }); return; }
    this.expand(free);
    this.roam(free);
  }

  /** Who can get an order now? Not those who have to leave the sea floor, and not those who are in the middle of a good fight. */
  ready() {
    const { match: m, side, me, plan, war } = this, foes = [...this.enemies, ...m.crabs], free = [];
    for (const q of [...me.squads]) {
      q.call = m.lastCalls(side, { speed: TROOPS[q.kind].speed, wade: TROOPS[q.kind].wade, people: false });
      if (m.phase === 'low' && m.height[q.tile] < 0 && q.call[q.tile] - m.clock < plan.care * 0.7) { offTheSeaFloor(m, q); q.done = true; continue; }
      if (q.hold || (q.done && m.rising)) continue;                                              // fortified by a person for whom the computer only fills in: it stays
      q.done = false;
      if (q.busy <= 0) { free.push(q); continue; }
      if (q.flee || war?.army.includes(q.id) || this.nearHome(q)) continue;                    // an army decides together, see campaign()
      if (total(close(me.squads, q, 6)) < total(close(foes, q, 6)) * 0.62) this.order(q, { tile: this.hall });
    }
    return free;
  }

  /** Is somebody at the door? Then everybody who is needed comes home. True when all is quiet. */
  defend(free) {
    const { match: m, side, me, enemies } = this, { grid } = m, there = enemies.filter(this.nearHome), might = total(there), coming = total(enemies.filter((q) => grid.steps(q.tile, this.hall) <= 9));
    const alarm = might > 0.8;
    if (alarm !== me.bell && (alarm || !m.rising)) m.ring(side, alarm);                          // people into the Hall, or back to work
    if (might < 0.3 && coming < 1.6) return true;
    const near = (q) => grid.steps(q.tile, there[0]?.tile ?? this.hall), called = [];
    free.sort((a, b) => near(a) - near(b));
    while (free.length && total(called) < Math.max(might, coming) * 1.3) called.push(free.shift());
    const strong = total(called.filter((q) => near(q) < 9)) + 1 > might * 0.7;                   // too weak to go out? Then they stay at the Hall, which helps them
    for (const q of called) {
      const [foe] = there.sort((a, b) => grid.steps(a.tile, q.tile) - grid.steps(b.tile, q.tile));
      if (foe && strong) this.order(q, { squad: foe.id });
      else if (grid.steps(q.tile, this.hall) > 3 && q.goal?.tile !== this.hall) this.order(q, { tile: this.hall });
    }
    return false;
  }

  /** High tide: nobody can cross. But whoever has landed on somebody's home goes on, for there is no way back. */
  goOn(free) {
    const { match: m, side } = this, { grid } = m;
    for (const q of free) {
      const who = m.isles[m.isle[q.tile]]?.home ?? 0;
      if (!who || who === side || m.sides[who].out || m.truce(who, side) || q.way.length) continue;
      const [h] = m.houses(who).filter((h) => m.isle[h.tile] === who - 1).sort((a, b) => grid.steps(a.tile, q.tile) - grid.steps(b.tile, q.tile));
      this.order(q, { house: this.army(side) > this.army(who) + this.walls(who) ? m.halls[who] : h.tile });
    }
  }
  /** Is somebody on its home island, or is it on somebody else's? Then the fight goes on, however high the sea is. */
  landed() { const { match: m, side } = this; return m.in.some((s) => m.sides[s].squads.some((q) => { const n = m.isle[q.tile]; return n >= 0 && n < 3 && n !== s - 1 && !m.sides[n + 1].out && (s === side || n === side - 1); })); }

  // ---------------------------------------------------------------- war

  march(free, peace) {
    const { match: m, side, me, plan, light } = this, { sea, clock } = m, now = this.war?.must && m.lit(this.war.side) ? this.war.side : 0;
    // If several lighthouses shine, the one with the least damage would win. If there is no difference: the one with the weakest guard
    const whole = (s) => Math.round(light(s).hp / light(s).max * 10), guard = (s) => this.army(s) + this.walls(s) + this.whim[s], shining = now || m.others(side).filter((s) => m.lit(s)).sort((a, b) => whole(b) - whole(a) || guard(a) - guard(b))[0];
    // Its own lighthouse shines: then everybody stays there. If somebody else's shines too, the stronger one attacks
    this.guard = m.lit(side) && (!shining || this.army(side) <= this.army(shining));
    const must = shining && !this.guard && (this.bold || me.grudge[shining] > 1.5) ? shining : 0;      // whoever wants peace only helps against somebody who has hurt them badly
    if (this.war && (this.guard || (must && this.war.side !== must))) this.war = null;
    if (!this.war && !this.guard && sea.kind !== 'small' && (must || (peace && clock < sea.seconds * 0.5))) this.declare(must || this.choose(free), free, !!must);
    if (this.war) this.campaign(free);
    me.mind.war = this.war?.side ?? 0;
  }

  /** Whom to go for: whoever has hurt it, whoever is ahead, or whoever is weak. 0: nobody, for there is no reason, or it is not strong enough. */
  choose(free) {
    const { match: m, side, me, plan } = this, { clock } = m, others = m.others(side), us = total(free) - (free.length > 2 ? 0.8 : 0), first = Math.max(...others.map((s) => m.wealth(s)));
    if (m.tide < 3) return 0;
    let best = 0, most = 1;
    for (const s of others) {
      const odds = us / (this.army(s) * (clock < 20 ? 0.5 : 0.8) + this.walls(s)), busy = others.some((k) => k !== s && m.sides[k].mind?.war === s);      // about half of them will be somewhere else. Is a third one at their throat already?
      const v = plan.grudge * me.grudge[s] + (m.wealth(s) === first ? plan.envy : 0) + plan.greed * Math.min(2, odds) + this.whim[s] - (busy ? 1.2 : 0);
      if (odds > (this.tired ? Math.max(2, plan.war) : plan.war) && v > most) { most = v; best = s; }
    }
    return best;
  }
  /** How hard it is to get into a place, compared with squads. */
  walls(s) { const { match: m } = this; return 0.6 + m.sides[s].people.length * 0.04 + m.ready(s, 'tower').length * 0.5; }

  /** Would these squads tear down the Hall before too many of them have fallen? */
  canTake(s, army, seen) {
    const { match: m } = this, hurt = army.reduce((sum, q) => sum + q.men.length * TROOPS[q.kind].damage * TROOPS[q.kind].siege / TROOPS[q.kind].every, 0) * (m.knows(this.side, 'rams') ? RAMS : 1), seconds = m.house[m.halls[s]].hp / Math.max(hurt, 1) + 6;
    const lost = seconds * (this.walls(s) - 0.4) * 0.06;                                         // the Hall and a tower take a squad in about fifteen seconds
    return total(army) > (seen + lost) * 1.15;
  }

  /** Who goes along, and where do they meet? */
  declare(s, free, must) {
    if (!s) return;
    const { match: m, side } = this, goal = must ? this.light(s).tile : this.target(s, this.hall), point = this.meeting(s, goal), when = new Map(free.map((q) => [q, this.reach(q).at[point]]));
    const army = free.filter((q) => when.get(q) < m.sea.seconds * 0.6).sort((a, b) => when.get(a) - when.get(b));
    if (!must && army.length > 2) army.pop();                                                   // somebody stays at home
    if (!army.length || (!must && total(army) < 1.5)) return;
    this.war = { side: s, goal, point, must, army: army.map((q) => q.id), pace: m.paceOf(army), go: false };
    m.tell('march', { side, against: s, tile: point, light: !!must });
  }

  /** The army of a war: does it wait, go on, or go home? */
  campaign(free) {
    const { match: m, side, me, plan, war, enemies } = this, { grid, clock, sea } = m, army = me.squads.filter((q) => war.army.includes(q.id)), ready = army.filter((q) => free.includes(q) && !q.flee);
    for (const q of ready) free.splice(free.indexOf(q), 1);
    if (!army.length || m.sides[war.side].out || (war.must && !m.lit(war.side))) return this.goHome(army);
    const [head] = [...army].sort((a, b) => grid.steps(a.tile, war.goal) - grid.steps(b.tile, war.goal)), ours = total(close(army, head, 9));
    if (m.house[war.goal]?.side !== war.side) war.goal = this.target(war.side, head.tile);
    const seen = total(enemies.filter((q) => q.side === war.side && grid.steps(q.tile, war.goal) <= 6)), hall = m.halls[war.side];
    if (!war.go) {
      const there = army.filter((q) => grid.steps(q.tile, war.point) <= 2);
      if (there.length) war.since ??= clock;
      const enough = total(there) >= total(army) * 0.8 || clock - (war.since ?? clock) > 12;
      // Now they can see what they are up against, and wait for a good moment. If it does not come, they do something else
      war.go = enough && (!!war.must || total(there) > (seen + this.walls(war.side)) * Math.max(0.9, plan.war * 0.75));
      if (!war.go && clock > sea.seconds * 0.5) return this.goHome(army, false);
    } else if (!war.must) {
      const theirs = total(close(enemies, head, 8)) + (grid.steps(head.tile, hall) <= 4 ? this.walls(war.side) : 0), home = m.lastCalls(side, { speed: war.pace.speed, wade: war.pace.wade, people: false, home: true });
      if (ours < theirs * 0.6) return this.goHome(army);
      // Strong enough for the Hall? Then they stay, however high the sea is. First the towers that shoot at them, though
      const siege = this.canTake(war.side, close(army, head, 9), seen);
      if (siege) war.goal = m.ready(war.side, 'tower').find((h) => grid.steps(h.tile, hall) <= 3 || grid.steps(h.tile, head.tile) <= 3)?.tile ?? hall;
      else if (war.goal === hall) war.goal = this.target(war.side, head.tile);
      if (!siege && army.some((q) => home[q.tile] - clock < plan.care * 0.5 + 3)) return this.goHome(army);
    }
    const goal = war.go ? { house: war.goal } : { tile: war.point }, on = (q) => q.goal && (war.go ? q.goal.house === war.goal : grid.steps(q.goal.tile ?? -1, war.point) <= 2);
    const go = ready.filter((q) => !on(q) && (war.go || grid.steps(q.tile, war.point) > 2));
    for (const q of go) this.order(q, { ...goal, pace: war.pace });
  }
  goHome(army, walk = true) {
    this.war = null; this.tired = true;
    if (walk && army.length) { const pace = this.match.paceOf(army); for (const q of army) this.order(q, { tile: this.hall, pace }); }
  }

  /** What to tear down first: something of worth on their island that the Hall does not guard well, not too far from where the army is. */
  target(s, from) {
    const { match: m } = this, { grid } = m, hall = m.halls[s], worth = (h) => (h.type === 'light' ? 3 : h.type === 'yard' || h.type === 'cottage' ? 1 : 0.5) + Math.min(4, grid.steps(h.tile, hall)) * 0.8 - grid.steps(h.tile, from) * 0.4;
    return m.houses(s).filter((h) => h.type !== 'hall' && m.isle[h.tile] === s - 1).sort((a, b) => worth(b) - worth(a))[0]?.tile ?? hall;
  }
  /** Where the squads wait for each other before the attack: the little island closest to the goal that does not belong to whom they attack. */
  meeting(s, goal) {
    const { grid, isles } = this.match, far = (k) => grid.steps(k.middle, goal) + grid.steps(k.middle, this.hall) * 0.6;
    return isles.filter((k) => !k.home && k.owner !== s).sort((a, b) => far(a) - far(b))[0]?.middle ?? isles.at(-1).middle;
  }

  // ---------------------------------------------------------------- and what the others do meanwhile

  /** Little islands that are nobody's, or badly guarded. The closest ones first. Whoever is not bold takes nothing away from anybody, unless they began. */
  expand(free) {
    const { match: m, side, me, enemies, bold } = this, { grid, clock } = m, shy = this.army(side) < this.strongest * 0.75;      // the weaker one stays close to home
    const far = m.isles.map((k) => grid.steps(k.middle, this.hall) + m.dice() * 0.9);              // if two are equally close, chance decides
    for (const [n, isle] of [...m.isles.entries()].sort((a, b) => far[a[0]] - far[b[0]])) {
      if (!free.length) break;
      if (isle.owner === side || m.truce(isle.owner, side) || (isle.home && !m.sides[isle.home].out) || (isle.owner && !bold && me.grudge[isle.owner] < 1)) continue;
      if (shy && m.others(side).some((s) => grid.steps(isle.middle, this.hall) > grid.steps(isle.middle, m.halls[s]))) continue;
      if (me.squads.some((q) => (q.goal?.tile !== undefined && m.isle[q.goal.tile] === n) || m.isle[q.tile] === n)) continue;
      const near = [...enemies, ...m.crabs].filter((q) => grid.steps(q.tile, isle.middle) <= 5), guards = total(near) + total(near.filter((q) => dugIn(m, q))) * 0.5;      // whoever is fortified counts half as much again
      let best = null, soon = Infinity;
      for (const q of free) { const at = this.reach(q).at[isle.middle]; if (at < soon && powerOf(q) > guards * 1.15) { soon = at; best = q; } }
      if (best && soon + 7 < m.sea.seconds && soon - clock < 60) { this.order(best, { tile: isle.middle }); free.splice(free.indexOf(best), 1); }
    }
  }

  /** The rest keeps an eye on the people who are farthest out, hunts crabs, or the people of the others. */
  roam(free) {
    const { match: m, side, me, plan, enemies } = this, { grid, clock } = m;
    for (const q of free) {
      if (q.way.length) continue;
      const { call } = q, near = (x) => grid.steps(q.tile, x);
      if (q.kind === 'stilts' && !plan.spares) {
        const prey = m.others(side).filter((s) => !m.truce(s, side)).flatMap((s) => m.sides[s].people).filter((p) => m.height[p.tile] < 0 && near(p.tile) < 14 && !enemies.some((e) => hypot(e.x - p.x, e.z - p.z) < 4) && call[p.tile] - clock > plan.care + near(p.tile) * 0.9).sort((a, b) => near(a.tile) - near(b.tile))[0];
        if (prey) { this.order(q, { tile: prey.tile }); continue; }
      }
      const crab = m.crabs.find((c) => powerOf(q) > 0.8 && near(c.tile) < 9 && call[c.tile] - clock > plan.care + 14 && !me.squads.some((k) => k !== q && k.goal?.squad === c.id));
      if (crab) { this.order(q, { squad: crab.id }); continue; }
      const out = me.people.filter((p) => m.height[p.tile] < 0 && grid.steps(p.tile, this.hall) > 4 && call[p.tile] - clock > plan.care + 6).sort((a, b) => grid.steps(b.tile, this.hall) - grid.steps(a.tile, this.hall))[0];
      if (out && near(out.tile) > 3) this.order(q, { tile: out.tile });
    }
  }

  /** At high tide the squads that are home wait at the shores that look at the others. */
  station() {
    const { match: m, side } = this, { grid } = m, others = m.others(side), free = new Set(m.isles[side - 1].tiles.filter((i) => !m.house[i]));
    this.me.squads.filter((q) => m.isle[q.tile] === side - 1 && !q.busy && !q.hold).forEach((q, k) => {
      const to = m.halls[others[k % others.length]], [spot] = [...free].sort((a, b) => grid.steps(a, to) - grid.steps(b, to));
      free.delete(spot);
      if (spot !== undefined && spot !== q.tile) this.order(q, { tile: spot });
    });
  }
}
