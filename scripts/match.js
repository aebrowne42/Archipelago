// One match: what is where, who owns what, and everything a player may do. No pictures in here, so the computer can also play it by itself.
// Every island has a number, its side: 1, 2 or 3, and 0 is nobody. When you play alone, side 1 is you, and the computer plays the others. When friends
// play together, every one of them has a side. The sea goes on by itself: in the phase 'high', `rest` counts down until it falls. In the phase 'low', `clock` counts up until it is back.
import { makeLand } from './land.js';
import { makeDice, within } from './hex.js';
import { spread, wayTo, lastCalls } from './paths.js';
import { SIZES, moonAt, makeTide, highSeconds, seaLevel, dryTimes } from './tide.js';
import { BUILDINGS, CHARACTERS, CRABS, DRIFT, DRILL, FINDS, FORGIVE, GIFTS, HALL, LAID, LORE, LORE_PRICE, MEND, MOON_COSTS, MOST_SQUADS, OFFERS, OMENS, PEOPLE, RIVALS, SEE_DOWN, SHIP, SIEGE, SPOILS, SQUAD, TROOPS, WADE, WET, WOOD_FELLED } from './numbers.js';
import { stepPeople, sendPerson, callBack, homeward, partyOf } from './people.js';
import { stepSquads, orderSquad, newSquad, offTheSeaFloor, placeFor, walking } from './fight.js';
import { cos, hypot, sin } from './exact.js';

const GOODS = ['food', 'timber', 'pearls'];
class Fighter {
  constructor(man, squad) { this.man = man; this.squad = squad; this.side = squad.side; this.gone = false; }
  get x() { return this.man.x; }
  get z() { return this.man.z; }
  /** Is he still alive and in his squad? */
  get there() { return !this.gone && this.man.hp > 0 && this.squad.men.includes(this.man); }
}
export const isLand = (kind) => kind === 'grass' || kind === 'wood' || kind === 'hill';
/** Is a building finished? A lighthouse counts as soon as its first stage stands. */
export const isReady = (h) => !h.site || h.stage > 0;

export class Match {
  /**
   * `rivals`: who lives on the other two islands. `longer`: everything takes so much longer, for whoever wants more time. `waits`: the sea stays
   * high until everybody agrees that it may fall. `you`: your side, or 0 when the computer plays all three.
   * `seats` is for friends who play together. For each of the three islands: { who, mind }. `who` is a character from numbers.js, or '' when nobody lives there. `mind` is the
   * temper with which the computer plays it, or '' when a person does.
   */
  constructor({ seed = 1, rivals = ['gentle', 'fair'], longer = 1, waits = false, you = 1, seats = null } = {}) {
    const alone = !seats;
    seats = alone ? [{ who: 'you', mind: '' }, ...rivals.map((k) => ({ who: k, mind: k }))] : seats.map((s) => ({ ...s }));
    Object.assign(this, makeLand(seed), { seed, rivals, waits, you, seats, comfort: longer, longer: longer * Math.max(...seats.map((s) => RIVALS[s.mind]?.seconds ?? 1)), phase: 'high', tide: 0, clock: 0, rest: 0, calm: 0, stretch: 1, offers: [], cargo: [], shipIn: 0, serial: 1, tick: 0, events: [], over: null, moons: {} });
    this.in = [1, 2, 3].filter((k) => seats[k - 1].who);       // the sides that are still there
    this.humans = alone ? (you ? [you] : []) : this.in.filter((k) => !seats[k - 1].mind);      // and those that people play
    this.dice = makeDice(seed * 7 + 5);
    const n = this.grid.count;
    this.owner = new Uint8Array(n);
    this.house = new Array(n).fill(null); this.built = [];      // by hex, and the same buildings as a short list. Changed only in put()
    this.dikes = [];
    this.finds = [];
    this.arrows = [];
    this.crabs = [];
    this.isles.forEach((isle) => { isle.owner = this.in.includes(isle.home) ? isle.home : 0; isle.hold = 0; isle.by = 0; for (const t of isle.tiles) this.owner[t] = isle.owner; });
    this.sides = [null];
    for (const id of [1, 2, 3]) this.sides.push(this.newSide(id));
    if (!alone) for (const k of this.humans) { const { knows, brings } = CHARACTERS[seats[k - 1].who]; this.teach(k, knows, true); for (const good in brings) this.sides[k].stock[good] += brings[good]; }      // every character knows one lesson from the beginning, and some bring a little more
    if (seats.some((s) => RIVALS[s.mind]?.helps)) for (const k of alone ? [1] : this.humans) this.sides[k].skill.helped = true;   // with the gentle rival around, your people watch the sea themselves
    this.nextTide();
  }
  /** Everybody else who is still there. First the next one around the board, so that nobody is always the first to be looked at. */
  others(side) { return [side % 3 + 1, (side + 1) % 3 + 1].filter((k) => this.in.includes(k)); }
  /** All sides, and every time somebody else comes first: whoever is always first has a small advantage. */
  turns() { const n = this.tick % this.in.length; return [...this.in.slice(n), ...this.in.slice(0, n)]; }

  newSide(id) {
    // coming: who has been called and is not there yet. orders: what can still be taken back. took: what they chose from the ship.
    // guests and tents: room that the ship brought along. favour: lessons that cost nothing. grudge: how angry they are with each of the others. born: lessons they knew from the beginning.
    // agreed: has nothing left to do, so the sea may fall. out: the tide in which their Hall fell, and -1 where nobody has ever lived. tally: what is told at the end.
    const lived = this.in.includes(id), side = { id, out: lived ? 0 : -1, born: 0, agreed: false, tally: { food: 0, timber: 0, pearls: 0, swept: 0, beaten: 0, torn: 0 }, grudge: [0, 0, 0, 0], stock: { ...PEOPLE.start }, lore: [], people: [], squads: [], coming: [], orders: [], took: '', guests: 0, tents: 0, favour: 0, bell: false, moved: false, staged: false, lost: 0, brought: { food: 0, timber: 0, pearls: 0 }, got: null, skill: { harvest: 1 } };
    if (!lived) return side;
    const hall = this.halls[id];
    this.put(hall, { type: 'hall', side: id, tile: hall, hp: BUILDINGS.hall.hp, max: BUILDINGS.hall.hp, cool: 0 });
    for (let i = 0; i < PEOPLE.first; i++) side.people.push(this.newPerson(id));
    side.squads.push(newSquad(this, id, 'spears', placeFor(this, id, hall)));
    return side;
  }
  newPerson(side) {
    const hall = this.halls[side], spot = this.dice.pick(this.grid.near[hall].filter((i) => this.owner[i] === side)) ?? hall, a = this.dice() * 6.28, r = 0.15 + this.dice() * 0.3;
    return { id: this.serial++, side, x: this.grid.x[spot] + cos(a) * r, z: this.grid.z[spot] + sin(a) * r, ox: cos(a) * r, oz: sin(a) * r, tile: spot, state: 'idle', find: 0, load: null, way: [], work: 0, hp: PEOPLE.hp, face: a };
  }

