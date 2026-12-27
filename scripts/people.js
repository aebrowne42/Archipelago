// The people. They work on building sites by themselves, and whoever has nothing to build fetches food and timber (`self`: nobody has told them to). On such trips
// they are careful and come home in time. When you send them, they walk out to a find on the sea floor (or row out at high tide), fill a basket, carry it home,
// and go again until nothing is left. Then they do not watch the sea. Worse: when it comes back they get greedy, and fill their baskets to the brim. You have to call them.
//   idle: nothing to do.   build: works on a site, or goes there.   go, work, back: to a find, busy there, and home again (`boat`: by boat)
import { within } from './hex.js';
import { ALONE, FINDS, GRACE, HALL, PEOPLE, WET } from './numbers.js';
import { wayTo } from './paths.js';
import { atan2, cos, hypot, sin } from './exact.js';

const AFLOAT = 99;       // in a boat it does not matter how deep the water is

/**
 * Turns a list of hexes into places to walk to: the middles of the edges between them, and at the end the middle of the last hex.
 * `into` is the hex that begins behind such a place. If that one is still under water, they wait there.
 */
export function gates(grid, from, way) {
  let at = from;
  const out = way.map((i) => { const g = { x: (grid.x[at] + grid.x[i]) / 2, z: (grid.z[at] + grid.z[i]) / 2, into: i }; at = i; return g; });
  if (way.length) out.push({ x: grid.x[at], z: grid.z[at], into: at });
  return out;
}

/** Moves somebody along. True when they have arrived. `waits` tells whether they stand at the water's edge. */
export function walk(match, body, metres, wade) {
  const ox = body.ox ?? 0, oz = body.oz ?? 0;
  body.waits = false;
  while (body.way.length && metres > 0) {
    const g = body.way[0], dx = g.x + ox - body.x, dz = g.z + oz - body.z, far = hypot(dx, dz);
    if (far > 0.02) body.face = atan2(dx, dz);
    if (far <= metres) {
      if (g.into !== body.tile && !match.dry(g.into, wade)) { body.waits = true; return false; }
      body.x += dx; body.z += dz; body.tile = g.into; body.way.shift();
      metres -= far;
    } else { body.x += dx / far * metres; body.z += dz / far * metres; metres = 0; }
  }
  return !body.way.length;
}

const ownLand = (match, side) => (i) => match.owner[i] === side && match.height[i] >= 0;
const homeIsle = (match, side) => (i) => match.isle[i] === side - 1 && ownLand(match, side)(i);
/** Own land without enemies close by. At home there is always the Hall to hide in. */
const safeLand = (match, side) => (i) => ownLand(match, side)(i) && (match.isle[i] === side - 1 || !feared(match, side, match.grid.x[i], match.grid.z[i]));
const anyLand = (match, side) => (i) => match.height[i] >= 0 && match.kind[i] !== 'rock' && (!match.owner[i] || match.owner[i] === side);

/** The quickest way to a hex that `fits`. */
export function toNearest(match, side, from, fits, options) { return nearest(match.spread(side, from, options), fits); }
function nearest(s, fits) {
  let best = -1;
  for (let i = 0; i < s.at.length; i++) if (s.at[i] < (best < 0 ? Infinity : s.at[best]) && fits(i)) best = i;
  return best < 0 ? null : { goal: best, way: wayTo(s, best), at: s.at[best] };
}

/** Has nothing to do, and does not hide in the Hall. */
export const isFree = (p) => p.state === 'idle' && !p.inside;
/** Can be sent somewhere: has nothing to do, or only helps with a building. */
export const canGo = (p) => (p.state === 'idle' || p.state === 'build') && !p.inside;
/** Is out by themselves, and has nothing in the basket yet: can turn around at once. */
export const turns = (p) => !!p.self && !p.load && (p.state === 'go' || p.state === 'work');
/** Can you send them? Everybody who has nothing to do, or does something by themselves. */
export const yours = (p) => isFree(p) || (!!p.self && !p.inside && p.state !== 'build');
/** Who would go to this find? The closest of those who have nothing to do or are out by themselves. If there is nobody, those who are building. */
export function hands(match, side, find, many = 4) {
  const { steps } = match.grid, by = (a, b) => steps(a.tile, find.tile) - steps(b.tile, find.tile), { people } = match.sides[side];
  const free = people.filter((p) => isFree(p) || (turns(p) && p.find !== find.id && (find.floats || !p.boat)));      // a boat is of no use on the sea floor
  return (free.length ? free : people.filter(canGo)).sort(by).slice(0, many);
}

