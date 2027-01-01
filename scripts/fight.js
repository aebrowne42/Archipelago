// Squads: marching, fighting, claiming little islands and tearing down buildings.
// A squad is a banner that walks, and five soldiers who stay around it. Close to an enemy every soldier fights for himself.
// Whoever is on your land when the sea comes back goes on fighting there. But nobody else can come to help them.
import { within } from './hex.js';
import { BEATS, BUILDINGS, CLAIM, CRAB_FOOD, FORTIFY, GRACE, HALL, RAMS, SPOILS, SQUAD, TROOPS } from './numbers.js';
import { gates, walk, toNearest, safest, losePerson } from './people.js';
import { atan2, cos, hypot, sin } from './exact.js';

const HOUSE = 0.7;        // how far the walls of a building are from its middle

// Squads that share a hex stand side by side. Where there is no free hex left, a drill yard is best, then a field.
const BESIDE = [[0, 0], [0.62, 0.3], [-0.62, 0.3], [0.05, -0.62], [0.72, -0.5], [-0.66, -0.5]], ROOM = { yard: 0.4, field: 1.5 };
const others = (match, side, squad, tile) => (match.sides?.[side]?.squads ?? []).filter((o) => o !== squad && o.post === tile).length;

/** A place for a squad on this hex, or close to it. Every squad likes one of its own, not in the middle of a house, and rather in front of it (where the others come from) than behind it. */
export function placeFor(match, side, tile, squad = null) {
  const { grid } = match, price = (i) => grid.steps(i, tile) + (match.house[i] ? ROOM[match.house[i].type] ?? 3 : 0) + others(match, side, squad, i) * others(match, side, squad, i) * 3 + hypot(grid.x[i], grid.z[i]) * 0.01;
  const near = new Set([tile, ...grid.near[tile].flatMap((i) => [i, ...grid.near[i]])]);
  return [...near].filter((i) => match.height[i] >= 0 && match.isle[i] === match.isle[tile] && match.kind[i] !== 'rock').sort((a, b) => price(a) - price(b))[0] ?? tile;
}

export function newSquad(match, side, kind, tile) {
  const { grid, dice } = match, [ox, oz] = BESIDE[others(match, side, null, tile) % 6], many = side ? (match.sides?.[side] ? match.squadSize(side) : SQUAD) : 1, face = atan2(-grid.x[tile], -grid.z[tile]);      // they look to the middle of the map
  const q = { id: match.serial++, side, kind, x: grid.x[tile] + ox, z: grid.z[tile] + oz, ox, oz, tile, post: tile, way: [], goal: null, flee: 0, alert: 0, busy: 0, face, men: [] };
  for (let k = 0; k < many; k++) { const [x, z] = slot(q, k, many); q.men.push({ x, z, hp: TROOPS[kind].hp, cool: dice(), face }); }
  return q;
}

/** Where soldier k stands when the squad is in order. */
function slot(q, k, many) {
  if (many === 1) return [q.x, q.z];
  const a = q.face + Math.PI / many + k / many * Math.PI * 2;
  return [q.x + sin(a) * 0.46, q.z + cos(a) * 0.46];
}

const wadeOf = (q) => TROOPS[q.kind].wade;
const speedOf = (match, q) => TROOPS[q.kind].speed * (q.side && match.knows(q.side, 'drums') ? 1.25 : 1);
export const walking = (match, q) => ({ speed: speedOf(match, q), wade: wadeOf(q), people: false });