  /** Something has happened. The screen and the sounds want to know, and the last page counts some of it. */
  tell(type, more = {}) {
    this.events.push({ type, ...more });
    const mine = this.sides?.[more.side]?.tally, by = this.sides?.[more.by]?.tally;
    if (type === 'brought') mine[more.good] += more.amount;
    if (type === 'swept' && more.person) mine.swept++;
    if (type === 'broken' && by) by.beaten++;
    if (type === 'ruined' && by) by.torn++;
  }
  /** Does a person play this side? */
  human(side) { return this.humans.includes(side); }

  // ---------------------------------------------------------------- the sea

  /** The coming tide at high tide, the one that runs at low tide. */
  get sea() { return this.seaNow ??= this.tideOf(this.tide); }
  tideOf(n) {
    const open = n > this.tide || (n === this.tide && this.phase === 'high');                    // a tide that is running does not change any more
    const lit = open && this.sides?.some((s) => s && this.lit(s.id));                           // a shining lighthouse draws the sea back as far as it goes
    return makeTide(n, lit ? 'great' : this.moons[n] ?? moonAt(n), this.longer * (n === this.tide ? this.stretch : 1));
  }
  get rising() { return this.phase === 'low' && this.clock > this.sea.seconds / 2; }
  /** Seconds until the sea falls, or until it is back. */
  get left() { return this.phase === 'low' ? this.sea.seconds - this.clock : this.rest; }
  get level() { return this.phase === 'low' ? seaLevel(this.sea, this.clock) : 0; }
  /** Can somebody walk there now who can wade this deep? */
  dry(i, wade = WADE.feet) { return this.kind[i] !== 'rock' && this.level <= this.height[i] + wade; }
  depthAt(i) { return this.level - this.height[i]; }

  /** Opening and closing time of every hex, for somebody who can wade this deep. */
  times(wade) {
    this.timesFor ??= new Map();
    if (!this.timesFor.has(wade)) {
      const { sea } = this, open = new Float64Array(this.grid.count), close = new Float64Array(this.grid.count);
      for (let i = 0; i < open.length; i++) [open[i], close[i]] = dryTimes(sea, this.height[i] + wade);
      this.timesFor.set(wade, { open, close });
    }
    return this.timesFor.get(wade);
  }
  forget() { this.seaNow = this.timesFor = this.callsFor = this.asked = this.water = null; }   // after a dike, or when the coming tide has changed

  wadeOf(side) { return this.knows(side, 'boots') ? WADE.boots : WADE.feet; }

  /** Whoever can wade gets along slowly in deep water: when is a hex no longer deep, when is it deep again, and how slow are they? */
  wet(wade, people) { return wade > 0.1 ? { ...this.times(people ? 0.1 : Math.max(0.1, wade * 0.8)), pace: WET } : null; }

  /** Hexes that somebody never walks through (true), or only when there is no better way (a number). */
  shut(side, people = false) {
    return (i) => this.kind[i] === 'rock' || (people && this.owner[i] && this.owner[i] !== side) || (this.house[i] ? 2.2 : 1);
  }
  /** The time on the clock of the low tide. While the sea is still high, it is below zero. */
  get now() { return this.phase === 'low' ? this.clock : -this.rest; }
  /** Where could somebody be, and when? */
  spread(side, from, { speed = PEOPLE.speed, wade = this.wadeOf(side), people = true, goal = -1 } = {}) {
    const { now } = this, name = `${side} ${from} ${speed} ${wade} ${people}`;
    if (this.askedAt !== now || !this.asked) { this.askedAt = now; this.asked = new Map(); }      // the same question in the same moment has the same answer
    const known = this.asked.get(name);
    if (known) return known;
    const answer = spread(this.grid, this.times(wade), from, now, speed, this.shut(side, people), goal, this.wet(wade, people));
    if (goal < 0) this.asked.set(name, answer);
    return answer;
  }
  way(side, from, goal, options) { return wayTo(this.spread(side, from, { ...options, goal }), goal); }
  /** The same for somebody with a boat, at high tide: over land on foot, over water by rowing. In seconds from now. */
  sail(side, from, goal = -1) {
    if (!this.water) { const all = (v) => new Float64Array(this.grid.count).fill(v), sea = Float64Array.from(this.kind, (k) => (k === 'sea' ? Infinity : -Infinity)); this.water = { times: { open: all(-Infinity), close: all(Infinity) }, wet: { open: sea, close: all(Infinity), pace: PEOPLE.row / PEOPLE.speed } }; }
    return spread(this.grid, this.water.times, from, 0, PEOPLE.speed, this.shut(side, true), goal, this.water.wet);
  }

  /** For every hex: the last second at which you can leave there and still get home dry. Squads are content with any land, unless `home` is asked for. */
  lastCalls(side, { speed = PEOPLE.speed, wade = this.wadeOf(side), people = true, home = people } = {}) {
    const name = `${side} ${speed} ${wade} ${people} ${home}`;
    this.callsFor ??= new Map();
    if (!this.callsFor.has(name)) this.callsFor.set(name, lastCalls(this.grid, this.times(wade), (i) => this.height[i] >= 0 && this.kind[i] !== 'rock' && (!home || !this.owner[i] || this.owner[i] === side), speed, this.shut(side, people), this.wet(wade, people)));
    return this.callsFor.get(name);
  }

  // ---------------------------------------------------------------- what a player has