/** How many are on their way to this find, or busy there? */
export const partyOf = (match, side, id) => match.sides[side].people.filter((p) => p.find === id);
/** And who works on this site, or is on the way to it? */
export const crewOf = (match, h) => match.sides[h.side].people.filter((p) => p.state === 'build' && p.site === h.tile);

/** When is somebody done who gets to a find at second `at`? Who walks far may be a little late, so that is counted in. */
export const doneAt = (match, find, at, greedy = false) => at + FINDS[find.kind].work * (greedy ? PEOPLE.brim : 1) + 1 + (at - Math.max(0, match.now)) * 0.1;

/**
 * Sends the closest free person to a find, or this one. Gives a reason if that is not possible.
 * `how`: 'order' is your click, 'again' is another trip after that, and 'self' is a trip nobody has told them to make.
 */
export function sendPerson(match, side, id, person = null, how = person ? 'again' : 'order') {
  const { grid } = match, find = match.finds.find((f) => f.id === id), wade = match.wadeOf(side);
  if (!find || find.left <= 0) return 'Nothing is left there';
  if (find.floats && match.phase !== 'high') return 'The sea takes it away again';
  const me = match.sides[side], { people } = me;
  if (how === 'order' && me.shuns) me.shuns = me.shuns.filter((k) => k !== id);
  const there = partyOf(match, side, id);
  if (there.filter((p) => p.state !== 'back').length >= find.left && !person) return 'Enough people are there';
  // Who is closest and has nothing to do?
  if (person?.inside) return 'They are hiding in the Hall';
  const free = person ? [person] : hands(match, side, find);
  if (!free.length) {
    // Everybody is out. Whoever went by themselves brings home what they have, and goes there next
    const [p] = people.filter((k) => yours(k) && !k.next && k.find !== id).sort((a, b) => (a.state === 'back' ? 0 : 1) - (b.state === 'back' ? 0 : 1) || a.way.length - b.way.length);
    if (!p) return people.some((k) => k.inside) ? 'They are hiding in the Hall' : 'Nobody is free';
    if (p.state !== 'back') homeward(match, p, false);
    Object.assign(p, { find: id, last: id, next: id, halt: false, self: false });
    return '';
  }
  if (find.floats) return row(match, free[0], find, how);
  let best = null;
  for (const p of free) { const s = match.spread(side, p.tile, { goal: find.tile }); if (s.at[find.tile] < (best?.at ?? Infinity)) best = { p, at: s.at[find.tile], s }; }
  if (!best) return match.phase === 'low' && match.clock > match.sea.seconds / 2 ? 'Too late for that one' : 'Nobody can get there at this tide';
  const way = [];
  for (let i = find.tile; best.s.before[i] >= 0; i = best.s.before[i]) way.push(i);
  way.reverse();
  // `until`: the last second at which a call still gets them home. 0: no call is needed, they come home in time by themselves.
  const { p, s: { at } } = best, careful = how === 'self' || match.careful(side), last = match.lastCalls(side, { speed: PEOPLE.speed * PEOPLE.loaded });
  const greedy = how === 'again' && best.at > match.sea.seconds / 2 && find.left > 1 && !(careful && doneAt(match, find, best.at, true) > last[find.tile]), end = doneAt(match, find, best.at, greedy);
  const stops = [p.tile, ...way], k = stops.findIndex((i, n) => (at[stops[n + 1]] ?? end) > last[i]), until = k < 0 ? 0 : Math.max(at[stops[k]], last[stops[k]]);
  // You cannot send anybody on a trip that ends in the sea. Whoever goes again does not think that far, but leaves you time to call.
  if (until && (careful || how !== 'again' || until - match.clock < PEOPLE.warning)) return 'Too late for that one';
  Object.assign(p, { state: 'go', find: id, last: id, next: 0, halt: false, boat: false, way: gates(grid, p.tile, way), work: 0, greedy, until, self: how === 'self' });
  match.tell('sent', { side, person: p.id, find: id });
  return '';
}