/** Sends a squad somewhere: { tile }, { squad } to attack or { house } to tear down. Orders in the middle of a fight mean: get out of there. */
export function orderSquad(match, q, goal) {
  const { grid } = match, from = q.tile;
  let tile = goal.tile ?? goal.house;
  if (goal.squad) { const other = squadById(match, goal.squad); if (!other) return 'It is gone'; tile = other.tile; }
  if (tile === undefined || tile < 0) return 'Nothing there';
  if (goal.tile !== undefined && match.height[tile] >= 0) tile = placeFor(match, q.side, tile, q);
  const s = match.spread(q.side, from, goal.pace ? { ...goal.pace, people: false } : walking(match, q));
  // If they cannot get there, they go as close as they can.
  let best = tile, why = '';
  if (s.at[tile] === Infinity) {
    why = 'As far as they get at this tide';
    best = -1;
    for (let i = 0; i < s.at.length; i++) if (s.at[i] < Infinity && (best < 0 || grid.steps(i, tile) < grid.steps(best, tile) || (grid.steps(i, tile) === grid.steps(best, tile) && s.at[i] < s.at[best]))) best = i;
    if (best < 0) return 'There is no way';
  }
  const way = [];
  for (let i = best; s.before[i] >= 0; i = s.before[i]) way.push(i);
  way.reverse();
  if (goal.house !== undefined && best === goal.house) way.pop();     // stop in front of the door
  if (q.busy > 0 && !goal.squad) q.flee = 2.4;
  const post = way.at(-1) ?? from, [ox, oz] = goal.squad ? [0, 0] : BESIDE[others(match, q.side, q, post) % 6];
  Object.assign(q, { goal, way: gates(grid, from, way), post, ox, oz, look: 0, home: false });
  return why;
}

/** The island that a fortified squad does not leave, once it is there. -1: it goes wherever it likes. */
const guards = (match, q) => (q.hold && match.isle[q.post] >= 0 && match.isle[q.tile] === match.isle[q.post] ? match.isle[q.post] : -1);
/** Has it been there long enough to have cover? */
export const dugIn = (match, q) => q.dug >= FORTIFY.dig && guards(match, q) >= 0;
/** May one of them go here? On the island, and while the sea is not coming back also a step out on the beach: otherwise only the first of them could fight whoever lands. `more`: so many metres farther. */
const inReach = (match, isle, x, z, more = 0) => match.isles[isle].tiles.some((i) => match.kind[i] !== 'rock' && within({ x: match.grid.x[i], z: match.grid.z[i] }, { x, z }, 1 + (match.rising ? 0 : FORTIFY.beach) + more));      // 1: from the middle of a hex to its corners

/** From now on a squad stays on its island, whatever happens. If it has been lured away it goes back, and if it is still on its way it fortifies where it arrives. */
export function fortify(match, q) {
  const land = (i) => match.isle[i] >= 0;
  if (q.goal?.squad || q.goal?.house !== undefined) {       // it was sent to attack: it gives that up and stays here
    if (!land(q.tile)) return 'Only on dry land';
    Object.assign(q, { goal: null, way: [], post: q.tile });
  } else if (!land(q.post)) return 'Only on dry land';
  q.hold = true; q.dug = 0;
  if (!q.way.length && match.isle[q.tile] !== match.isle[q.post]) orderSquad(match, q, { tile: q.post });
  return '';
}

export function squadById(match, id) {
  for (const s of match.in) { const q = match.sides[s].squads.find((k) => k.id === id); if (q) return q; }
  return match.crabs.find((k) => k.id === id);
}

/** To the closest dry land: their own or nobody's, and if there is none, any. */
export function offTheSeaFloor(match, q) {
  if (match.height[q.tile] >= 0 && !q.way.some((g) => match.height[g.into] < 0)) return;
  const land = (i) => match.height[i] >= 0 && match.kind[i] !== 'rock', mine = (i) => land(i) && (!match.owner[i] || match.owner[i] === q.side);
  const pace = walking(match, q), way = toNearest(match, q.side, q.tile, mine, { ...pace, speed: pace.speed * 0.85 })?.way ?? safest(match, q.tile, match.lastCalls(q.side, pace)) ?? toNearest(match, q.side, q.tile, land, pace)?.way;
  if (!way?.length) return;
  if (q.busy > 0) q.flee = 2.4;
  const post = way.at(-1), [ox, oz] = BESIDE[others(match, q.side, q, post) % 6];
  Object.assign(q, { goal: { tile: post }, way: gates(match.grid, q.tile, way), post, ox, oz, home: true });
}