  knows(side, lore) { return this.sides[side].lore.includes(lore); }
  /** Buildings, also those that are not finished. ready(): only the finished ones. sites(): only the others. */
  houses(side, type = null) { return this.built.filter((h) => h.side === side && (!type || h.type === type)); }
  ready(side, type = null) { return this.houses(side, type).filter(isReady); }
  sites(side) { return this.built.filter((h) => h.site && h.side === side); }
  /** A new building on this hex, or nothing any more. People walk around houses, so all ways home have to be worked out again. */
  put(tile, house) { this.house[tile] = house; this.built = this.house.filter(Boolean); this.callsFor = null; }
  has(side, cost) { return GOODS.every((g) => this.sides[side].stock[g] >= (cost[g] ?? 0)); }
  pay(side, cost) { for (const g of GOODS) this.sides[side].stock[g] -= cost[g] ?? 0; }
  gain(side, good, amount) { this.sides[side].stock[good] += amount; }

  lit(side) { return this.built.some((h) => h.side === side && h.type === 'light' && h.stage === 3); }
  room(side) { return PEOPLE.room + this.sides[side].guests + this.ready(side, 'cottage').length * BUILDINGS.cottage.room; }
  squadRoom(side) { return Math.min(MOST_SQUADS, HALL.squads + this.sides[side].tents + this.ready(side, 'yard').length * BUILDINGS.yard.squads); }
  /** Everybody, also those who are on their way. */
  peopleSoon(side) { const s = this.sides[side]; return s.people.length + s.coming.filter((k) => k.what === 'folk').length; }
  squadsSoon(side) { const s = this.sides[side]; return s.squads.length + s.coming.filter((k) => k.what !== 'folk').length; }

  price(side, type) {
    const plan = BUILDINGS[type], have = this.houses(side, type), cost = { ...(plan.stages ? plan.stages[Math.min(2, have[0]?.stage ?? 0)] : plan.cost) };
    if (plan.dearer) cost.timber += plan.dearer * have.length;
    if (this.knows(side, 'joinery')) for (const g in cost) cost[g] = Math.ceil(cost[g] * 0.75);
    return cost;
  }

  /** Empty when it may be built there, otherwise why not. Without a hex: could it be built at all? */
  mayBuild(side, type, i = null) {
    const s = this.sides[side];
    if (type === 'light') {
      const light = this.houses(side, 'light')[0];
      if (light?.stage === 3) return 'It is finished';
      if (light?.site) return 'They are still building it';
      if (s.staged) return 'One stage in every tide';
      if (light && i !== null && i !== light.tile) return 'It already stands somewhere else';
    }
    if (type === 'shrine' && this.houses(side, 'shrine').length) return 'One is enough';
    if (!this.has(side, this.price(side, type))) return 'Not enough';
    if (i === null) return '';
    if (type === 'dike') {
      if (this.kind[i] !== 'sea') return 'This is land already';
      if (this.house[i]) return 'They are building it already';
      if (this.height[i] < -1.5) return 'Too deep for a dike';
      return this.grid.near[i].some((n) => this.owner[n] === side) ? '' : 'Only next to your land';
    }
    if (this.owner[i] !== side) return 'Not your land';
    if (this.special(i)) return 'Nobody builds here';
    if (this.house[i] && !(type === 'light' && this.house[i].type === 'light')) return 'Something stands here';
    if (this.kind[i] === 'hill' && ['field', 'sawpit', 'racks'].includes(type)) return 'Too stony';
    if (type === 'racks' && !this.seaSides(i)) return 'Only at the shore';
    return '';
  }
  /** The old grove, the spring and the moon stones have their place. */
  special(i) { return this.little(i) && this.isles[this.isle[i]].middle === i; }
  /** Is this hex on one of the little islands? */
  little(i) { return this.isle[i] > 2; }
  seaSides(i) { return this.grid.near[i].filter((n) => this.kind[n] === 'sea' || this.kind[n] === 'rock').length; }

  /** What a building gives at every high tide if it stands there. */
  yieldAt(side, type, i) {
    const plan = BUILDINGS[type];
    if (!plan.gives) return 0;
    const near = plan.next === 'sea' ? Math.floor(this.seaSides(i) / plan.per) : this.grid.near[i].filter((n) => (plan.next === 'wood' ? this.kind[n] === 'wood' && !this.house[n] : this.house[n]?.type === plan.next && this.house[n].side === side)).length;
    return plan.base + Math.min(near, plan.next === 'sea' ? 1 : 6) * plan.more + (this.knows(side, 'gardens') ? 1 : 0);
  }
  /** Everything that comes in at the next high tide. */
  harvest(side) {
    const sum = { food: 0, timber: 0, pearls: 0 };
    for (const h of this.ready(side)) if (BUILDINGS[h.type].gives) sum[BUILDINGS[h.type].gives] += this.yieldAt(side, h.type, h.tile);
    for (const isle of this.isles) if (isle.owner === side && GIFTS[isle.name]) sum[GIFTS[isle.name].gives] += GIFTS[isle.name].amount;
    for (const g of GOODS) sum[g] = Math.round(sum[g] * this.sides[side].skill.harvest);
    return sum;
  }

  // ---------------------------------------------------------------- building. It takes hands: people come by themselves and work on a site

