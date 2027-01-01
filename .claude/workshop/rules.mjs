// Do the rules do what they promise? node rules.mjs
// The sea turns by itself and gives signs, everything can be built at any time, what is not finished can be taken back, boats come home,
// all three islands are equal, and a match goes on when one of them has fallen.
import { Match } from '../../scripts/match.js'; import { Rival } from '../../scripts/rival.js'; import { ALONE, BUILDINGS, CLAIM, DRILL, FINDS, OFFERS, OMENS, PEOPLE, RAMS, SHIP, SPOILS, TROOPS } from '../../scripts/numbers.js'; import { obey } from '../../scripts/orders.js'; import { highSeconds } from '../../scripts/tide.js'; import { feared, waters } from '../../scripts/people.js';
let ok = 0, bad = 0;
const check = (good, what) => { if (good) ok++; else { bad++; console.log('  WRONG:', what); } }, same = (a, b, what) => check(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`);
const run = (m, seconds, each) => { const seen = []; for (let t = 0; t < seconds && !m.over; t += 0.1) { m.step(0.1); for (const e of m.events.splice(0)) seen.push({ ...e, at: +t.toFixed(1), left: +m.left.toFixed(1), phase: m.phase }); each?.(m); } return seen; };
const fresh = (o) => { const m = new Match({ seed: 5, ...o }); m.events.length = 0; return m; }, rich = (m) => { m.sides[1].stock = { food: 900, timber: 900, pearls: 900 }; };
const spot = (m, type) => m.grid.x.map((_, i) => i).find((i) => m.kind[i] !== 'wood' && !m.mayBuild(1, type, i));      // not in the woods: felled trees are paid for

{ // The clock
  const m = fresh(), seen = run(m, 400), omens = seen.filter((e) => e.type === 'omen'), falls = seen.filter((e) => e.type === 'low').map((e) => e.at), highs = seen.filter((e) => e.type === 'high').map((e) => e.at);
  check(Math.abs(falls[0] - highSeconds(1) * m.longer) < 0.3, `the first tide falls after ${falls[0]} s`); check(Math.abs(falls[1] - highs[0] - highSeconds(2) * m.longer) < 0.3, 'the second high tide is as long as it should be'); check(highSeconds(3) > highSeconds(2) && highSeconds(30) === highSeconds(31), 'high tides get longer, up to a limit');
  same(omens.slice(0, 4).map((e) => e.way + e.n), ['falls0', 'falls1', 'rises0', 'rises1'], 'the signs of the first tide'); check(OMENS.falls.every((s, n) => Math.abs(omens[n].left - s) < 0.3), 'the signs before the fall come in time');
  check(omens.filter((e) => e.way === 'rises').every((e) => e.phase === 'low' && e.left > 9), `there is time enough after the last sign (${omens.filter((e) => e.way === 'rises').map((e) => e.left)})`); check(m.tide >= 3, 'nobody has to press anything');
}
{ // Whoever wants to, can let the sea wait, or let it fall at once
  const m = fresh({ waits: true }); run(m, 300); check(m.phase === 'high' && m.tide === 1, 'the sea waits'); m.begin(); check(m.phase === 'low', 'and falls when it is told to'); run(m, 140, (k) => { k.waits = true; }); check(m.phase === 'high' && m.tide === 2, 'and comes back by itself');
  const n = fresh(); n.begin(); check(n.phase === 'low', 'it can always fall at once');
}
for (const phase of ['high', 'low']) { // Building, in both phases
  const m = fresh({ waits: true }); m.refuse(1); if (phase === 'low') m.begin(); rich(m); m.sides[1].lore = [];
  for (const type of Object.keys(BUILDINGS).filter((t) => t !== 'hall')) { const i = spot(m, type); check(i !== undefined && !m.build(1, type, i), `${type} can be built at ${phase} tide: ${i === undefined ? 'no place' : m.mayBuild(1, type, i)}`); }
  check(!m.welcome(1) && !m.muster(1, 'spears') && !m.learn(1, 'baskets'), `newcomers, squads and lessons at ${phase} tide`);
  const before = m.sides[1].people.length, sites = m.sites(1).length, ready = m.ready(1).length; same([sites, ready], [9, 1], 'nothing stands at once');
  run(m, 75); check(m.sites(1).length < sites - 4, `people build by themselves at ${phase} tide (${m.sites(1).length} of ${sites} are left)`); check(m.sides[1].people.length === before + 1 + (m.ready(1, 'cottage').length ? 2 : 0), 'the newcomer and the family have come'); check(m.sides[1].squads.length === 2, 'the squad has come');
}
{ // Taking back
  const m = fresh({ waits: true }), s = m.sides[1], start = { ...s.stock }, i = spot(m, 'cottage');
  m.build(1, 'cottage', i); m.welcome(1); m.muster(1, 'spears'); check(m.canUndo(1), 'there is something to take back'); check(s.stock.timber === start.timber - 14 - TROOPS.spears.cost.timber && s.stock.food === start.food - 8 - 14, 'everything is paid at once');
  m.undo(1); same(s.coming.map((k) => k.what), ['folk'], 'the last one goes first'); m.undo(1); m.undo(1); same(s.stock, start, 'everything is paid back'); check(!m.house[i] && !m.canUndo(1) && !m.undo(1), 'and nothing is left');
  m.build(1, 'field', i); run(m, 30); check(m.ready(1, 'field').length === 1 && !m.canUndo(1) && !m.undo(1), 'what is finished stays');
  rich(m); const at = spot(m, 'light'), gold = { ...s.stock }; m.build(1, 'light', at); check(m.mayBuild(1, 'light', at) === 'They are still building it', 'one stage after the other'); m.undo(1); same(s.stock, gold, 'the lighthouse is paid back'); check(!m.build(1, 'light', at), 'and can be started again');
  m.sides[1].people.forEach((p) => { p.hp = 16; }); run(m, 60); check(m.house[at].stage === 1 && !m.house[at].site, 'the first stage stands'); check(m.mayBuild(1, 'light', at) === 'One stage in every tide', 'and the next has to wait');
}
{ // A dike is built from the shore and becomes land
  const m = fresh({ waits: true }); rich(m); const i = spot(m, 'dike'); m.build(1, 'dike', i); check(m.kind[i] === 'sea', 'first it is only a site'); run(m, 40); check(m.kind[i] === 'grass' && m.owner[i] === 1 && !m.house[i] && !m.mayBuild(1, 'cottage', i), 'then it is land');
}
{ // Boats: at every high tide, on many maps, they come home with what they have found, also when the sea falls in the middle of it
  let sent = 0, lost = 0, out = 0, brought = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const m = new Match({ seed, rivals: ['fair', 'fair'] }); let boats = false;
    run(m, 160, () => { if (m.phase === 'high') for (const f of m.finds.filter((f) => f.floats)) if (!m.send(1, f.id)) sent++; boats ||= m.phase === 'low' && m.sides[1].people.some((p) => p.boat && p.state !== 'idle'); }).forEach((e) => { if (e.type === 'swept' && e.person) lost++; if (e.type === 'brought' && e.side === 1) brought++; });
    out += boats ? 1 : 0; check(m.sides[1].people.every((p) => !p.boat || p.state !== 'idle'), `seed ${seed}: nobody at home sits in a boat`);
  }
  check(lost === 0, `${lost} people were lost in boats`); check(sent > 60 && brought > 60 && out > 5, `boats go out (${sent}), bring things (${brought}) and are out when the sea falls (${out} times)`);
}
{ // The ship
  for (const id of Object.keys(OFFERS)) {
    const m = fresh({ waits: true }); m.tide = 2; m.offers = [id]; rich(m); m.build(1, 'cottage', spot(m, 'cottage')); const s = m.sides[1], before = { ...s.stock }, seconds = m.sea.seconds, crowd = s.people.length;
    check(!m.take(1, id), `${id} can be taken`); check(m.take(1, id) === 'One offer for every island', 'only one'); for (const g of ['food', 'timber', 'pearls']) check(s.stock[g] === before[g] - (OFFERS[id].cost[g] ?? 0) + (OFFERS[id].gives?.[g] ?? 0), `${id}: the price is right`);
    check({ family: s.people.length === crowd + 2 && m.room(1) === PEOPLE.room + 2, archers: s.squads[1]?.kind === 'bows' && m.squadRoom(1) === 3, waders: s.squads[1]?.kind === 'stilts', teacher: m.lorePrice(1).pearls === 0, carpenters: !m.sites(1).length && s.people.length === crowd + 2, pilot: m.sea.seconds > seconds * 1.25 }[id] ?? true, `${id} does what it says`);
  }
  const m = fresh(); check(!m.offers.length && m.take(1, m.cargo[0]) === 'The ship is not here yet', 'the first ship is not there from the beginning'); const [ship] = run(m, 60).filter((e) => e.type === 'ship'); check(Math.abs(ship.at - SHIP.first) < 0.3, `it comes after ${ship.at} s`);
  same(m.offers.map((k) => OFFERS[k].first), [true, true, true], 'the first ship brings gifts'); check(m.offers.every((k) => !Object.keys(m.asks(k)).length), 'that cost nothing'); m.begin(); check(!m.offers.length, 'and it leaves when the sea falls');
  const n = fresh(), later = run(n, 330), high = later.filter((e) => e.type === 'high').map((e) => e.at), ships = later.filter((e) => e.type === 'ship').map((e) => e.at); same(ships.slice(1), high, 'all other ships come together with the high tide');
}
{ // The first ship leaves nobody without a gift, unless they said no
  const m = fresh({ waits: true }), [first] = m.cargo; m.begin(); same(m.in.map((k) => m.sides[k].took), [first, first, first], 'the first gift comes by itself, even if the ship was not there yet'); const n = fresh({ waits: true }); n.refuse(1); n.begin(); same(n.sides[1].took, 'nothing', 'no means no');
  run(m, 200, (k) => { if (k.phase === 'high') k.waits = true; }); m.begin(); same(m.sides[1].took, '', 'later nobody has to buy anything');
}
{ // While the sea waits for you, the rival does not fall asleep
  const m = fresh({ waits: true }), r = new Rival(m, 2, 'fair'); run(m, 60, () => r.step(0.1)); check(m.sides[2].took && m.sides[2].took !== 'nothing', 'the rival takes something from the ship'); check(m.houses(2).length > 2, 'and builds'); check(m.phase === 'high', 'and the sea still waits');
}
{ // The gentle rival spares your people, the others do not
  for (const rival of ['gentle', 'fair']) { const m = fresh({ rivals: [rival, rival] }); m.begin(); run(m, 30); const p = m.sides[1].people[0], q = m.sides[2].squads[0], t = m.grid.x.map((_, i) => i).filter((i) => m.height[i] < 0 && m.dry(i)).sort((a, b) => m.grid.steps(b, m.halls[1]) - m.grid.steps(a, m.halls[1]))[0]; Object.assign(p, { tile: t, x: m.grid.x[t], z: m.grid.z[t], state: 'work', find: -1, way: [] }); q.tile = q.post = t; q.way = []; q.x = p.x; q.z = p.z; q.men.forEach((k) => { k.x = p.x + 0.4; k.z = p.z; }); const seen = run(m, 12); same(seen.some((e) => e.type === 'slain' && e.side === 1), rival === 'fair', `slain by ${rival}`); }
}
{ // Three islands, and nobody has the better place
  for (let seed = 1; seed <= 25; seed++) {
    const m = new Match({ seed }), { grid } = m, turned = (f) => grid.x.every((_, i) => f(i) === f(grid.turn(i, 1)) && f(i) === f(grid.turn(i, 2)));
    check(turned((i) => m.kind[i]) && turned((i) => m.height[i]), `map ${seed}: all three parts are the same`); m.moons[1] = 'great'; m.forget(); m.layFinds();
    const at = new Map(m.finds.map((f) => [f.tile, f.kind])); check(turned((i) => at.get(i)), `map ${seed}: the sea lays out the same for everybody`); check(m.grid.z[m.halls[1]] > 15 && Math.abs(m.grid.x[m.halls[1]]) < 5, `map ${seed}: you live in the south`);
  }
}
const alone = (o) => { const m = fresh({ waits: true, ...o }); m.refuse(1); for (const k of m.in) m.sides[k].squads = []; return m; };       // three islands without soldiers
const troop = (m, side, kind, tile) => { m.addSquad(side, kind, tile); const q = m.sides[side].squads.at(-1), { x, z } = m.grid; Object.assign(q, { tile, post: tile, x: x[tile], z: z[tile], way: [], goal: null }); q.men.forEach((k, n) => { k.x = x[tile] + Math.cos(n) * 0.4; k.z = z[tile] + Math.sin(n) * 0.4; }); return q; };
{ // A Hall falls, and the match goes on
  const m = alone(), hall = m.halls[2]; m.sides[1].people = []; m.sides[2].people = []; Object.assign(m.sides[2].stock, { food: 40, timber: 30, pearls: 8 }); const field = m.grid.x.map((_, i) => i).find((i) => !m.mayBuild(2, 'field', i)); m.build(2, 'field', field); m.complete(m.house[field]); const yours = { ...m.sides[1].stock }, theirs = { ...m.sides[2].stock };
  m.house[hall].hp = 20; for (let k = 0; k < 3; k++) troop(m, 1, 'spears', m.grid.near[hall].find((i) => m.kind[i] !== 'rock' && !m.house[i])); m.sides[1].squads.forEach((q) => m.order(1, q.id, { house: hall })); m.begin(); m.phase = 'low';
  const seen = run(m, 12), fall = seen.find((e) => e.type === 'fallen'); check(fall?.side === 2 && fall?.by === 1, 'the Hall of side 2 falls'); same(m.in, [1, 3], 'two are left'); check(!m.over, 'and it goes on'); same(m.sides[2].people.length + m.sides[2].squads.length, 0, 'nobody lives there any more');
  same(m.sides[1].stock.food - yours.food, Math.round(theirs.food * SPOILS), 'half of their food is yours'); check(m.house[field].side === 0 || m.owner[field] === 1, 'their field stands empty'); run(m, CLAIM + 20); check(m.owner[field] === 1 && m.house[field].side === 1 && m.harvest(1).food >= 5, 'whoever stays there gets the island and everything on it');
  m.fallen(3, 1); same([m.over?.side, m.over?.how], [1, 'conquest'], 'nobody is left: you have won'); const n = alone(); n.fallen(1, 3); same([n.over?.side, n.over?.how], [3, 'conquest'], 'if your Hall falls, it is over at once'); const k = alone({ you: 0 }); k.fallen(1, 3); check(!k.over, 'but not when the computer plays alone');
}
{ // Whatever is torn down pays half of what it cost
  const m = alone(), i = m.grid.x.map((_, i) => i).find((i) => !m.mayBuild(2, 'field', i) && m.grid.steps(i, m.halls[2]) >= 2); m.sides[1].people = []; m.sides[2].people = []; m.sides[2].stock.timber = 90; m.build(2, 'yard', i); m.complete(m.house[i]); m.house[i].hp = 5; const q = troop(m, 1, 'spears', m.grid.near[i].find((n) => m.owner[n] === 2)), before = m.sides[1].stock.timber;
  m.order(1, q.id, { house: i }); const seen = run(m, 6); check(seen.some((e) => e.type === 'ruined' && e.by === 1), 'a yard is torn down'); same(m.sides[1].stock.timber - before, BUILDINGS.yard.cost.timber * SPOILS, 'half of its timber is yours'); check(m.sides[2].grudge[1] > 1, 'and they are angry');
}
{ // A lighthouse goes out one stage after the other, and while it shines the others stand together
  const m = alone(), i = m.grid.x.map((_, i) => i).find((i) => m.owner[i] === 2 && m.kind[i] === 'grass' && !m.house[i] && m.grid.steps(i, m.halls[2]) >= 2), max = m.strength(2, 'light'); m.put(i, { type: 'light', side: 2, tile: i, hp: max, max, cool: 0, stage: 3 }); m.forget();
  same(m.sea.kind, 'great', 'a shining lighthouse draws a great tide'); m.step(0.1); check(m.truce(1, 3) && !m.truce(1, 2) && !m.truce(2, 3), 'the other two stand together'); m.begin(); same(m.finalLight, [2], 'it has to shine through this tide');
  const a = troop(m, 1, 'spears', m.halls[1]), b = troop(m, 3, 'spears', m.halls[1]); m.sides[3].people = []; run(m, 8); check(a.men.length === 5 && b.men.length === 5, 'they do not fight each other'); m.house[i].hp = 5; const c = troop(m, 1, 'spears', m.grid.near[i].find((n) => m.owner[n] === 2)); m.sides[2].people = []; m.order(1, c.id, { house: i });
  const seen = run(m, 6); check(seen.some((e) => e.type === 'dimmed' && e.side === 2 && e.by === 1), 'the light goes out'); same(m.house[i]?.stage, 2, 'two stages are left'); check(!m.finalLight.length && !m.truce(1, 3), 'and the truce is over');
  const n = alone(); for (const [k, hp] of [[1, 0.5], [3, 0.9]]) { const t = n.grid.x.map((_, i) => i).find((i) => n.owner[i] === k && n.kind[i] === 'grass' && !n.house[i]); n.put(t, { type: 'light', side: k, tile: t, hp: max * hp, max, cool: 0, stage: 3 }); } n.forget(); n.begin(); run(n, 200); same([n.over?.side, n.over?.how], [3, 'light'], 'if two shine, the one with less damage wins');
}
{ // Squads: every yard trains one after the other, and nobody while enemies stand at the door
  const m = alone(); rich(m); m.sides[1].tents = 3; m.muster(1, 'spears'); m.muster(1, 'spears'); const seen = run(m, DRILL * 2 + 3).filter((e) => e.type === 'mustered').map((e) => e.at); check(Math.abs(seen[0] - DRILL) < 0.4 && Math.abs(seen[1] - DRILL * 2) < 0.4, `one squad after the other (${seen})`);
  const n = alone(); rich(n); n.muster(1, 'spears'); troop(n, 2, 'spears', n.grid.near[n.halls[1]].find((i) => !n.house[i])).men.forEach((k) => { k.hp = 1e6; }); check(!run(n, DRILL + 5).some((e) => e.type === 'mustered' && e.side === 1), 'nobody trains with enemies at the door');
}
{ // Squads that get an order together arrive together
  const m = alone(); m.moons[1] = 'great'; m.forget(); const army = ['spears', 'stilts', 'bows'].map((k) => troop(m, 1, k, m.halls[1])), pace = m.paceOf(army), stones = m.isles.at(-1).middle; m.begin(); m.crabs = []; const at = {}; army.forEach((q) => m.order(1, q.id, { tile: stones, pace }));
  run(m, 60, () => { m.crabs = []; for (const q of army) if (!at[q.kind] && m.grid.steps(q.tile, stones) <= 1) at[q.kind] = m.clock; }); const all = Object.values(at); check(all.length === 3 && Math.max(...all) - Math.min(...all) < 6, `they arrive together: ${JSON.stringify(at)}`);
}
{ // The moon can be moved, but two small tides never follow each other, or nobody could ever cross
  const at = (n) => { const m = fresh({ waits: true }); for (const s of [1, 2, 3]) { m.sides[s].stock.pearls = 900; const i = m.owner.findIndex((o, i) => o === s && m.kind[i] === 'grass' && !m.house[i]); m.put(i, { type: 'shrine', side: s, tile: i, hp: 260, max: 260 }); } m.tide = n; m.forget(); return m; }, no = 'Two small tides never follow each other';
  same([3, 4, 5, 6].map((n) => at(n).sea.kind), ['great', 'middle', 'small', 'middle'], 'the moon goes its way'); same([4, 6].map((n) => at(n).mayMove(1, -1)), [no, no], 'no small tide before or after a small one'); same([4, 5, 6].map((n) => at(n).moveMoon(1, 1)), ['', '', ''], 'but always a greater one');
  const m = at(3); same([m.moveMoon(1, -1), m.sea.kind, m.mayMove(1, -1)], ['', 'middle', 'Once at every high tide'], 'a great tide becomes a middle one'); same([m.moveMoon(2, -1), m.sea.kind], ['', 'small'], 'and a small one when two islands want it'); m.tide = 4; m.forget(); for (const s of [1, 2, 3]) m.sides[s].moved = false; check(m.mayMove(3, -1) === no, 'then the next one cannot be small');
}
// What people do without being told. Only yours: the neighbours think for theirs
const gives = (m, p) => FINDS[m.finds.find((f) => f.id === p.find)?.kind]?.gives, low = (o, kind = 'great') => { const m = fresh({ waits: true, rivals: ['fair', 'fierce'], ...o }); m.refuse(1); m.moons[m.tide] = kind; m.forget(); m.finds = m.finds.filter((f) => f.floats); m.layFinds(true); return m; };
const away = (m, side = 1) => m.sides[side].people.filter((p) => p.self && p.find), pearl = (m) => { const s = m.spread(1, m.halls[1]); return m.finds.filter((f) => FINDS[f.kind].gives === 'pearls' && waters(m, 1, f.tile)).sort((a, b) => s.at[a.tile] - s.at[b.tile])[0]; };
for (const [seed, kind] of [[3, 'small'], [5, 'middle'], [8, 'middle'], [11, 'great'], [14, 'great']]) {
  const m = low({ seed }, kind), me = m.sides[1]; run(m, 25); check(me.people.some((p) => p.boat) || me.brought.food + me.brought.timber > 0, `map ${seed}: at high tide they row out by themselves`); m.begin();
  let pearls = 0, far = 0, theirs = 0; run(m, 200, () => { for (const p of away(m)) { const f = m.finds.find((k) => k.id === p.find); if (gives(m, p) === 'pearls') pearls++; if (f && !waters(m, 1, f.tile)) far++; } theirs += away(m, 2).length + away(m, 3).length; if (m.phase === 'high') m.over = {}; }); m.over = null;
  check(me.got.brought.food >= 8 && me.got.brought.timber >= 8, `map ${seed}, ${kind} tide: they bring home food and timber: ${JSON.stringify(me.got.brought)}`); same([me.got.lost, pearls, far, theirs, me.got.brought.pearls], [0, 0, 0, 0, 0], `map ${seed}, ${kind} tide: nobody is lost, nobody goes for pearls or into the waters of others, and the others wait for orders`);
}
{ const m = low(), me = m.sides[1]; m.begin(); run(m, 24); const n = away(m).length; check(n >= 4, `everybody is out (${n})`); const i = spot(m, 'cottage'); m.build(1, 'cottage', i); run(m, 1.5); check(me.people.some((p) => p.state === 'build' && p.site === i), 'a building site comes first: somebody turns around at once'); run(m, 30); check(!m.sites(1).length, 'and it gets built'); run(m, 6); check(away(m).length >= 4, 'then they go again'); }
{ const m = low(), me = m.sides[1]; m.begin(); run(m, 30); const f = pearl(m); same(m.send(1, f.id), '', 'a click on a pearl is heard although everybody is busy'); check(me.people.filter((p) => p.find === f.id && !p.self).length === 1, 'and takes one of them'); run(m, 60); check(me.brought.pearls + (me.got?.brought.pearls ?? 0) > 0, 'who brings pearls home'); }
{ const m = low(), me = m.sides[1]; m.begin(); for (let i = 0; i < 900 && !(me.people.length && me.people.every((p) => p.self && p.load)); i++) { run(m, 0.1); me.people = me.people.filter((p, k) => k < 1); } const [p] = me.people, f = pearl(m), had = p.load; check(!!had, 'the only one is on the way home with a full basket'); same(m.send(1, f.id), '', 'a click is heard all the same'); check(p.load === had && p.state === 'back', 'the basket comes home first'); run(m, 25); check(!p.load && p.find === f.id && !p.self, 'and then comes the pearl'); }
{ const m = low(), me = m.sides[1]; m.begin(); run(m, 30); const [p] = away(m).filter((k) => k.state !== 'back'), id = p.find, n = m.callBack(1, id); check(n > 0, 'somebody is called back'); let again = 0; run(m, 25, () => { again += away(m).filter((k) => k.find === id && k.state !== 'back').length; }); check(!again && away(m).length > 0, 'nobody goes there by themselves any more, but to other places'); m.send(1, id); check(me.people.some((k) => k.find === id && !k.self), 'until you send somebody'); }
{ // Enemies. On their own they stay away from them, unless your soldiers are there
  const m = low(), me = m.sides[1]; m.begin(); run(m, 24); const [p] = away(m).filter((k) => k.state === 'work' || k.state === 'go'), f = m.finds.find((k) => k.id === p.find), q = m.sides[2].squads[0], put = (s, tile) => { Object.assign(s, { x: m.grid.x[tile], z: m.grid.z[tile], tile, post: tile, way: [], goal: null }); s.men.forEach((k, i) => { k.x = s.x + i * 0.1; k.z = s.z; }); };
  const near = m.grid.x.map((_, i) => i).filter((i) => m.height[i] < 0 && m.dry(i) && Math.abs(Math.hypot(m.grid.x[i] - m.grid.x[f.tile], m.grid.z[i] - m.grid.z[f.tile]) - 5) < 0.9).sort((a, b) => m.grid.steps(b, m.halls[1]) - m.grid.steps(a, m.halls[1]))[0]; q.men = q.men.slice(0, 1); put(q, near); run(m, 3); check(!m.sides[1].people.some((k) => k.find === f.id && k.state !== 'back'), 'they leave when an enemy comes close'); let there = 0; run(m, 14, () => { put(q, near); there += me.people.filter((k) => k.find === f.id && k.state === 'work').length; }); check(!there && me.lost === 0, 'and stay away as long as somebody is there');
  const at = [m.grid.x[f.tile], m.grid.z[f.tile]], mine = me.squads[0], away2 = m.grid.near.findIndex((_, i) => m.grid.steps(i, f.tile) === 2 && i !== near), home = me.squads[0].tile; put(q, near); check(feared(m, 1, ...at), 'the place counts as dangerous'); put(mine, away2); check(!feared(m, 1, ...at), 'but not while a squad of yours stands guard two hexes away'); put(mine, home);
  q.men = []; m.sides[2].squads = []; const crab = { ...q, id: 9999, side: 0, kind: 'crab' }; put(crab, m.grid.near[f.tile][0]); m.crabs = [crab]; put(mine, away2); const far = Math.hypot(mine.x - crab.x, mine.z - crab.z) > 2.6; check(!far || feared(m, 1, ...at), 'a crab is dangerous until a squad is right next to it');
}
{ const m = low(), me = m.sides[1], { goods } = ALONE; ALONE.goods = []; m.begin(); run(m, 30); check(!me.people.some((p) => p.find), 'ALONE.goods = []: nobody goes without a click'); ALONE.goods = ['food', 'timber', 'pearls']; let n = 0; run(m, 60, () => { n += away(m).filter((p) => gives(m, p) === 'pearls').length; }); check(n > 0, 'with pearls in it, they fetch pearls too'); ALONE.goods = goods; }
{ // Saving, and going on
  const m = fresh(), r = [1, 2, 3].map((k) => new Rival(m, k, 'fair')); while (m.tide < 4) { r.forEach((k) => k.step(0.1)); m.step(0.1); } run(m, 12, () => r.forEach((k) => k.step(0.1)));
  const text = m.pack(), k = Match.unpack(text); same(JSON.parse(k.pack()), JSON.parse(text), 'nothing is forgotten'); run(m, 60); run(k, 60); same(JSON.parse(JSON.stringify(k.sides.slice(1).map((s) => s.stock))), m.sides.slice(1).map((s) => s.stock), 'it goes on in the same way');
}
{ // Fortified squads, and the lesson of the battering rams
  const m = fresh({ waits: true }), me = m.sides[1], q = me.squads[0], isle = m.isles.find((k) => !k.home), sea = m.grid.x.map((_, i) => i).find((i) => m.height[i] < -1 && m.kind[i] === 'sea'), put = (tile) => Object.assign(q, { x: m.grid.x[tile], z: m.grid.z[tile], tile, post: tile, way: [], goal: null, hold: false });
  same(obey(m, 1, ['hold', [q.id], true]).why, '', 'a squad at home can fortify'); check(q.hold, 'and then it is fortified'); same(obey(m, 1, ['hold', [q.id], false]).why, '', 'and no longer'); check(!q.hold, 'then it is free again');
  put(sea); check(obey(m, 1, ['hold', [q.id], true]).why && !q.hold, 'nobody fortifies on the sea floor'); check(obey(m, 1, ['hold', [q.id], 'yes']).why && obey(m, 1, ['hold', 'all', true]).why, 'nonsense does nothing');
  put(m.halls[1]); obey(m, 1, ['hold', [q.id], true]); const other = m.isles[0].tiles.find((i) => m.grid.steps(i, m.halls[1]) === 2 && m.kind[i] !== 'rock'); obey(m, 1, ['march', [q.id], 'tile', other]); check(q.hold, 'on their own island they can walk about and stay fortified'); m.begin(); run(m, 25); obey(m, 1, ['march', [q.id], 'tile', isle.middle]); check(!q.hold, 'an order to go somewhere else ends it');
  put(isle.middle); obey(m, 1, ['hold', [q.id], true]); check(Match.unpack(m.pack()).sides[1].squads[0].hold, 'a saved match remembers it');
  // The same squad tears at the same Hall for the same time, without the lesson and with it
  const hurt = (lore) => { const k = fresh({ waits: true }), s = k.sides[1].squads[0], hall = k.halls[2], at = k.grid.near[hall].find((i) => k.height[i] >= 0 && k.kind[i] !== 'rock'); k.sides[2].squads = []; k.sides[2].people = []; k.sides[1].lore = lore; Object.assign(s, { x: k.grid.x[at], z: k.grid.z[at], tile: at, post: at, way: [] }); s.men.forEach((o, n) => { o.x = s.x + n * 0.1; o.z = s.z; }); k.order(1, s.id, { house: hall }); run(k, 8); return BUILDINGS.hall.hp - k.house[hall].hp; }, plain = hurt([]), rams = hurt(['rams']);
  check(plain > 0 && Math.abs(rams / plain - RAMS) < 0.12, `battering rams: ${Math.round(rams)} instead of ${Math.round(plain)} damage`);
}
console.log(`${ok} promises kept, ${bad} broken`); process.exitCode = bad ? 1 : 0;