/** Somebody takes a boat and rows out to something that floats past. */
function row(match, p, find, how) {
  const way = wayTo(match.sail(p.side, p.tile, find.tile), find.tile);
  if (!way) return 'No boat gets there';
  Object.assign(p, { state: 'go', find: find.id, last: find.id, next: 0, halt: false, boat: true, way: gates(match.grid, p.tile, way), work: 0, greedy: false, until: 0, self: how === 'self' });
  match.tell('sent', { side: p.side, person: p.id, find: find.id, boat: true });
  return '';
}

// ---------------------------------------------------------------- what they do by themselves

/** Is this place in the waters of this side? That is everything closer to its Hall than to any other that still stands. */
export function waters(match, side, tile) {
  const { grid: { x, z }, halls } = match, far = (s) => hypot(x[tile] - x[halls[s]], z[tile] - z[halls[s]]);
  return match.others(side).every((s) => far(side) <= far(s));
}
/** Do the people of this side fetch it without being told? Only where a person plays: the rivals think for their people (rival.js). */
export const fetched = (match, side, find) => match.human(side) && ALONE.goods.includes(FINDS[find.kind].gives) && waters(match, side, find.tile);

/** Is somebody close to this place who would hurt your people? Soldiers do not count while a squad of yours stands guard, and a crab not while one fights it. */
export function feared(match, side, x, z) {
  const at = { x, z }, mine = (place, far) => match.sides[side].squads.some((q) => within(q, place, far));
  if (match.crabs.some((c) => within(c, at, 3.6) && !mine(c, 2.6))) return true;
  return !mine(at, ALONE.guard) && match.others(side).some((s) => !match.spares(s) && !match.truce(s, side) && match.sides[s].squads.some((q) => within(q, at, ALONE.fear)));
}

/** Looks for something to fetch: rather what you have less of, and rather what is close. True when somebody has found something, and goes. */
function seek(match, p) {
  const { side } = p, { grid } = match, { stock, shuns } = match.sides[side], high = match.phase === 'high', now = high ? 0 : match.clock;
  const s = high ? match.sail(side, p.tile) : match.spread(side, p.tile), last = high ? null : match.lastCalls(side, { speed: PEOPLE.speed * PEOPLE.loaded }), all = 1 + ALONE.goods.reduce((n, g) => n + stock[g], 0);
  let best = null, most = 0;
  for (const f of match.finds) {
    const { gives, each, work } = FINDS[f.kind], at = s.at[f.tile];
    if (!match.sees(side, f) || !!f.floats !== high || at === Infinity || !fetched(match, side, f) || shuns?.includes(f.id) || partyOf(match, side, f.id).filter((k) => k.state !== 'back').length >= Math.min(f.left, ALONE.crowd)) continue;
    if (high ? !match.waits && at > match.rest - 2 : doneAt(match, f, at) > last[f.tile] - ALONE.care) continue;      // is there time enough?
    const value = each * (gives === 'pearls' ? 3 : 1.5 - stock[gives] / all) / ((at - now) * 2 + work + 2);
    if (value > most && !feared(match, side, grid.x[f.tile], grid.z[f.tile])) { most = value; best = f; }
  }
  return !!best && !sendPerson(match, side, best.id, p, 'self');
}
/** Whoever has stood around for a moment goes to fetch something. */
function bored(match, p, dt) {
  if (!match.human(p.side) || match.sides[p.side].bell || (p.pause = (p.pause ?? ALONE.rest) - dt) > 0) return false;
  p.pause = ALONE.rest;
  return seek(match, p);
}