  build(side, type, i) {
    const why = this.mayBuild(side, type, i), s = this.sides[side];
    if (why) return why;
    const cost = this.price(side, type), { work } = BUILDINGS[type], site = { left: work, work, cost };
    this.pay(side, cost);
    this.asked = null;
    if (this.house[i]) this.house[i].site = site;       // the next stage of the lighthouse
    else {
      const max = this.strength(side, type) / (type === 'light' ? 3 : 1);
      this.put(i, { type, side, tile: i, hp: max * 0.2, max, cool: 0, site, ...(type === 'light' && { stage: 0 }) });
      for (const q of s.squads) if (q.post === i && !q.goal?.house && !q.goal?.squad) orderSquad(this, q, { tile: i });      // whoever stands there makes room
    }
    if (type === 'light') s.staged = true;
    s.orders.push({ tile: i });
    this.tell('site', { side, what: type, tile: i });
    return '';
  }
  /** Somebody has worked on a site for a moment. */
  work(h, dt) {
    h.site.left -= dt;
    h.hp = Math.min(h.max, h.hp + h.max * 0.8 * dt / h.site.work);
    if (h.site.left <= 0) this.complete(h);
  }
  complete(h) {
    const { side, type, tile } = h;
    delete h.site;
    this.asked = null;
    if (type === 'dike') {
      this.put(tile, null);
      const land = this.grid.near[tile].filter((n) => this.isle[n] >= 0), next = land.find((n) => this.owner[n] === side) ?? land[0];      // somebody may have taken the island meanwhile
      this.kind[tile] = 'grass'; this.height[tile] = 0.55; this.owner[tile] = this.owner[next];
      this.join(tile, this.isle[next]);
      this.finds = this.finds.filter((f) => f.tile !== tile);
      this.forget();
    } else if (type === 'light') {
      const before = h.stage ? h.max : 0;
      h.stage++; h.max = this.strength(side, 'light') * h.stage / 3; h.hp = Math.min(h.max, h.hp + h.max - before);
    }
    if (this.kind[tile] === 'wood') { this.kind[tile] = 'grass'; this.gain(side, 'timber', WOOD_FELLED); }
    if (type === 'cottage') for (let k = 0; k < BUILDINGS.cottage.room; k++) this.arrive(side, tile);
    this.tell('built', { side, what: type, tile });
    if (type === 'light' && h.stage === 3) { this.forget(); this.tell('lit', { side, tile }); }
  }
  /** A dike becomes a part of the island next to it. Whoever takes the island gets it too. */
  join(tile, isle) { this.dikes.push(tile); this.isle[tile] = isle; this.isles[isle].tiles.push(tile); }
  strength(side, type) { return BUILDINGS[type].hp * (this.knows(side, 'walls') ? 2 : 1); }

  /** Takes back something that is not finished yet: a site, a newcomer, a squad. Everything that was paid for it comes back. */
  takeBack(side, order) {
    const s = this.sides[side], h = this.house[order.tile], k = s.coming.find((c) => c.id === order.id);
    if (h?.site && h.side === side) {
      this.pay(side, { food: -(h.site.cost.food ?? 0), timber: -(h.site.cost.timber ?? 0), pearls: -(h.site.cost.pearls ?? 0) });
      if (h.stage) delete h.site; else this.put(order.tile, null);
      if (h.type === 'light') s.staged = false;
      this.asked = null;
    } else if (k) {
      this.pay(side, { food: -(k.cost.food ?? 0), timber: -(k.cost.timber ?? 0), pearls: -(k.cost.pearls ?? 0) });
      s.coming = s.coming.filter((c) => c !== k);
    } else return false;
    this.tell('back', { side });
    return true;
  }
  canUndo(side) { const s = this.sides[side]; return s.orders.some((o) => (this.house[o.tile]?.site && this.house[o.tile].side === side) || s.coming.some((k) => k.id === o.id)); }
  /** Takes back the last thing that is not finished yet. */
  undo(side) { const { orders } = this.sides[side]; while (orders.length) if (this.takeBack(side, orders.pop())) return true; return false; }

  // ---------------------------------------------------------------- newcomers, squads, lessons

  arrive(side, i) {
    const p = this.newPerson(side);
    p.tile = i; p.x = this.grid.x[i] + p.ox * 1.6; p.z = this.grid.z[i] + 0.45 + p.oz * 0.3;
    this.sides[side].people.push(p);
    return p;
  }
  /** Somebody is called, and will be there in a few seconds. */
  call(side, what, cost, seconds, tile) {
    const s = this.sides[side], id = this.serial++;
    this.pay(side, cost);
    s.coming.push({ id, what, cost, tile, left: seconds, all: seconds });
    s.orders.push({ id });
    this.tell('called', { side, what, tile });
    return '';
  }
  mayWelcome(side) { return this.peopleSoon(side) >= this.room(side) ? 'No room: build a cottage' : this.has(side, PEOPLE.costs) ? '' : 'Not enough'; }
  welcome(side) { return this.mayWelcome(side) || this.call(side, 'folk', PEOPLE.costs, PEOPLE.moveIn, this.halls[side]); }

  lorePrice(side) { const s = this.sides[side]; return { pearls: s.favour ? 0 : LORE_PRICE.first + LORE_PRICE.more * (s.lore.length - (s.born ?? 0)) }; }
  mayLearn(side, id) { return this.knows(side, id) ? 'You know this' : this.has(side, this.lorePrice(side)) ? '' : 'Not enough'; }
  learn(side, id) {
    const why = this.mayLearn(side, id), s = this.sides[side];
    if (why || !LORE[id]) return why;
    this.pay(side, this.lorePrice(side));
    if (s.favour) s.favour--;
    this.teach(side, id);
    this.tell('learned', { side, what: id });
    return '';
  }
  /** From now on they know it. `born`: they have always known it, so it does not make other lessons dearer. */
  teach(side, id, born = false) {
    const s = this.sides[side];
    if (!id) return;
    s.lore.push(id);
    if (born) s.born++;
    if (id === 'walls') for (const h of this.houses(side)) { h.max *= 2; h.hp *= 2; }
    if (id === 'boots') this.forget();
  }

