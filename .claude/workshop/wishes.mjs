// Orders for tests: what players could want, and what a broken or a bad program could send. Used by together.mjs, friends.mjs and doorstep.mjs.
import { BUILDINGS, LORE } from '../../scripts/numbers.js';

/** Chance that is the same every time. */
export const dice = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Something that a player could want right now, sensible or not. */
export function wish(m, side, d) {
  const s = m.sides[side], pick = (l) => l[Math.floor(d() * l.length)], hexes = m.grid.x.map((_, i) => i), mine = hexes.filter((i) => m.owner[i] === side), squads = s.squads.filter(() => d() < 0.4).map((q) => q.id), foes = m.others(side);
  const all = {
    build: [7, () => { const type = pick(Object.keys(BUILDINGS)), fits = (d() < 0.9 ? hexes : mine).filter((i) => !m.mayBuild(side, type, i)); return ['build', type, pick(fits.length ? fits : mine)]; }], unbuild: [0.6, () => ['unbuild', pick(m.sites(side))?.tile ?? 5]], uncall: [0.4, () => ['uncall', pick(s.coming)?.id ?? 1]], undo: [0.4, () => ['undo']],
    welcome: [2, () => ['welcome']], muster: [3, () => ['muster', pick(['spears', 'bows', 'stilts'])]], learn: [1, () => ['learn', pick(Object.keys(LORE))]], take: [1.5, () => ['take', pick(m.offers) ?? 'family']], refuse: [0.05, () => ['refuse']], moon: [0.6, () => ['moon', d() < 0.5 ? 1 : -1]],
    bell: [0.5, () => ['bell']], fall: [0.3, () => ['fall']], send: [7, () => ['send', pick(m.finds)?.id ?? 3]], recall: [1.2, () => ['recall', pick(s.people)?.find ?? 0]], retreat: [1.5, () => ['retreat', squads]], hold: [2, () => ['hold', squads, d() < 0.8]],
    walk: [5, () => ['march', squads, 'tile', d() < 0.5 ? pick(m.isles).middle : pick(hexes)]], tear: [4, () => ['march', squads, 'house', pick(m.built.filter((h) => h.side && h.side !== side))?.tile ?? 0]], hunt: [3, () => ['march', squads, 'squad', pick([...foes.flatMap((k) => m.sides[k].squads), ...m.crabs])?.id ?? 0]],
  };
  let n = d() * Object.values(all).reduce((a, [w]) => a + w, 0);
  for (const [w, f] of Object.values(all)) if ((n -= w) <= 0) return f();
  return ['undo'];
}
/** What a broken or a bad program could send. */
export const NONSENSE = [null, 7, 'build', {}, [], [null], ['constructor'], ['__proto__'], ['toString'], ['build'], ['build', 'field'], ['build', 'hall', 5], ['build', 'constructor', 5], ['build', 'field', -1], ['build', 'field', 1e9], ['build', 'field', '12'], ['build', 'field', 3.5], ['build', 'field', NaN], ['build', 'field', { valueOf: 5 }], ['muster', 'crab'], ['muster', '__proto__'], ['learn', 'valueOf'], ['learn', null],
  ['take', 'hasOwnProperty'], ['take', 5], ['moon', 7], ['moon', '1'], ['send'], ['send', 'x'], ['send', -4], ['send', Infinity], ['recall', {}], ['march'], ['march', 'all', 'tile', 5], ['march', [1, 2, 3], 'tile', -3], ['march', [1, 2, 3], 'tile', 99999], ['march', [{}], 'house', 5], ['march', [1], 'house', null], ['march', [1], 'constructor', 5], ['march', [1], 'squad', 'x'], ['march', Array(5000).fill(1), 'tile', 5], ['retreat', 5], ['retreat', null], ['hold'], ['hold', 'all', true], ['hold', [1, 2, 3], 'yes'], ['hold', null, false], ['unbuild', 'tile'], ['uncall', undefined], ['step', 5], ['win', 1], ['ring', 1], ['fall', 1, 2, 3, 4]];