/** Building comes first: the closest of those who are out by themselves comes back to a site where nobody works. And a second one, if it is not far. */
function callBuilders(match, side, sites) {
  const { people } = match.sides[side], { steps } = match.grid;
  if (people.some((p) => isFree(p) && match.owner[p.tile] === side)) return;      // whoever stands around does it
  for (const h of sites) {
    const crew = crewOf(match, h).length, [p] = people.filter(turns).sort((a, b) => steps(a.tile, h.tile) - steps(b.tile, h.tile));
    if (p && (!crew || (crew < 2 && steps(p.tile, h.tile) < 5))) takeJob(match, p, [h]);
  }
}

/**
 * Looks for a building site that needs hands: first where the fewest are, then the closest. `alone`: only one where nobody works yet.
 * True when there is one.
 */
function takeJob(match, p, sites, alone = false) {
  const { grid } = match, high = match.phase === 'high', bell = match.sides[p.side].bell, list = [];
  for (const h of sites) {
    const crew = crewOf(match, h).length;
    if (crew < (alone ? 1 : PEOPLE.crew * (h.type === 'light' ? 2 : 1)) && !(bell && match.isle[h.tile] !== match.isle[p.tile])) list.push([crew * 6 + grid.steps(p.tile, h.tile), h, crew]);
  }
  if (!list.length) return false;
  const s = high ? match.sail(p.side, p.tile) : match.spread(p.side, p.tile);
  for (const [, h, crew] of list.sort((a, b) => a[0] - b[0])) {
    // A dike is built from the land next to it. All others they stand around, each at a side of their own
    const dike = h.type === 'dike', goal = dike ? grid.near[h.tile].filter((n) => match.owner[n] === p.side && match.height[n] >= 0).sort((a, b) => s.at[a] - s.at[b])[0] : h.tile, way = goal === undefined ? null : wayTo(s, goal);
    if (!way) continue;
    const a = p.id * 1.7 + crew * 2.1, spot = dike ? { x: grid.x[goal] * 0.55 + grid.x[h.tile] * 0.45, z: grid.z[goal] * 0.55 + grid.z[h.tile] * 0.45, into: goal } : { x: grid.x[goal] + cos(a) * 0.86 - p.ox, z: grid.z[goal] + sin(a) * 0.86 - p.oz, into: goal };
    Object.assign(p, { state: 'build', site: h.tile, find: 0, until: 0, boat: high, way: [...gates(grid, p.tile, way).slice(0, -1), spot] });
    return true;
  }
  return false;
}

/** Calls home everybody who works at a find. From then on nobody goes there by themselves, only when you send them. */
export function callBack(match, side, id) {
  const list = partyOf(match, side, id), me = match.sides[side];
  if (list.length) me.shuns = [...(me.shuns ?? []), id];
  for (const p of list) homeward(match, p);
  return list.length;
}

/** Drop everything and go home. `halt`: and stay there. */
export function homeward(match, p, halt = true) {
  if (halt) p.halt = true;
  const high = match.phase === 'high';
  if (p.boat || (high && match.owner[p.tile] !== p.side)) {     // by boat
    const home = nearest(match.sail(p.side, p.tile), ownLand(match, p.side));
    Object.assign(p, { state: 'back', boat: true, way: gates(match.grid, p.tile, home?.way ?? []) });
    return;
  }
  if (high) { Object.assign(p, { state: 'idle', find: 0, way: [], waits: false }); return; }
  // Whoever is called while filling a basket to the brim brings what is in it already
  if (p.state === 'work' && p.greedy) { const find = match.finds.find((f) => f.id === p.find); if (find && p.work <= FINDS[find.kind].work * (PEOPLE.brim - 1)) take(match, p, find, 1); }
  // Home, if there is time enough even for tired feet. If not: the safest way to any dry land.
  const { side, tile } = p, own = ownLand(match, side), way = wayHome(match, p)
    ?? safest(match, tile, match.lastCalls(side, { speed: PEOPLE.speed * PEOPLE.loaded })) ?? (toNearest(match, side, tile, own) ?? toNearest(match, side, tile, anyLand(match, side)))?.way ?? [];
  p.state = 'back';
  p.way = gates(match.grid, tile, way);
}