  squadSize(side) { return SQUAD + (this.knows(side, 'ranks') ? 1 : 0); }
  mayMuster(side, kind) { return this.squadsSoon(side) >= this.squadRoom(side) ? (this.squadRoom(side) >= MOST_SQUADS ? 'You cannot lead more squads' : 'No room: build a drill yard') : this.has(side, TROOPS[kind].cost) ? '' : 'Not enough'; }
  muster(side, kind) {
    const why = this.mayMuster(side, kind);
    if (why) return why;
    // They drill at the yard (or the Hall) with the fewest squads around it
    const { squads, coming } = this.sides[side], spots = [...this.ready(side, 'yard').map((h) => h.tile), this.halls[side]];
    const around = (t) => squads.filter((q) => this.grid.steps(q.post, t) <= 1).length + coming.filter((k) => k.what !== 'folk' && k.tile === t).length, [at] = spots.sort((a, b) => around(a) - around(b));
    return this.call(side, kind, TROOPS[kind].cost, DRILL, at);
  }
  addSquad(side, kind, tile) {
    const squad = newSquad(this, side, kind, placeFor(this, side, tile));
    this.sides[side].squads.push(squad);
    this.tell('mustered', { side, what: kind, squad: squad.id, tile: squad.tile });
  }
  /** Are enemies so close to this place that nobody can train there? */
  besieged(side, tile) { const at = { x: this.grid.x[tile], z: this.grid.z[tile] }; return this.others(side).some((s) => !this.truce(s, side) && this.sides[s].squads.some((q) => within(q, at, SIEGE))); }
  /** Those who were called come closer. Newcomers all at the same time, but every drill yard, and the Hall, trains one squad after the other, and only while no enemy is near. */
  comeCloser(dt) {
    for (const s of this.sides.slice(1)) {
      const busy = new Set();
      for (const k of [...s.coming]) {
        if (k.what !== 'folk') { if (busy.has(k.tile)) continue; busy.add(k.tile); if ((k.held = this.besieged(s.id, k.tile))) continue; }
        if ((k.left -= dt) > 0) continue;
        s.coming = s.coming.filter((c) => c !== k);
        if (k.what === 'folk') { this.arrive(s.id, k.tile); this.tell('welcome', { side: s.id, tile: k.tile }); } else this.addSquad(s.id, k.what, k.tile);
      }
    }
  }
  /** Send a squad away for good, to make room for another. */
  dismiss(side, id) { const s = this.sides[side]; s.squads = s.squads.filter((q) => q.id !== id); }

  // ---------------------------------------------------------------- only at high tide: the ship, and the moon

  /** No, thanks. */
  refuse(side) { if (this.phase === 'high' && !this.sides[side].took) this.sides[side].took = 'nothing'; }
  /** What an offer costs. The first ship asks for nothing. */
  asks(id) { return this.tide === 1 ? {} : OFFERS[id].cost; }
  mayTake(side, id) {
    if (!this.offers.includes(id)) return this.cargo.length ? 'The ship is not here yet' : 'The ship is gone';
    if (this.sides[side].took) return 'One offer for every island';
    if (OFFERS[id].squad && this.squadsSoon(side) >= MOST_SQUADS) return 'You cannot lead more squads';
    return this.has(side, this.asks(id)) ? '' : 'Not enough';
  }
  take(side, id) {
    const why = this.mayTake(side, id), s = this.sides[side], { gives, people, squad, lesson, carpenters, pilot } = OFFERS[id] ?? {};
    if (why) return why;
    this.pay(side, this.asks(id));
    s.took = id;
    for (const g in gives) this.gain(side, g, gives[g]);
    if (people) { s.guests += people; for (let k = 0; k < people; k++) this.arrive(side, this.halls[side]); }
    if (squad) { s.tents++; this.addSquad(side, squad, this.halls[side]); }
    if (lesson) s.favour += lesson;
    if (carpenters) { for (const h of this.sites(side)) this.complete(h); for (const h of this.houses(side)) h.hp = h.max; }
    if (pilot) { this.stretch = pilot; this.forget(); this.replan(); }
    this.tell('took', { side, what: id });
    return '';
  }

  mayMove(side, way) {
    const now = SIZES.indexOf(this.sea.kind), s = this.sides[side];
    if (this.phase !== 'high') return 'Only at high tide';
    if (!this.ready(side, 'shrine').length) return 'Needs a Moon shrine';
    if (s.moved) return 'Once at every high tide';
    if (this.in.some((k) => this.lit(k))) return 'The lighthouse holds the sea';
    if (!SIZES[now + way]) return way > 0 ? 'It cannot get greater' : 'It cannot get smaller';
    if (SIZES[now + way] === 'small' && [this.tide - 1, this.tide + 1].some((n) => (this.moons[n] ?? moonAt(n)) === 'small')) return 'Two small tides never follow each other';      // or nobody could ever cross
    return s.stock.pearls >= MOON_COSTS ? '' : 'Not enough';
  }
  /** Makes the coming tide greater (1) or smaller (-1). */
  moveMoon(side, way) {
    const why = this.mayMove(side, way);
    if (why) return why;
    this.sides[side].stock.pearls -= MOON_COSTS;
    this.sides[side].moved = true;
    this.moons[this.tide] = SIZES[SIZES.indexOf(this.sea.kind) + way];
    this.forget();
    this.layFinds(true);
    this.replan();
    this.tell('moon', { side, way });
    return '';
  }

  // ---------------------------------------------------------------- remembering

  /** Everything that has to be written down to go on later, from exactly this moment on. What can be worked out again is left out. */
  pack() {
    const { seed, rivals, comfort, longer, waits, you, seats, humans, phase, clock, tide, rest, calm, stretch, offers, cargo, shipIn, driftIn, drifts, serial, tick, moons, kind, finds, house, lastPlace, crabs, finalLight, over } = this;
    // An arrow knows whom it flies to. Written down, that is the number of the squad and of the soldier in it, the number of a person, or the hex of a building
    const arrows = this.arrows.map((a) => ({ ...a, foe: a.foe?.there ? [a.foe.squad.id, a.foe.squad.men.indexOf(a.foe.man)] : null, person: a.person?.id ?? null, house: a.house && this.house[a.house.tile] === a.house ? a.house.tile : null }));
    return JSON.stringify({ seed, rivals, comfort, longer, waits, you, seats, humans, phase, clock, tide, rest, calm, stretch, offers, cargo, shipIn, driftIn, drifts, serial, tick, moons, kind, finds, house, lastPlace, crabs, finalLight, over, arrows, dice: this.dice.state, laid: this.lastLaid, owner: [...this.owner], isles: this.isles.map((k) => k.owner), claims: this.isles.map((k) => [k.hold, k.by]), diked: this.dikes.map((i) => [i, this.isle[i]]), sides: this.sides.slice(1) },
      (_, v) => (ArrayBuffer.isView(v) ? undefined : v));      // long lists of numbers are only somebody's notes (see general.js)
  }
  static unpack(text) {
    const { owner, isles, claims, dice, laid, sides, diked, ...rest } = JSON.parse(text), m = new Match({ seed: rest.seed, rivals: rest.rivals, longer: rest.comfort, waits: rest.waits, you: rest.you, seats: rest.seats && rest.seats[0].who !== 'you' ? rest.seats : null }), { tally } = m.sides[1];
    Object.assign(m, rest, { lastLaid: laid, sides: [null, ...sides.map((s) => ({ ...s, born: s.born ?? 0, agreed: s.agreed ?? false, tally: s.tally ?? { ...tally } }))], events: [] });
    m.in = m.in.filter((k) => !m.sides[k].out);
    m.built = m.house.filter(Boolean);
    for (const [i, isle] of diked) { m.join(i, isle); m.height[i] = 0.55; }
    m.owner.set(owner);
    m.isles.forEach((k, i) => { k.owner = isles[i]; [k.hold, k.by] = claims?.[i] ?? [0, 0]; });
    m.dice.state = dice;
    const squads = [...m.sides.slice(1).flatMap((s) => s.squads), ...m.crabs], people = m.sides.slice(1).flatMap((s) => s.people);
    for (const a of m.arrows) { const q = a.foe && squads.find((k) => k.id === a.foe[0]); Object.assign(a, { foe: q ? new Fighter(q.men[a.foe[1]], q) : null, person: people.find((p) => p.id === a.person) ?? null, house: a.house === null ? null : m.house[a.house] }); }
    m.forget();
    return m;
  }

