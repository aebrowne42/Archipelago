// The rivals. They play by the same rules as you: they pay the same prices, send out the same people, and the same sea takes them.
// Every few moments each of them looks at the map (step), and then it does what a player would do: buy one thing, send people out, lead its squads (that part is in general.js).
import { General } from './general.js';
import { ALONE, BUILDINGS, FINDS, KEEPER, OFFERS, PEOPLE, RIVALS, TROOPS } from './numbers.js';
import { doneAt, homeward, isFree, partyOf, turns } from './people.js';
import { hypot } from './exact.js';

const GOODS = ['food', 'timber', 'pearls'], NEVER = -9;      // whoever tears nothing down does not pay pearls for battering rams
export class Rival {
  constructor(match, side, name) {
    Object.assign(this, { match, side, name, plan: RIVALS[name] ?? KEEPER, wait: 1 });
    this.me.skill.harvest = this.plan.harvest;
    // Some like to build a lighthouse, others like to fight. It stays that way for the whole match. `war`: whom they march against right now
    this.me.mind ??= { peace: match.dice(), war: 0 };
    this.general = new General(match, side, this.plan);
  }
  get me() { return this.match.sides[this.side]; }
  get hall() { return this.match.halls[this.side]; }

  /** What it has in mind, written down, so that it goes on in exactly the same way (see round.js). */
  pack() { const { side, name, wait, age, tide, taste, shy, general: g } = this; return { side, name, own: { wait, age, tide, taste, shy }, general: { war: g.war, tide: g.tide, whim: g.whim, tired: g.tired, guard: g.guard } }; }
  static unpack(match, { side, name, own, general }) { const { harvest } = match.sides[side].skill, r = Object.assign(new Rival(match, side, name), own); Object.assign(r.general, general); r.me.skill.harvest = harvest; return r; }

  step(dt) {
    const { match: m, plan } = this;
    this.age = (this.age ?? 0) + dt;                                  // seconds since the sea came back
    if (m.over || this.me.out || (this.wait -= dt) > 0) return;
    this.wait = plan.think * (0.8 + m.dice() * 0.4);
    if (this.tide !== m.tide) { this.tide = m.tide; this.age = 0; this.general.begin(); }
    if ((this.shy = (this.shy ?? plan.shy ?? 0) - this.wait) <= 0) this.buy();
    this.gather();
    if (m.phase === 'low' || this.general.landed()) this.general.lead();
    if (m.phase === 'high' && this.age > 3 && !(this.shy > 0)) { this.trade(); if (this.age > m.calm * 0.4) this.moon(); }
  }

  // ---------------------------------------------------------------- what it buys

  /** The best thing it can pay for. For some things it saves: then it leaves that much alone. */
  buy() {
    const left = { ...this.me.stock };
    let saving = false;
    for (const w of this.wishes().sort((a, b) => b.value - a.value)) {
      if (GOODS.every((g) => left[g] >= (w.cost[g] ?? 0))) { if (w.go()) return; }
      else if (w.save && !saving) { saving = true; for (const g of GOODS) left[g] = Math.max(0, left[g] - (w.cost[g] ?? 0)); }
    }
  }

  /** Which offer of the ship is the best one? None is an answer too. */
  trade() {
    const { match: m, side, me, plan } = this;
    if (me.took) return;
    const { food, timber, pearls } = me.stock, crowd = m.peopleSoon(side), army = m.squadsSoon(side), first = m.tide === 1;
    this.taste ??= Object.fromEntries(Object.keys(OFFERS).map((k) => [k, m.dice() * 2]));
    const worth = {
      family: crowd < 12 ? 5 : 1.5, timber: 3.6 - timber / 25, fish: 3 - food / 20, pearls: 3 + (pearls < 5 ? 1 : -1), teacher: 3.2, merchant: 2.6 - (food + timber) / 60,
      archers: 3.6 - army * 0.3 / plan.squads + (this.threat() ? 2 : 0), waders: 3.6 - army * 0.3 / plan.squads + (this.threat() ? 2 : 0),
      carpenters: m.sites(side).length * 0.9 + m.houses(side).filter((h) => h.hp < h.max * 0.7 && !h.site).length - 1, pilot: 0.2,
    };
    const [best] = m.offers.filter((k) => !m.mayTake(side, k)).sort((a, b) => worth[b] + this.taste[b] - worth[a] - this.taste[a]);
    if (best && (first || worth[best] + this.taste[best] > 3)) m.take(side, best);
  }