function fall(match, q, man, how, from = 0) {
  q.men = q.men.filter((m) => m !== man);
  if (from && match.owner[q.tile] !== from) match.harm(q.side, from, 0.03);       // whoever falls on the land of the others has only himself to blame
  match.tell(how, { side: q.side, kind: q.kind, x: man.x, z: man.z, face: man.face });
  if (q.men.length) return;
  if (q.side) { const s = match.sides[q.side]; s.squads = s.squads.filter((k) => k !== q); match.tell('broken', { side: q.side, squad: q.id, x: q.x, z: q.z, how, by: from }); }
  else { match.crabs = match.crabs.filter((k) => k !== q); if (from) { match.gain(from, 'food', CRAB_FOOD); match.sides[from].brought.food += CRAB_FOOD; match.tell('brought', { side: from, good: 'food', amount: CRAB_FOOD, x: q.x, z: q.z }); } }
}

/** `man` stands for a soldier in the lists of fighters, so that both know about a hit. */
const wound = (match, m, amount, from) => { m.man.hp -= amount; m.man.hit = 0.18; m.squad.alert = 3; if (m.man.hp <= 0 && !m.gone) { m.gone = true; fall(match, m.squad, m.man, 'fell', from); } };

function hitHouse(match, house, amount, side) {
  if (house.hp <= 0) return;
  house.hp -= amount;
  house.hit = 0.2;
  house.sore = 5;        // seconds until it can be mended
  match.tell('battered', { side: house.side, tile: house.tile, by: side });
  if (house.hp > 0) return;
  // Half of what it cost goes to whoever tore it down
  const { type, tile, stage } = house, cost = house.site ? {} : BUILDINGS[type].cost ?? BUILDINGS[type].stages?.[stage - 1] ?? {}, spoils = Object.fromEntries(Object.entries(cost).map(([g, n]) => [g, Math.round(n * SPOILS)]));
  for (const g in spoils) match.gain(side, g, spoils[g]);
  match.asked = null;
  match.harm(house.side, side, 1.5);
  if (stage > 1) {      // a lighthouse goes down one stage after the other
    delete house.site;
    house.stage--; house.max *= house.stage / stage; house.hp = house.max;
    match.finalLight = match.finalLight?.filter((k) => k !== house.side);      // it has to shine through the whole tide
    match.forget();
    return match.tell('dimmed', { side: house.side, tile, by: side, spoils });
  }
  match.put(tile, null);
  match.tell('ruined', { side: house.side, what: type, tile, by: side, spoils });
  if (house.type === 'hall') match.fallen(house.side, side);
}

const damageOf = (match, q, against) => TROOPS[q.kind].damage * (TROOPS[q.kind].beats === against ? BEATS : 1) * (q.side && match.knows(q.side, 'points') ? 1.25 : 1);

/** Tells whether a squad can get at somebody, or whether water that is too deep lies between them. Nobody should run into the sea at somebody they can never hit. */
function reaches(match, q) {
  const { grid } = match, { reach, wade } = TROOPS[q.kind], isle = guards(match, q), near = (e) => q.men.some((m) => within(m, e, reach));
  // Fortified: only whoever can be hit from the island. On the way to it, only whoever is right in front of them
  if (isle >= 0) return (e) => near(e) || inReach(match, isle, e.x, e.z, reach * 0.8);
  if (q.hold && match.isle[q.post] >= 0) return near;
  if (reach > 2) return () => true;      // arrows fly over the water
  let ground = null;       // all hexes around the squad that it can walk to right now
  const look = () => { const list = [q.tile], seen = new Set(list); for (const i of list) for (const n of grid.near[i]) if (!seen.has(n) && match.dry(n, wade + 0.1) && hypot(grid.x[n] - q.x, grid.z[n] - q.z) < 10) { seen.add(n); list.push(n); } return list; };
  return (e) => near(e) || (ground ??= look()).some((i) => within({ x: grid.x[i], z: grid.z[i] }, e, Math.max(reach, 1.01)));      // 1.01: from the middle of a hex to its corners
}