  // ---------------------------------------------------------------- from tide to tide

  /** The sea is back. Everything grows, a ship comes in, and the sea lays out new things for the next time. */
  nextTide() {
    this.tide++;
    this.phase = 'high';
    this.clock = 0;
    this.rest = this.calm = highSeconds(this.tide) * this.longer;
    this.stretch = 1;
    this.crabs = [];
    this.forget();
    for (const s of this.in.map((k) => this.sides[k])) {
      s.bell = s.moved = s.staged = s.agreed = false;
      s.took = '';
      s.grudge = s.grudge.map((g) => g * FORGIVE);
      s.got = this.tide > 1 ? { harvest: this.harvest(s.id), brought: s.brought, lost: s.lost } : null;
      if (s.got) for (const g of GOODS) s.stock[g] += s.got.harvest[g];
      s.brought = { food: 0, timber: 0, pearls: 0 };
      s.lost = 0;
      for (const p of s.people) { Object.assign(p, { last: 0, next: 0, self: false, halt: false, hp: PEOPLE.hp, scared: 0, waits: false, until: 0 }); if (p.state !== 'build') Object.assign(p, { state: 'idle', find: 0, way: [], boat: false }); }
      while (this.tide > 1 && s.people.length < PEOPLE.least) this.arrive(s.id, this.halls[s.id]);   // nobody is ever quite alone
    }
    const first = this.tide === 1, squads = (k) => OFFERS[k].squad;
    this.offers = [];
    this.cargo = this.dice.shuffle(Object.keys(OFFERS).filter((k) => !first || OFFERS[k].first)).filter((k, n, all) => !squads(k) || all.findIndex(squads) === n).slice(0, 3);
    this.shipIn = first ? SHIP.first : 0;
    this.layFinds();
    this.driftIn = DRIFT.every; this.drifts = 0;
    for (const what of DRIFT.first) this.float(what);
    this.tell('high', { tide: this.tide });
    if (!first) this.dock();
  }
  /** The ship comes in. From now on everybody can choose. */
  dock() { this.offers = this.cargo; this.cargo = []; this.shipIn = 0; this.tell('ship'); }

  /** High tide: time for wounds to heal. Squads on their own land find new soldiers, one after the other, and buildings are mended. */
  mend(dt) {
    for (const s of this.in.map((k) => this.sides[k])) {
      for (const q of s.squads) {
        if (q.busy > 0 || q.alert > 0) continue;
        const { hp } = TROOPS[q.kind];
        for (const m of q.men) m.hp = Math.min(hp, m.hp + hp * MEND.wounds * dt);
        if (this.owner[q.tile] !== s.id || q.men.length >= this.squadSize(s.id) || (q.next = (q.next ?? 0) + dt) < MEND.man) continue;
        q.next = 0;
        q.men.push({ x: q.x + (this.dice() - 0.5) * 0.6, z: q.z + (this.dice() - 0.5) * 0.6, hp, cool: this.dice(), face: q.face });
      }
      for (const h of this.houses(s.id)) if (h.sore > 0) h.sore -= dt; else if (!h.site && h.hp < h.max) h.hp = Math.min(h.max, h.hp + h.max * MEND.walls * dt);
    }
  }

  /** Where the ship lies at anchor: in deep water close to your island, to the left, where the open sea begins. The other two ships lie on the turned hexes. */
  get berth() {
    if (this.berthNow !== undefined) return this.berthNow;
    const { grid } = this, home = this.halls[1], far = (i) => hypot(grid.x[i] - grid.x[home] + 6.4, grid.z[i] - grid.z[home] - 1.6), free = (i) => this.kind[i] === 'sea' && this.height[i] < -1.3;
    return this.berthNow = grid.x.map((_, i) => i).filter((i) => free(i) && grid.near[i].every(free) && grid.steps(i, home) >= 3).sort((a, b) => far(a) - far(b))[0] ?? home;
  }

  /** Something floats past every island, at the same place: close enough to your Hall that you see it without moving the map. */
  float(what) {
    const { grid } = this, used = new Set(this.finds.map((f) => f.tile)), home = this.halls[1], all = grid.x.map((_, i) => i).filter((i) => Math.abs(grid.x[i] - grid.x[home]) < 9.5 && grid.z[i] > grid.z[home] - 9 && grid.z[i] < grid.z[home] + 4.6), three = (i) => [i, grid.turn(i, 1), grid.turn(i, 2)];
    const fits = (i) => this.kind[i] === 'sea' && !this.house[i] && !used.has(i), near = all.filter((i) => grid.steps(i, home) <= DRIFT.near && this.height[i] < -0.4 && grid.steps(i, this.berth) > 1 && three(i).every(fits));
    const roomy = near.filter((i) => grid.near[i].every((n) => !used.has(n))), i = this.dice.pick(roomy.length ? roomy : near);
    if (i === undefined) return;
    for (const tile of three(i)) this.finds.push({ id: this.serial++, kind: what, tile, left: FINDS[what].loads, seen: true, floats: true });
    this.tell('float', { what, tile: i });
  }