  wishes() {
    const { match: m, side, me, plan } = this, t = m.tide, out = [], income = m.harvest(side), light = m.houses(side, 'light')[0];
    // Everything counts that has been ordered, also when it is not finished
    const count = (type) => m.houses(side, type).length, people = m.peopleSoon(side), squads = m.squadsSoon(side), later = (type, each) => m.sites(side).filter((h) => h.type === type).length * each;
    const wantPeople = Math.min(14, 6.5 + t * 1.5), wantSquads = Math.min(8, Math.max(1.6 + (t - 1) * 0.85 * plan.squads, ...m.others(side).map((s) => m.sides[s].squads.length * 0.8 * plan.squads)));
    const wish = (value, cost, go, save = false) => { if (value > 0) out.push({ value, cost, go, save }); };
    const build = (value, type, save) => { const i = this.site(type); if (i >= 0) wish(value, m.price(side, type), () => !m.build(side, type, i), save); else if (!['light', 'racks'].includes(type)) this.crowded = true; };
    this.crowded = false;

    const hungry = me.stock.food + income.food < 22 ? 1.6 : 0, bare = me.stock.timber + income.timber < 22 ? 1.2 : 0, alone = squads === 0 ? 5 : 0;
    if (people < m.room(side)) wish(people < 5 ? 14 : 9.5, PEOPLE.costs, () => !m.welcome(side));
    if (m.room(side) + later('cottage', 2) < wantPeople) build(8.4 - count('cottage') * 0.35, 'cottage', true);
    if (income.food < 6 + t * 2.4) build(7.6 - count('field') * 0.5 + hungry, 'field');
    if (income.timber < 5 + t * 1.8) build(7.9 - count('sawpit') * 0.7 + bare, 'sawpit');
    if (t > 1 && income.pearls < 4 + t * 0.4) build(6.6 - count('racks') * 0.8, 'racks');
    if (squads < wantSquads) {
      if (squads < m.squadRoom(side)) { const kind = this.troop(); wish(8.6 + alone + (this.threat() ? 3 : 0), TROOPS[kind].cost, () => !m.muster(side, kind), true); }
      else if (squads >= m.squadRoom(side) + later('yard', 2)) build(8.2, 'yard', true);
    }
    if (t > 2 && count('tower') < (light ? 3 : 1)) build(light ? 8.8 : 5.2, 'tower');
    if (t > 3 && !count('shrine')) build(3.2, 'shrine');
    if (light?.stage !== 3 && !light?.site && !me.staged && (light || t > plan.dreams - me.mind.peace * 2)) build(light ? 10 : 5 + me.mind.peace * 3 + (t - plan.dreams + 1) * 0.8, 'light', !!light || t > plan.dreams + 1);
    if (this.crowded) build(8.3, 'dike');
    const lesson = this.lesson();
    if (lesson && !(light && light.stage < 3 && me.stock.pearls < m.price(side, 'light').pearls + m.lorePrice(side).pearls)) wish(7.4, m.lorePrice(side), () => !m.learn(side, lesson));
    return out;
  }

  lesson() {
    const { match: m, side, me } = this, peace = me.mind.peace, order = { baskets: 3, joinery: 2.2 + peace, gardens: 1.6 + peace, boots: 1.7, ranks: 2.4 - peace, points: 2.2 - peace, rams: this.general.bold ? 0.9 - peace : NEVER, drums: 1.1 - peace * 0.6, walls: 0.8 + (m.houses(side, 'light').length ? 2 : 0), salts: 0.2 };
    return Object.keys(order).filter((k) => !m.knows(side, k) && order[k] > NEVER).sort((a, b) => order[b] - order[a])[0];
  }

  /** What is good against the squads the others have? Whoever likes to attack wants more spears: they tear down walls. */
  troop() {
    const has = (list, kind) => list.filter((q) => q.kind === kind).length, { me } = this, { enemies } = this.general, they = (kind) => has(enemies, kind) * 0.6, mine = (kind) => has(me.squads, kind);
    const value = { spears: 1.1 + (this.plan.war < 1.3 ? 0.6 : 0) + they('stilts') * 1.2 - mine('spears') * 0.55, bows: 1 + they('spears') * 0.9 - mine('bows') * 0.55, stilts: 0.8 + they('bows') - mine('stilts') * 0.6 };
    return Object.keys(value).sort((a, b) => value[b] - value[a])[0];
  }

  threat() { const { general: g } = this; return g.strongest > g.army(this.side) * 1.3; }

  /** The best hex for a building, or -1. */
  site(type) {
    const { match: m, side } = this, { grid } = m, need = BUILDINGS[type];
    const light = m.houses(side, 'light')[0];
    if (type === 'light' && light) return light.stage < 3 && !light.site ? light.tile : -1;
    let best = -1, most = -Infinity;
    for (let i = 0; i < grid.count; i++) {
      if (type === 'dike' ? m.kind[i] !== 'sea' || m.house[i] || m.height[i] < -1.5 || !grid.near[i].some((n) => m.owner[n] === side) : m.owner[i] !== side || m.house[i] || m.special(i)) continue;
      if (type !== 'dike' && m.kind[i] === 'hill' && ['field', 'sawpit', 'racks'].includes(type)) continue;
      if (type === 'racks' && !m.seaSides(i)) continue;
      const home = grid.steps(i, this.hall), near = grid.near[i], fields = near.filter((n) => m.house[n]?.type === 'field').length, woods = near.filter((n) => m.kind[n] === 'wood').length, empty = near.filter((n) => m.owner[n] === side && m.kind[n] === 'grass' && !m.house[n]).length;
      let v = -home * (type === 'tower' || type === 'light' ? 0.5 : 0.25) + m.dice() * 0.4;
      if (m.isle[i] !== side - 1) v -= 3;                                // the little islands can be lost
      if (m.kind[i] === 'wood') v -= 2.5;                                 // do not fell trees without need
      if (need.gives) v += m.yieldAt(side, type, i) * 2 + (type === 'field' ? empty * 0.3 : 0);
      if (type !== 'field') v -= fields * 0.8 + empty * 0.1;
      if (type !== 'sawpit') v -= woods * 0.7;
      if (m.kind[i] === 'hill') v += type === 'tower' ? 4 : type === 'field' ? -9 : 0.6;
      if (type === 'light') v += hypot(grid.x[i], grid.z[i]) * 0.15;   // far from everybody else
      if (type === 'dike') v = near.filter((n) => m.owner[n] === side).length + m.height[i] - (m.finds.some((f) => f.tile === i) ? 1 : 0);
      if (v > most) { most = v; best = i; }
    }
    return best;
  }