/** Archers across the water shoot at a squad that cannot get at them: it steps back on its island until their arrows fall short. If the island is too small for that, as far as it can. */
function stepBack(match, q, archers) {
  const { grid } = match, isle = match.isle[q.tile] >= 0 ? match.isle[q.tile] : match.isle[q.post], pace = walking(match, q), { at } = match.spread(q.side, q.tile, pace);
  const gap = (x, z) => Math.min(...archers.map((m) => hypot(m.x - x, m.z - z) - TROOPS[m.squad.kind].reach)) - 1.2, room = (i) => Math.min(0, gap(grid.x[i], grid.z[i]));      // 0: safe. 1.2: so wide is a squad
  const price = (i) => at[i] + (match.house[i] ? 2 : 0) + others(match, q.side, q, i) * 2;
  const [best] = (match.isles[isle]?.tiles ?? []).filter((i) => match.kind[i] !== 'rock' && at[i] < Infinity).sort((a, b) => room(b) - room(a) || price(a) - price(b));
  if (q.hold && room(best) < 0) return;      // fortified, and no place is safe: then it is better to stay behind cover
  if (best === undefined || best === q.tile || room(best) < Math.min(0, gap(q.x, q.z)) + 0.3) return;
  const [ox, oz] = BESIDE[others(match, q.side, q, best) % 6];
  Object.assign(q, { goal: { tile: best }, way: gates(grid, q.tile, match.way(q.side, q.tile, best, pace)), post: best, ox, oz, home: false });
}

/** One step for a soldier. Never into a rock or into water that is too deep: then the answer is false. `isle`: the island he must not leave, or -1. */
function move(match, m, x, z, metres, wade, isle = -1) {
  const dx = x - m.x, dz = z - m.z, far = hypot(dx, dz);
  if (far < 0.03) return true;
  const k = Math.min(1, metres / far), nx = m.x + dx * k, nz = m.z + dz * k, i = match.grid.at(nx, nz);
  m.face = atan2(dx, dz);
  if (i < 0 || !match.dry(i, wade + 0.1) || (isle >= 0 && match.isle[i] !== isle && !inReach(match, isle, nx, nz))) return false;
  m.x = nx; m.z = nz; m.moved = true;
  return true;
}

/** Straight to his place in the squad. If a rock or the water is in the way, he looks for a way around it. */
function follow(match, q, m, x, z, metres, wade, dt) {
  if (m.way?.length) { walk(match, m, metres, wade); m.moved = !m.waits; if (hypot(q.x - m.x, q.z - m.z) < 0.9) m.way = null; return; }
  if (move(match, m, x, z, metres, wade) || (m.rest = (m.rest ?? 0) - dt) > 0) return;
  m.rest = 0.6;
  m.tile = match.grid.at(m.x, m.z);
  if (m.tile >= 0 && m.tile !== q.tile) m.way = gates(match.grid, m.tile, match.way(q.side, m.tile, q.tile, walking(match, q)) ?? []);
}

