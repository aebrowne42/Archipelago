// The panel at the top: a cut through the sea floor, with the water standing in it. It shows what is dry and where the sea is going,
// but not how much time is left: that is what the signs of the sea are for. (Whoever wants to, can switch on a clock in the pause menu.)
import { icon } from './icons.js';
import { MOON_COSTS, OMENS, TIDES } from './numbers.js';
import { GOODS, clockText } from './bits.js';
import { world } from './world.js';

// The sea floor from left to right, as [place, height in levels]: your land, the beach, a sandbar, a little island, the deep
const FLOOR = [[0, 1.2], [15, 1.5], [27, 0.9], [35, 0.2], [46, -0.7], [58, -1.35], [68, -2], [77, -2.35], [86, -2.1], [93, -1.4], [98, 0.4], [104, 0.8], [111, 0.35], [117, -1.2], [125, -2.55], [136, -3.2], [148, -3.5], [160, -3.3], [170, -3]];
const y = (level) => 13 - level * 7.9, line = (list) => list.map(([x, h]) => `${x} ${y(h).toFixed(1)}`).join('L');

export const GAUGE = `<svg class="gauge" viewBox="0 0 170 44" preserveAspectRatio="none"><rect class="water" x="0" y="13" width="170" height="40" fill="#2795aa"/><rect class="crest" x="0" y="13" width="170" height="1.600" fill="#c8f3ec"/>
  <path d="M0 44L${line(FLOOR)}L170 44z" fill="#b79c68"/><path d="M${line(FLOOR)}" fill="none" stroke="#ecdcae" stroke-width="1.600"/><path d="M${line(FLOOR.slice(0, 4))}M${line(FLOOR.slice(10, 13))}" fill="none" stroke="#8fbf4f" stroke-width="3" stroke-linecap="round"/>
  <path class="goal" d="M40 0H170" stroke="#fff" stroke-opacity=".6" stroke-width="1.200" stroke-dasharray="3 3"/><path class="arrow" d="M0 -5l4.500 6h-9z" fill="#fff" stroke="#0d2732" stroke-width=".8"/></svg>`;

/** What the sea is doing right now, in words. */
export function seaWords(m) {
  if (m.phase === 'high') return m.waits ? ['The sea waits', ''] : m.rest <= OMENS.falls[1] ? ['It is about to fall', 'soon'] : m.rest <= OMENS.falls[0] ? ['The sea is restless', ''] : ['The sea is calm', ''];
  const left = m.left / m.sea.seconds;
  return left > 0.5 ? ['The sea is falling', ''] : left > OMENS.rises[0] ? ['The sea comes back', ''] : left > OMENS.rises[1] ? ['It comes closer', 'soon'] : ['Hurry home!', 'late'];
}

export function drawGauge(hud) {
  const m = hud.match, { clock } = hud.el, q = (s) => clock.querySelector(s), low = m.phase === 'low', { sea } = m, me = m.sides[world.me], [words, haste] = seaWords(m), name = TIDES[sea.kind].name, timed = hud.options.clock && !(m.waits && !low);
  hud.put(q('.moonsign'), icon(sea.kind)); hud.put(q('h2'), words); hud.put(q('.name em'), low ? name : `Next: a ${name.toLowerCase()}`);
  hud.put(clock, `clock panel ${haste}${timed ? ' timed' : ''}`, 'class');
  hud.put(q('.time'), timed ? clockText(m.left) : '');
  const at = y(m.level).toFixed(1);
  hud.put(q('.water'), at, 'y'); hud.put(q('.crest'), at, 'y'); hud.put(q('.goal'), `translate(0 ${y(-sea.depth).toFixed(1)})`, 'transform');
  hud.put(q('.arrow'), low || haste ? `translate(152 ${(Number(at) + (m.rising ? -2 : 3)).toFixed(1)}) rotate(${m.rising ? 0 : 180})` : 'translate(-30 0)', 'transform');

  const { brought } = me, moon = (w) => (!hud.watching && m.ready(world.me, 'shrine').length ? `<button class="moon${m.mayMove(world.me, w) ? ' no' : ''}" data-do="moon:${w}" data-tip="moon:${w}">${icon(w > 0 ? 'up' : 'down')} ${MOON_COSTS}${icon('pearls')}</button>` : '');
  hud.put(q('.next'), low && hud.watching ? '<span><em>You only look on</em></span>' : low ? `<span>${GOODS.some((g) => brought[g]) ? `Carried home: ${GOODS.filter((g) => brought[g]).map((g) => `<b>${brought[g]}</b>${icon(g)}`).join(' ')}` : '<em>Click a pearl to send somebody</em>'}</span>`
    : `${moon(-1)}${moon(1)}<em>then</em>${[1, 2, 3].map((n) => `<span>${icon(m.tideOf(m.tide + n).kind)}</span>`).join('')}${hud.watching ? '' : `<button class="now${m.waits || others(m) ? ' main' : ''}${me.agreed ? ' yes' : ''}" data-do="out" data-tip="out">${me.agreed ? 'Ready' : m.waits ? 'Let the sea fall' : 'Fall now'}${world.party && people(m).length > 1 ? ` ${count(m)}` : ''}</button>`}`);
}
/** With friends: how many are ready for the tide, and is everybody else? */
const people = (m) => m.humans.filter((k) => m.in.includes(k)), count = (m) => `${people(m).filter((k) => m.sides[k].agreed).length}/${people(m).length}`;
const others = (m) => !!world.party && people(m).length > 1 && people(m).every((k) => k === world.me || m.sides[k].agreed);