  /** A greater tide when it is strong, a smaller one when it is afraid. */
  moon() {
    const { match: m, side, general: g } = this, us = g.army(side), them = g.strongest;
    if (us > them * 1.4 + 1 && m.sea.kind !== 'great') m.moveMoon(side, 1);
    else if (them > us * 1.5 + 1 && m.sea.kind !== 'small') m.moveMoon(side, -1);
  }

  // ---------------------------------------------------------------- people

  /** When the computer looks after the island of a person (who has lost the connection, or in the tests), people fetch some things by themselves. The rest is up to it. */
  leaves(f) { return this.match.human(this.side) && ALONE.goods.includes(FINDS[f.kind].gives); }

  /** High tide: rows out to what floats past, as long as somebody has nothing to do. */
  fish() {
    const { match: m, side, me, plan } = this, floats = m.finds.filter((f) => f.floats && !this.leaves(f));
    for (let k = 0; k < plan.hands && me.people.some((p) => isFree(p) || turns(p)); k++) {
      const [f] = floats.filter((f) => partyOf(m, side, f.id).filter((p) => p.state !== 'back').length < Math.min(2, f.left)).sort((a, b) => m.grid.steps(a.tile, this.hall) - m.grid.steps(b.tile, this.hall));
      if (!f || m.grid.steps(f.tile, this.hall) > 7 || m.send(side, f.id)) return;
    }
  }

  gather() {
    if (this.match.phase === 'high') return this.fish();
    const { match: m, side, me, plan } = this, { grid, clock } = m, last = m.lastCalls(side, { speed: PEOPLE.speed * PEOPLE.loaded }), foes = this.general.enemies.filter((q) => !m.spares(q.side));
    for (const p of me.people) {
      if (p.self || (p.state !== 'go' && p.state !== 'work')) continue;      // whoever went by themselves also comes home by themselves
      const find = m.finds.find((f) => f.id === p.find);
      if (find && foes.some((q) => hypot(q.x - p.x, q.z - p.z) < 5) && !me.squads.some((q) => hypot(q.x - p.x, q.z - p.z) < 3)) { homeward(m, p); continue; }
      if (p.until && p.until - clock < plan.care * 0.6) homeward(m, p);      // the last call: they will not come home by themselves
    }
    const danger = [...foes, ...m.crabs], guard = me.squads, stock = me.stock;
    const wants = { food: 1 + Math.max(0, 18 - stock.food) / 18, timber: 1.15 + Math.max(0, 22 - stock.timber) / 20, pearls: 2.6 };
    let hands = plan.hands;
    for (const p of me.people) {
      if (!hands || !(turns(p) || (isFree(p) && m.height[p.tile] >= 0))) continue;
      if (m.human(side) && me.people.filter((k) => k.find && !k.self).length >= me.people.length / 2) break;      // the other half fetches food and timber
      const s = m.spread(side, p.tile);
      let best = null, most = 0;
      for (const f of m.finds) {
        const at = s.at[f.tile], kind = FINDS[f.kind];
        if (!m.sees(side, f) || f.floats || this.leaves(f) || at === Infinity || doneAt(m, f, at) > last[f.tile] - plan.care * 0.5) continue;
        const party = partyOf(m, side, f.id);
        if (m.human(side) ? party.length >= Math.min(f.left, 2) : party.filter((k) => k.state !== 'back').length >= Math.min(f.left, 3)) continue;      // whoever plays your side sends two to a find, and then looks elsewhere
        const scary = danger.some((q) => hypot(q.x - grid.x[f.tile], q.z - grid.z[f.tile]) < (q.side ? 6 : 3.4)), safe = scary && guard.some((q) => hypot(q.x - grid.x[f.tile], q.z - grid.z[f.tile]) < 2.6);
        if (scary && !safe) continue;
        const v = kind.each * wants[kind.gives] / ((at - clock) * 1.9 + kind.work + 2);
        if (v > most) { most = v; best = f; }
      }
      if (best && !m.send(side, best.id)) hands--;
    }
  }
}