export function stepSquads(match, dt) {
  const { grid } = match, low = match.phase === 'low', all = match.fighters();
  const squads = [...match.turns().flatMap((s) => match.sides[s].squads), ...match.crabs];      // everybody is the first once in a while
  for (const m of all) { m.man.moved = false; if (m.man.hit > 0) m.man.hit -= dt; }

  for (const q of squads) {
    if (!q.men.length) continue;
    const plan = TROOPS[q.kind], wade = plan.wade + (q.home && match.rising ? GRACE * 0.7 : 0), speed = speedOf(match, q), foes = all.filter((m) => m.side !== q.side && !m.gone && within(m, q, 9) && !match.truce(m.side, q.side));
    q.alert = Math.max(0, q.alert - dt);
    q.flee = Math.max(0, q.flee - dt);
    q.busy = Math.max(0, q.busy - dt);
    if (q.hold) q.dug = q.flee || guards(match, q) < 0 ? 0 : (q.dug ?? 0) + dt;
    const look = plan.look + (q.alert > 0 ? 3 : 0) + (q.busy > 0 ? 0.6 : 0), can = reaches(match, q), close = foes.filter((m) => within(m, q, look) && can(m));
    let prey = [], house = null;
    if (!q.flee && !close.length && q.side) {
      // An order comes first. On their way they only strike at people who are right next to them.
      if (plan.siege && q.goal?.house !== undefined) house = houseFor(match, q, can);
      const hunt = q.way.length ? 1.7 : look * 0.85;
      if (!house && !match.spares(q.side)) prey = match.others(q.side).filter((s) => !match.truce(s, q.side)).flatMap((s) => match.sides[s].people).filter((p) => !p.inside && within(p, q, hunt) && can(p));
      if (!house && !prey.length && plan.siege) house = houseFor(match, q, can);
    } else if (!q.side && !close.length) prey = match.in.flatMap((s) => match.sides[s].people).filter((p) => !p.inside && within(p, q, 2.2) && can(p));

    if (!q.flee && (close.length || prey.length || house)) {
      if (close.length) q.busy = 1;
      fight(match, q, close, prey, house, speed, dt);
      continue;
    }
    // Shot at from across the water, without an order: then they do not just stand there
    if (q.side && plan.reach < 2 && q.alert > 0 && !q.way.length && !q.goal) {
      const archers = foes.filter((m) => TROOPS[m.squad.kind].reach > 2 && within(m, q, TROOPS[m.squad.kind].reach + 1.2) && !can(m));
      if (archers.length) stepBack(match, q, archers);
    }
    // On the way. The banner waits for soldiers who are behind.
    const behind = Math.max(...q.men.map((m) => hypot(m.x - q.x, m.z - q.z))), wet = low && match.height[q.tile] < 0 && match.depthAt(q.tile) > Math.max(0.1, wade * 0.8);
    if (q.goal?.squad) {
      q.look = (q.look ?? 0) - dt;
      if (q.look <= 0) { const other = squadById(match, q.goal.squad); if (other && other.side !== q.side) { const goal = q.goal; orderSquad(match, q, goal); q.goal = goal; q.look = 0.8; } else q.goal = null; }
    }
    if (q.lost > 0 && !q.busy) { q.lost = 0; if (q.goal) orderSquad(match, q, q.goal); else if (q.tile !== q.post) orderSquad(match, q, { tile: q.post }); }   // after a fight: back on the way
    q.waited = behind < 1.7 ? 0 : (q.waited ?? 0) + dt;       // but not for ever: the sea does not wait either
    if (q.goal?.pace && !q.flee && !match.rising && ahead(match, q, dt)) q.going = false;
    else if (behind < 1.7 || q.flee || q.waited > 4) { const before = [q.x, q.z]; if (walk(match, q, (q.goal?.pace?.speed ?? speed) * (wet ? 0.7 : 1) * (q.flee ? 1.1 : 1) * dt, q.goal?.pace && !match.rising ? q.goal.pace.wade : wade) && q.goal?.tile !== undefined) q.goal = null; q.going = q.x !== before[0] || q.z !== before[1]; }
    // When the sea comes back, a squad on land closes in. Otherwise whoever stands at the edge of the island would be taken by the water
    const closeIn = (!low || match.rising) && match.isle[q.tile] >= 0, cx = grid.x[q.tile], cz = grid.z[q.tile];
    const dryer = ([x, z]) => { if (!closeIn) return [x, z]; const i = grid.at(x + (x - cx) * 0.25, z + (z - cz) * 0.25); return i >= 0 && match.isle[i] >= 0 ? [x, z] : [(x + cx) / 2, (z + cz) / 2]; };      // a little farther out than the place itself, because they push each other
    q.men.forEach((m, k) => { const [x, z] = dryer(slot(q, k, q.men.length)); follow(match, q, m, x, z, speed * 1.3 * dt, wade, dt); if (!m.moved) m.face = turnTo(m.face, q.face, dt * 6); });
  }

  apart(match, all);
  shoot(match, dt, all);
  claim(match, dt);
  // The sea takes whoever stands too deep, once it comes back.
  if (match.rising) for (const q of squads) for (const m of [...q.men]) { const i = grid.at(m.x, m.z); if (i >= 0 && match.height[i] < 0 && match.depthAt(i) > wadeOf(q) + GRACE) fall(match, q, m, 'swept'); }
}

/** Squads that march together wait for each other: whoever is more than two hexes ahead stands still, but not for ever. */
function ahead(match, q, dt) {
  const { id } = q.goal.pace, far = Math.max(...match.sides[q.side].squads.filter((o) => o.goal?.pace?.id === id && !o.flee).map((o) => o.way.length)) - q.way.length;
  q.held = far > 2 && far < 14 ? (q.held ?? 0) + dt : 0;
  return q.held > 0 && q.held < 9;
}

const turnTo = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k); };