  /** The sea lays out new things, the same on all three parts. `again`: the size of the tide has changed, so only add or take away. */
  layFinds(again = false) {
    const { grid, dice } = this, sea = this.sea, floats = this.finds.filter((f) => f.floats), old = again ? this.finds.filter((f) => !f.floats) : [], used = new Set(this.finds.map((f) => f.tile)), out = [];
    if (!again) used.clear();
    this.lastLaid = again ? this.lastLaid : dice.state;
    const three = (i) => [i, grid.turn(i, 1), grid.turn(i, 2)], free = grid.x.map((_, i) => i).filter((i) => grid.first(i) && three(i).every((t) => this.kind[t] === 'sea' && !used.has(t)));
    const lay = (what, i) => out.push({ id: this.serial++, kind: what, tile: i, left: FINDS[what].loads, seen: false });
    for (const [what, many] of Object.entries(LAID[sea.kind])) {
      const plan = FINDS[what], have = old.filter((f) => f.kind === what).length / 3;
      for (let k = Math.floor(have); k < many; k++) {
        const fits = free.filter((i) => !used.has(i) && this.height[i] >= plan.from && this.height[i] <= plan.to && this.height[i] > -sea.depth + 0.1 && grid.near[i].every((n) => !used.has(n)));
        // At small tides and in the beginning the finds should be where people can get to: around the home island
        const far = sea.kind === 'small' ? 5 : this.tide < 3 ? 6 : 7, close = far < 7 || k < many / 2 ? fits.filter((i) => grid.steps(i, this.halls[1]) <= far) : fits, i = dice.pick(close.length ? close : fits);
        if (i === undefined) continue;
        for (const t of three(i)) { used.add(t); lay(what, t); }
      }
    }
    // From the second tide on, something precious near the middle. There is only one, so be quick.
    if (this.tide > 1 && !old.some((f) => f.kind === 'chest') && sea.kind !== 'small') {
      const fits = grid.x.map((_, i) => i).filter((i) => hypot(grid.x[i], grid.z[i]) < 5.4 && this.kind[i] === 'sea' && !used.has(i) && this.height[i] <= -1.4 && this.height[i] > -sea.depth + 0.25);
      if (fits.length) lay('chest', dice.pick(fits));
    }
    this.finds = [...floats, ...old.filter((f) => this.height[f.tile] > -sea.depth + 0.1), ...out];
    this.look();
  }

  /** Which finds can everybody see through the water? */
  look() { const { level } = this; for (const f of this.finds) if (!f.seen && level - this.height[f.tile] < SEE_DOWN) f.seen = true; }
  /** Can this side see it? Whoever knows the lesson of the old salts looks deeper. */
  sees(side, f) { return !!f.seen || (this.knows(side, 'salts') && this.level - this.height[f.tile] < SEE_DOWN + 1); }

  /** Somebody has nothing left to do, or changes their mind. When all people who play say so, the sea falls at once. */
  agree(side) {
    const s = this.sides[side];
    if (this.phase !== 'high') return 'Only at high tide';
    s.agreed = !s.agreed;
    this.tell('agreed', { side, on: s.agreed });
    this.settle();
    return '';
  }
  /** Do all people who are there agree that the sea may fall? */
  settle() { const all = this.humans.filter((k) => this.in.includes(k) && !this.seats[k - 1].away); if (this.phase === 'high' && all.length && all.every((k) => this.sides[k].agreed)) this.begin(); }
  /** The sea begins to fall. */
  begin() {
    if (this.phase !== 'high' || this.over) return;
    if (this.cargo.length) this.dock();
    if (this.tide === 1) for (const s of this.in) if (!this.sides[s].took) this.take(s, this.offers[0]);      // the first ship leaves nobody without a gift
    this.moons[this.tide] = this.sea.kind;       // from now on this tide stays as it is
    this.phase = 'low';
    this.clock = this.rest = 0;
    this.offers = [];
    this.finalLight = this.in.filter((k) => this.lit(k));
    const many = CRABS[Math.min(this.tide, CRABS.length) - 1], rich = this.finds.filter((f) => ['wreck', 'clam', 'oysters', 'pool'].includes(f.kind) && this.grid.first(f.tile) && this.grid.steps(f.tile, this.halls[1]) > 5);
    for (const f of this.dice.shuffle(rich).slice(0, many)) for (const t of [0, 1, 2].map((k) => this.grid.turn(f.tile, k))) { const c = newSquad(this, 0, 'crab', t); c.men = c.men.slice(0, 1); this.crabs.push(c); }
    this.tell('low', { tide: this.tide, kind: this.sea.kind });
  }

  /** Forgets answers that the screen has asked for in between. What happens in the match must not depend on what somebody looks at: friends look at different things. */
  fresh() { this.asked = null; this.shoneAt = -1; }

  /** Time goes on, always. The sea turns by itself, and gives signs before it does. */
  step(dt) {
    if (this.over) return;
    this.tick++;
    this.fresh();
    if (this.phase === 'high') {
      const before = this.rest;
      if (this.cargo.length && (this.shipIn -= dt) <= 0) this.dock();
      if (!this.waits) this.rest = Math.max(0, this.rest - dt);
      OMENS.falls.forEach((s, n) => { if (before > s && this.rest <= s) this.tell('omen', { way: 'falls', n }); });
      this.mend(dt);
      if ((this.driftIn -= dt) <= 0) { this.driftIn = DRIFT.every; if (this.waits ? this.drifts < this.calm / DRIFT.every : this.rest > DRIFT.last) { this.drifts++; this.float(this.dice.pick(DRIFT.more)); } }
      if (this.rest <= 0 && !this.waits) this.begin();
    } else {
      const { seconds } = this.sea, before = this.clock / seconds, now = (this.clock = Math.min(seconds, this.clock + dt)) / seconds, passed = (left) => before < 1 - left && now >= 1 - left;
      if (passed(0.5)) this.tell('turn');
      OMENS.rises.forEach((share, n) => { if (passed(share)) this.tell('omen', { way: 'rises', n }); });
      // What still floats is carried away, unless somebody is there with a boat
      if (this.finds.some((f) => f.floats)) this.finds = this.finds.filter((f) => !f.floats || this.in.some((s) => partyOf(this, s, f.id).some((p) => p.state !== 'back')));
      this.look();
    }
    this.comeCloser(dt);
    stepPeople(this, dt);
    stepSquads(this, dt);
    if (this.phase === 'low' && !this.over && this.clock >= this.sea.seconds) this.finish();
  }