/** The way home, if there is time for it even with a full basket: to the closest own land where it is safe. */
function wayHome(match, p, to = safeLand) {
  const { side } = p, s = match.spread(side, p.tile, { speed: PEOPLE.speed * PEOPLE.loaded * 0.94, wade: Math.min(0.1, match.wadeOf(side)) });
  return (nearest(s, to(match, side)) ?? (to === safeLand ? nearest(s, ownLand(match, side)) : null))?.way;
}
/** Little islands are no place to stay. Whoever has nothing to do there goes to the home island: when enemies come, and when the sea comes back. */
function moveIn(match, p, dt) {
  if (!dtick(match, p, dt)) return false;
  p.still = (p.still ?? 0) + 1;
  const way = (match.rising && p.still > 4) || feared(match, p.side, p.x, p.z) ? wayHome(match, p, homeIsle) : null;
  if (way) Object.assign(p, { state: 'back', way: gates(match.grid, p.tile, way) });
  return !!way;
}

/** The way to dry land that stays open longest. Null when there is none. */
export function safest(match, tile, last) {
  const way = [];
  for (let i = tile; match.height[i] < 0 && last.next[i] >= 0 && way.length < 60;) way.push(i = last.next[i]);
  return way.length ? way : null;
}

/** Out of the find, into the basket. */
function take(match, p, find, loads) {
  if (p.load || find.left <= 0) return;
  const plan = FINDS[find.kind], more = match.knows(p.side, 'baskets') && plan.gives !== 'pearls' ? 1 : 0, n = Math.min(loads, find.left);
  p.load = { good: plan.gives, amount: n * (plan.each + more), what: find.kind, full: n > 1 };
  find.left -= n;
  if (find.left > 0) return;
  (match.lastPlace ??= {})[find.id] = find.tile;
  match.finds = match.finds.filter((f) => f !== find);
  match.tell('empty', { find: find.id, kind: find.kind, tile: find.tile });
}

function drop(match, p) {
  if (!p.load) return;
  match.gain(p.side, p.load.good, p.load.amount);
  match.sides[p.side].brought[p.load.good] += p.load.amount;
  match.tell('brought', { side: p.side, good: p.load.good, amount: p.load.amount, x: p.x, z: p.z });
  p.load = null;
}

/** Back home with empty hands: help where something is being built, go again, or look for something close to the last place that nobody fetches without your order. */
function again(match, p) {
  const { grid } = match, { side, next } = p, high = match.phase === 'high', rowed = p.boat, find = match.finds.find((f) => f.id === p.find);
  Object.assign(p, { state: 'idle', find: 0, next: 0, way: [], boat: false, still: 0 });
  if (next && !sendPerson(match, side, next, p, 'order')) return;           // you wanted them somewhere else next
  if (next) p.self = true;                                                  // but now it is too late for that, so they look around by themselves
  if (takeJob(match, p, match.sites(side), true) || p.halt || p.self || (rowed && !high)) return;            // whoever went by themselves looks around again
  if (find?.left > 0 && !sendPerson(match, side, find.id, p)) return;
  const from = match.lastPlace?.[p.last] ?? find?.tile;
  if (from === undefined || (high && !rowed)) return;
  const near = match.finds.filter((f) => match.sees(side, f) && !!f.floats === high && !fetched(match, side, f) && f.left > partyOf(match, side, f.id).length && grid.steps(f.tile, from) <= (high ? 6 : 3)).sort((a, b) => grid.steps(a.tile, from) - grid.steps(b.tile, from));
  for (const f of near) if (!sendPerson(match, side, f.id, p)) return;
}