/** The building a squad tears down: the one it was sent to, or on enemy land simply the closest. */
function houseFor(match, q, can) {
  const reach = TROOPS[q.kind].reach > 2 ? TROOPS[q.kind].reach : 2.9, away = (h) => hypot(match.grid.x[h.tile] - q.x, match.grid.z[h.tile] - q.z);
  const own = q.goal?.house !== undefined ? match.house[q.goal.house] : null;
  if (own?.side && own.side !== q.side && !match.truce(own.side, q.side)) return away(own) < reach ? own : null;
  if (q.goal?.house !== undefined) q.goal = null;   // it is gone
  if (q.way.length) return null;
  const list = match.built.filter((h) => h.side && h.side !== q.side && away(h) < 3.7 && !match.truce(h.side, q.side) && can({ x: match.grid.x[h.tile], z: match.grid.z[h.tile] })).sort((a, b) => away(a) - away(b));
  return list[0] ?? null;
}

function fight(match, q, close, prey, house, speed, dt) {
  const plan = TROOPS[q.kind], { grid } = match, far = plan.reach > 2, isle = guards(match, q), siege = plan.siege * (q.side && match.knows(q.side, 'rams') ? RAMS : 1);
  q.lost = 1;
  let cx = 0, cz = 0;
  for (const m of q.men) {
    m.cool -= dt;
    m.way = null;
    if (isle >= 0 && match.rising && match.isle[grid.at(m.x, m.z)] !== isle) { move(match, m, q.x, q.z, speed * 1.1 * dt, plan.wade); cx += m.x; cz += m.z; continue; }      // fortified: off the beach before the sea is there
    let best = null, d = Infinity, size = 0;
    for (const e of close) { if (e.gone) continue; const k = hypot(e.x - m.x, e.z - m.z) * (plan.beats === e.squad.kind ? 0.85 : 1); if (k < d) { d = k; best = e; } }
    if (best) d = hypot(best.x - m.x, best.z - m.z);
    else for (const p of prey) { const k = hypot(p.x - m.x, p.z - m.z); if (k < d) { d = k; best = p; } }
    if (!best && house) { best = { x: grid.x[house.tile], z: grid.z[house.tile] }; size = HOUSE; d = hypot(best.x - m.x, best.z - m.z); }
    cx += m.x; cz += m.z;
    if (!best) continue;
    if (d > (far ? plan.reach : plan.reach * 0.85) + size) { move(match, m, best.x, best.z, speed * 1.1 * dt, plan.wade, isle); continue; }
    m.face = atan2(best.x - m.x, best.z - m.z);
    if (m.cool > 0) continue;
    m.cool = plan.every * (0.85 + match.dice() * 0.3);
    m.swing = 0.35;
    const amount = damageOf(match, q, best.squad?.kind);
    if (far) match.arrows.push({ x: m.x, z: m.z, tx: best.x, tz: best.z, t: 0, time: Math.max(0.15, d / 11), side: q.side, amount, foe: best.squad ? best : null, person: best.squad || house && !best.id ? null : best, house: !best.squad && !best.id ? house : null, siege });
    else if (best.squad) wound(match, best, amount * (dugIn(match, best.squad) ? FORTIFY.blows : 1), q.side);
    else if (best.id) { best.hp -= amount; best.hit = 0.18; if (best.hp <= 0) slay(match, best, q.side); }
    else hitHouse(match, house, amount * siege, q.side);
    if (!far) match.tell('clash', { x: m.x, z: m.z });
  }
  // The banner goes along with the fight
  const n = q.men.length || 1, k = Math.min(1, dt * 1.6), nx = q.x + (cx / n - q.x) * k, nz = q.z + (cz / n - q.z) * k, i = grid.at(nx, nz);
  if (i >= 0 && match.kind[i] !== 'rock' && (isle < 0 || match.isle[i] === isle)) { q.x = nx; q.z = nz; q.tile = i; }
}

function slay(match, p, by) { if (match.sides[p.side].people.includes(p)) { losePerson(match, p, 'slain'); match.harm(p.side, by, 0.3); } }

