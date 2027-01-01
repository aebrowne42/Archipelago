// Everything a player can do, written as short lists such as ['build', 'field', 123]. When you play alone, your mouse gives such a list and it
// is done at once (see game.js). When friends play together, the same lists go over the net, and every computer does them at the same moment.
// What comes over the net can be anything, so nothing in here trusts it: a list that makes no sense does nothing.
import { BUILDINGS, LORE, OFFERS, TROOPS } from './numbers.js';
import { fortify, offTheSeaFloor } from './fight.js';

const NO = 'That is not possible', whole = Number.isInteger, known = (list, name) => typeof name === 'string' && Object.hasOwn(list, name);
const isHex = (m, i) => whole(i) && i >= 0 && i < m.grid.count;
const chosen = (m, side, ids) => (Array.isArray(ids) ? m.sides[side].squads.filter((q) => ids.includes(q.id)) : []);
/** Is this squad on the sea floor, or on its way across it? */
export const atSea = (m, q) => m.phase === 'low' && (m.height[q.tile] < 0 || q.way.some((g) => m.height[g.into] < 0));

// Every one of them answers with the reason why it was not possible, or with '' when it was. Some have more to say
export const ORDERS = {
  build: (m, side, type, tile) => (known(BUILDINGS, type) && type !== 'hall' && isHex(m, tile) ? m.build(side, type, tile) : NO),
  /** Takes back a building site (its hex), or somebody who has been called (their number). */
  unbuild: (m, side, tile) => (isHex(m, tile) && m.takeBack(side, { tile }) ? '' : NO),
  uncall: (m, side, id) => (whole(id) && m.takeBack(side, { id }) ? '' : NO),
  undo: (m, side) => (m.undo(side) ? '' : NO),
  welcome: (m, side) => m.welcome(side),
  muster: (m, side, kind) => (known(TROOPS, kind) && TROOPS[kind].cost ? m.muster(side, kind) : NO),
  learn: (m, side, id) => (known(LORE, id) ? m.learn(side, id) : NO),
  take: (m, side, id) => (known(OFFERS, id) ? m.take(side, id) : NO),
  refuse: (m, side) => { m.refuse(side); return ''; },
  moon: (m, side, way) => (way === 1 || way === -1 ? m.moveMoon(side, way) : NO),
  bell: (m, side) => { m.ring(side); return ''; },
  /** Nothing left to do: the sea may fall. */
  fall: (m, side) => m.agree(side),
  send: (m, side, find) => (whole(find) ? m.send(side, find) : NO),
  recall: (m, side, find) => ({ why: '', many: whole(find) ? m.callBack(side, find) : 0 }),

  /** Squads go to a hex ('tile'), attack a squad ('squad') or tear down a building ('house'). Tells who really went. */
  march(m, side, ids, what, where) {
    const list = chosen(m, side, ids), foe = what === 'squad' ? m.others(side).flatMap((s) => m.sides[s].squads).concat(m.crabs).find((q) => q.id === where) : what === 'house' && isHex(m, where) ? m.house[where] : null;
    if (!list.length || (what === 'tile' ? !isHex(m, where) : !foe?.side && !m.crabs.includes(foe)) || foe?.side === side) return NO;
    if (foe && m.truce(side, foe.side)) return 'You stand together until the light goes out';
    const { grid } = m, pace = list.length > 1 ? { pace: m.paceOf(list) } : {};      // whoever goes together arrives together
    const free = foe ? null : [where, ...grid.near[where].filter((i) => m.kind[i] !== 'rock' && !m.house[i])], went = [];
    const stays = list.map((q) => m.isle[q.post]);
    let why = '';
    list.forEach((q, n) => { const goal = { ...(foe ? { [what]: where } : { tile: free[n % free.length] }), ...pace }; why = m.order(side, q.id, goal) || why; if (q.goal === goal) { went.push(q.id); if (foe || m.isle[q.post] !== stays[n]) q.hold = false; } });      // a fortified squad may walk around on its island. Any other order ends it
    return { why, went };
  },
  /** Squads fortify: they stay on their island, and nobody can lure them away. Or, with `on` false, no longer. */
  hold(m, side, ids, on) {
    const list = chosen(m, side, ids), went = [];
    let why = list.length && typeof on === 'boolean' ? '' : NO;
    if (!why) for (const q of list) { const no = on ? fortify(m, q) : ''; if (!on) q.hold = false; if (no) why = no; else went.push(q.id); }
    return { why, went };
  },
  /** Squads leave the sea floor on the shortest way. */
  retreat(m, side, ids) {
    const list = chosen(m, side, ids).filter((q) => atSea(m, q));
    for (const q of list) offTheSeaFloor(m, q);
    return { why: list.length ? '' : 'No squad is on the sea floor', went: list.map((q) => q.id) };
  },
};

/** Does what a list says, for one side. The answer always has `why`: '' when it was possible. */
export function obey(match, side, order) {
  if (!Array.isArray(order) || !known(ORDERS, order[0]) || !match.in.includes(side) || match.over) return { why: NO };
  match.fresh();
  const [what, ...more] = order, answer = ORDERS[what](match, side, ...more.slice(0, 3));
  return typeof answer === 'string' ? { why: answer } : answer;
}