/** Whoever has nothing to do walks about at home. It only looks nice. */
function stroll(match, p, dt) {
  const { grid, dice } = match;
  if (p.way.length) { walk(match, p, PEOPLE.speed * 0.5 * dt, 0); return; }
  if (match.owner[p.tile] !== p.side || (p.rest = (p.rest ?? dice() * 5) - dt) > 0) return;
  p.rest = 2 + dice() * 9;
  const next = grid.near[p.tile].filter((i) => match.owner[i] === p.side && match.kind[i] !== 'hill' && !['hall', 'light', 'tower'].includes(match.house[i]?.type));
  if (next.length) p.way = gates(grid, p.tile, [dice.pick(next)]);
}

export function losePerson(match, p, how) {
  const s = match.sides[p.side];
  s.people = s.people.filter((k) => k !== p);
  s.lost++;
  match.tell(how, { side: p.side, x: p.x, z: p.z, person: p.id });
}

export function stepPeople(match, dt) {
  const { grid } = match, low = match.phase === 'low', rising = low && match.rising, soldiers = match.fighters();
  for (const side of match.turns()) {
    const me = match.sides[side], wade = match.wadeOf(side), careful = match.careful(side), last = low ? match.lastCalls(side, { speed: PEOPLE.speed * PEOPLE.loaded }) : null, sites = match.sites(side);
    // Enemies on the island: everybody who is home hides in the Hall, and helps to defend it from there.
    const hall = match.halls[side], raid = soldiers.some((m) => m.side && m.side !== side && !match.truce(m.side, side) && hypot(m.x - grid.x[hall], m.z - grid.z[hall]) < HALL.hide);
    if (match.human(side) && sites.length && !raid && (me.call = (me.call ?? 0) - dt) <= 0) { me.call = 0.5; callBuilders(match, side, sites); }
    for (const p of [...me.people]) {
      const atHome = match.isle[p.tile] === side - 1;
      if (p.inside) { if (raid) continue; p.inside = false; p.tick = 0; if (low && !p.halt && p.last && !me.bell && !p.self) sendPerson(match, side, p.last, p); }
      if (raid && atHome && (p.state === 'idle' || p.state === 'build')) {
        if (p.state === 'build' || !p.hides) { p.state = 'idle'; p.way = gates(grid, p.tile, match.way(side, p.tile, hall) ?? []); p.hides = true; }
        if (walk(match, p, PEOPLE.speed * 1.15 * dt, wade) && p.tile === hall) p.inside = true;
        continue;
      }
      if (p.hides) { p.hides = false; p.way = []; }

      // How deep is the water here?
      const wet = match.height[p.tile] < 0, deep = low && wet && !p.boat ? match.depthAt(p.tile) : -9;
      if (rising && deep > wade + GRACE) { losePerson(match, p, 'swept'); continue; }
      const speed = p.boat && wet ? PEOPLE.row : PEOPLE.speed * (p.load ? PEOPLE.loaded : 1) * (deep > 0.1 ? WET : 1) * (p.scared > 0 ? 1.15 : 1);
      p.scared = Math.max(0, (p.scared ?? 0) - dt);

      // Run from enemies and crabs
      if (!p.boat && !p.scared && (low ? p.state === 'go' || p.state === 'work' : false) || (p.state === 'build' && !p.scared && !atHome)) {
        const danger = soldiers.find((m) => m.side !== side && within(m, p, 2.4) && !match.spares(m.side) && !match.truce(m.side, side));
        if (danger) { homeward(match, p, false); p.scared = 3; match.tell('scared', { side, x: p.x, z: p.z }); }
      }
      if (p.self && low && !p.boat && (p.state === 'go' || p.state === 'work') && dtick(match, p, dt) && feared(match, side, p.x, p.z)) { homeward(match, p, false); p.pause = ALONE.rest * 4; match.tell('wary', { side, x: p.x, z: p.z }); continue; }      // on their own they do not wait until it is that close, and stay at home for a moment
      // Whoever goes by themselves always watches the sea, and so do builders when they cross it: nobody has told them to go, so nobody would think of calling them
      if (low && wet && !p.boat && (careful || p.self || p.state === 'build') && p.state !== 'idle' && p.state !== 'back' && last[p.tile] - match.clock < 3) homeward(match, p);

      if (p.state === 'idle') {
        if (match.owner[p.tile] === side) { if (p.load) drop(match, p); if (!takeJob(match, p, sites) && !bored(match, p, dt) && !(low && !atHome && moveIn(match, p, dt))) stroll(match, p, dt); }
        else if (!low) homeward(match, p, false);
        else if (dtick(match, p, dt)) {           // on a little island that is not theirs: home, but only when there is time enough
          const way = wayHome(match, p);
          if (way) { p.state = 'back'; p.halt = true; p.way = gates(grid, p.tile, way); }
        }
      } else if (p.state === 'build') {
        const h = match.house[p.site];
        if (!h?.site || h.side !== side) { p.find = p.last; if (match.height[p.tile] >= 0) again(match, p); else homeward(match, p, false); continue; }      // done
        if (!walk(match, p, speed * dt, p.boat ? AFLOAT : wade)) continue;
        p.face = atan2(grid.x[h.tile] - p.x, grid.z[h.tile] - p.z);
        match.work(h, dt);
      } else if (p.state === 'go') {
        const find = match.finds.find((f) => f.id === p.find);
        if (!find || find.left <= 0) { if (seek(match, p)) continue; if (!wet) again(match, p); else homeward(match, p, false); continue; }      // nothing is left there. Perhaps there is something else to fetch
        if (walk(match, p, speed * dt, p.boat ? AFLOAT : wade) && p.tile === find.tile) { p.state = 'work'; p.work = FINDS[find.kind].work * (p.greedy ? PEOPLE.brim : 1); if (low && !p.boat) p.until = match.clock + p.work > last[p.tile] ? Math.max(-1e9, last[p.tile]) : 0; }
      } else if (p.state === 'work') {
        const find = match.finds.find((f) => f.id === p.find);
        if (!find || find.left <= 0) { if (!seek(match, p)) homeward(match, p, false); continue; }
        p.face = atan2(grid.x[find.tile] - p.x, grid.z[find.tile] - p.z);
        if ((p.work -= dt) > 0) continue;
        take(match, p, find, p.greedy ? 2 : 1);
        homeward(match, p, false);
      } else if (p.state === 'back') {
        const to = p.way.at(-1)?.into;                   // enemies are where they want to go? Then somewhere else
        if (low && !p.boat && to !== undefined && !homeIsle(match, side)(to) && dtick(match, p, dt) && feared(match, side, grid.x[to], grid.z[to])) homeward(match, p, p.halt);
        if (!walk(match, p, speed * dt, p.boat ? AFLOAT : rising ? wade + GRACE * 0.8 : wade)) continue;     // with the sea behind them they dare more
        if (match.owner[p.tile] === side) { drop(match, p); if (p.scared > 0) continue; again(match, p); }
        else if (!wet) { p.state = 'idle'; p.find = 0; }                                 // on a little island: dry, but not home
        else if (low && dtick(match, p, dt)) homeward(match, p, p.halt);                 // no way home was found. Look again now and then
      }
    }
  }
}

/** True once in a second. */
function dtick(match, p, dt) { p.tick = (p.tick ?? 0) + dt; if (p.tick < 1) return false; p.tick = 0; return true; }

/** The last second at which a call still saves everybody at this find. 0: nobody needs one, they all come home by themselves. */
export const callBy = (match, side, find) => partyOf(match, side, find.id).reduce((t, p) => (p.state === 'back' || !p.until ? t : Math.min(t || Infinity, p.until)), 0);

/** The last second at which everybody who is at this find, or on the way to it, can still get home dry. */
export function leaveBy(match, side, find) {
  const last = match.lastCalls(side, { speed: PEOPLE.speed * PEOPLE.loaded });
  return partyOf(match, side, find.id).reduce((t, p) => (p.state === 'back' ? t : Math.min(t, last[p.tile])), last[find.tile]);
}