/** Nobody stands in somebody else, and nobody is pushed into the water. */
function apart(match, all) {
  const shove = ({ man, squad }, x, z) => { const i = match.grid.at(man.x + x, man.z + z); if (i < 0 || !match.dry(i, TROOPS[squad.kind].wade + 0.1)) return; const isle = guards(match, squad); if (isle >= 0 && match.isle[i] !== isle && !inReach(match, isle, man.x + x, man.z + z)) return; man.x += x; man.z += z; };
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i].man, b = all[j].man, room = (all[i].side && all[j].side ? 0.32 : 0.75), dx = b.x - a.x, dz = b.z - a.z;
    if (Math.abs(dx) > room || Math.abs(dz) > room) continue;
    const d = hypot(dx, dz);
    if (d >= room) continue;
    const push = (room - d) * 0.25, ux = d > 1e-4 ? dx / d : 1, uz = d > 1e-4 ? dz / d : 0;
    shove(all[i], -ux * push, -uz * push); shove(all[j], ux * push, uz * push);
  }
}

/** Arrows in the air, and the towers that send some too. */
function shoot(match, dt, all) {
  const { grid } = match;
  for (const h of match.built) {
    if (!h.side || h.site || (h.type !== 'tower' && h.type !== 'hall')) continue;      // in an abandoned tower there is nobody who could shoot
    if (h.hit > 0) h.hit -= dt;
    if ((h.cool -= dt) > 0) continue;
    const tower = h.type === 'tower', range = (tower ? BUILDINGS.tower.range : HALL.range) + (match.kind[h.tile] === 'hill' ? 1.5 : 0), x = grid.x[h.tile], z = grid.z[h.tile];
    let best = null, d = range;
    for (const m of all) if (!m.gone && m.side !== h.side && m.side && !match.truce(m.side, h.side)) { const k = hypot(m.x - x, m.z - z); if (k < d) { d = k; best = m; } }
    if (!best) continue;
    h.cool = tower ? 1 : HALL.every / (1 + HALL.each * match.atHome(h.side));
    match.arrows.push({ x, z, tx: best.x, tz: best.z, high: tower ? 2.1 : 1.6, t: 0, time: Math.max(0.2, d / 11), side: h.side, amount: (tower ? BUILDINGS.tower.damage : HALL.damage) * (match.knows(h.side, 'walls') ? 1.4 : 1), foe: best });
  }
  for (const a of match.arrows) {
    if (a.foe?.there) { a.tx = a.foe.man.x; a.tz = a.foe.man.z; }
    if ((a.t += dt) < a.time) continue;
    a.done = true;
    if (a.foe) { if (a.foe.there) wound(match, a.foe, a.amount * (dugIn(match, a.foe.squad) ? TROOPS[a.foe.squad.kind].cover : 1), a.side); }
    else if (a.person) { a.person.hp -= a.amount; if (a.person.hp <= 0) slay(match, a.person, a.side); }
    else if (a.house && match.house[a.house.tile] === a.house) hitHouse(match, a.house, a.amount * a.siege, a.side);
    if (match.over) return;
  }
  match.arrows = match.arrows.filter((a) => !a.done);
}

/** Whoever stands on a little island without enemies for a while owns it, with everything on it. The same goes for the home of somebody whose Hall has fallen. */
function claim(match, dt) {
  const here = match.isles.map(() => null);
  for (const s of match.in) for (const q of match.sides[s].squads) for (const m of q.men) { const i = match.grid.at(m.x, m.z), n = i < 0 ? -1 : match.isle[i]; if (n >= 0) (here[n] ??= new Set()).add(s); }
  match.isles.forEach((isle, n) => {
    if (isle.home && !match.sides[isle.home].out) return;
    const by = here[n]?.size === 1 ? [...here[n]][0] : 0;
    if (!by || by === isle.owner || match.truce(by, isle.owner)) { isle.hold = Math.max(0, isle.hold - dt * 2); return; }
    if (isle.by !== by) { isle.by = by; isle.hold = 0; }
    if ((isle.hold += dt) < CLAIM) return;
    const before = isle.owner;
    isle.owner = by; isle.hold = 0;
    for (const t of isle.tiles) { match.owner[t] = by; if (match.house[t]) match.house[t].side = by; }
    match.callsFor = null;
    match.harm(before, by, 1);
    match.tell('claimed', { side: by, isle: n, from: before });
  });
}