  finish() {
    this.tell('in', { tide: this.tide });
    // If several shine, the one with the least damage wins. When there is no difference, it goes on
    const whole = (k) => { const h = this.houses(k, 'light')[0]; return h.hp / h.max; }, left = this.finalLight.filter((k) => this.lit(k)).sort((a, b) => whole(b) - whole(a));
    if (left.length === 1 || (left.length && whole(left[0]) - whole(left[1]) > 0.01)) return this.win(left[0], 'light');
    this.nextTide();
  }

  /** `side` has been hurt by somebody, and will not forget it soon. */
  harm(side, by, much) { if (side && by && side !== by) this.sides[side].grudge[by] += much; }

  /**
   * A Hall has fallen, and everybody who lived there is gone. Half of what lay in the stores goes to whoever tore it down. The island with
   * everything that still stands belongs to nobody now: a squad can take it, like a little island.
   */
  fallen(side, by) {
    const s = this.sides[side], spoils = Object.fromEntries(GOODS.map((g) => [g, Math.round(s.stock[g] * SPOILS)]));
    for (const g of GOODS) this.gain(by, g, spoils[g]);
    for (const q of s.squads) q.men = [];
    Object.assign(s, { out: this.tide, people: [], squads: [], coming: [], orders: [], bell: false, stock: { food: 0, timber: 0, pearls: 0 } });
    this.in = this.in.filter((k) => k !== side);
    for (const h of this.houses(side)) if (h.site || h.type === 'light' || h.type === 'shrine') this.put(h.tile, null); else h.side = 0;
    for (let i = 0; i < this.owner.length; i++) if (this.owner[i] === side) this.owner[i] = 0;
    for (const isle of this.isles) if (isle.owner === side) { isle.owner = 0; isle.hold = 0; }
    this.forget();
    this.tell('fallen', { side, by, tile: this.halls[side], spoils });
    // It is over when only one is left, or when no person is left
    if (this.in.length === 1) this.win(this.in[0], 'conquest'); else if (this.humans.length && !this.humans.some((k) => this.in.includes(k))) this.win(by, 'conquest');
  }

  win(side, how) {
    if (this.over) return;
    this.over = { side, how, tide: this.tide };
    this.tell('over', this.over);
  }

  /** All soldiers and crabs in one list: { man, squad, side, x, z }. */
  fighters() {
    const out = [], add = (q) => { for (const man of q.men) out.push(new Fighter(man, q)); };
    for (const s of this.turns()) this.sides[s].squads.forEach(add);
    this.crabs.forEach(add);
    return out;
  }
  /** How many people are in the Hall and help to defend it? */
  atHome(side) { return this.sides[side].people.filter((p) => p.inside).length; }
  /** Do their people watch the sea themselves? */
  careful(side) { return this.knows(side, 'salts') || !!this.sides[side].skill.helped; }
  /** When somebody's lighthouse shines, all others stand together against it, until it goes out or the sea is back. */
  truce(a, b) { return a > 0 && b > 0 && a !== b && this.shining.length > 0 && !this.shining.includes(a) && !this.shining.includes(b); }
  /** Whose lighthouse shines? Asked very often, so the answer is kept until the next step. */
  get shining() { if (this.shoneAt !== this.tick) { this.shoneAt = this.tick; this.shone = this.in.filter((k) => this.lit(k)); } return this.shone; }
  /** How well somebody is doing, for comparing: buildings, people, and above all the lighthouse. */
  wealth(side) { return this.ready(side).length + (this.houses(side, 'light')[0]?.stage ?? 0) * 6 + this.sides[side].people.length / 2; }
  /** Do the soldiers of this side leave people alone? The gentle rival only fights against squads and buildings. */
  spares(side) { return !!RIVALS[this.seats[side - 1]?.mind]?.spares; }

  // ---------------------------------------------------------------- what a player can do at any time

  /** Send somebody to a find. If it lies on the sea floor and the sea is high, they walk to the shore and wait there. */
  send(side, id) { return sendPerson(this, side, id); }
  callBack(side, id) { return callBack(this, side, id); }
  order(side, id, goal) { const q = this.sides[side].squads.find((k) => k.id === id); return q ? orderSquad(this, q, goal) : null; }
  /** Squads that get an order together march together: as fast as the slowest of them, nobody wades ahead, and they wait for each other. Goes into the order as `pace`. */
  paceOf(squads) { return { id: this.serial++, ...this.slowest(squads) }; }
  slowest(squads) { const all = squads.map((q) => walking(this, q)); return { speed: Math.min(...all.map((w) => w.speed)), wade: Math.min(...all.map((w) => w.wade)) }; }

  /** The bell: everybody leaves the sea floor. Ring it again, and they go back to work. */
  ring(side, on = !this.sides[side].bell) {
    const s = this.sides[side], out = (p) => p.state !== 'idle' && (p.state !== 'build' || this.height[p.tile] < 0 || p.way.some((g) => this.height[g.into] < 0));      // who builds on dry land can go on
    if (this.phase !== 'low') return;
    s.bell = on;
    if (on) { for (const p of s.people) if (out(p)) homeward(this, p); for (const q of s.squads) offTheSeaFloor(this, q); }
    else for (const p of s.people) if (p.state === 'idle' && p.last && !p.self) { const f = this.finds.find((k) => k.id === p.last); if (f?.left > 0) sendPerson(this, side, f.id, p); }      // the others go by themselves
    this.tell('bell', { side, on });
  }

  /** Somebody who was sent out at high tide needs a new way when the coming tide changes. */
  replan() {
    for (const s of this.sides.slice(1)) for (const p of s.people) if (p.find && !p.boat) { const f = this.finds.find((k) => k.id === p.find); p.state = 'idle'; p.way = []; p.find = 0; if (f) sendPerson(this, s.id, f.id, p); }
  }
}
