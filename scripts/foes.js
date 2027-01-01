// The panel at the top right: how your two neighbours are doing, and what they are up to. A click on one goes to their island.
import { icon } from './icons.js';
import { GOODS, Who, does, face, folk, who } from './bits.js';
import { neighbours, world } from './world.js';

/** What somebody is up to, in a few words, and whether that is good or bad for you. */
export function mood(m, side) {
  const { me } = world, s = m.sides[side], war = s.mind?.war, ahead = m.in.every((k) => k === me || m.wealth(me) >= m.wealth(k)), { friend, role, envy } = folk(m, side);
  if (s.out) return [`fell in tide ${s.out}`, 'gone'];
  if (world.watch) {      // nobody here is you, so it is only about the others
    const angry = m.others(side).find((k) => s.grudge[k] > 1);
    return m.lit(side) ? ['the light shines!', 'bad'] : war ? [`${does(m, side, 'fights', 'fight')} ${who(m, war)}`, 'busy'] : angry ? [`${does(m, side, 'is', 'are')} angry with ${who(m, angry)}`, 'warn'] : ['peaceful', ''];
  }
  if (m.seats[side - 1].away) return ['is gone for the moment', 'busy'];
  if (war === me) return [does(m, side, 'comes for you!', 'come for you!'), 'bad'];
  if (m.lit(side)) return ['the light shines!', 'bad'];
  if (war) return [`${does(m, side, 'fights', 'fight')} ${who(m, war)}`, 'busy'];
  if (m.truce(me, side)) return [does(m, side, 'stands with you', 'stand with you'), 'good'];
  // Nobody can look into the head of a friend. But everybody sees who is ready for the tide
  if (friend) return s.agreed && m.phase === 'high' ? ['is ready for the tide', 'good'] : [role, ''];
  if (s.grudge[me] > 1) return [does(m, side, 'is angry with you', 'are angry with you'), 'warn'];
  if (m.tide > 2 && ahead && envy > 0.5) return [does(m, side, 'envies you', 'envy you'), 'warn'];
  return ['peaceful', ''];
}

/** Called in every frame. */
export function drawFoes(hud) {
  const m = hud.match;
  hud.put(hud.el.foes, `foes panel${world.watch ? ' all' : ''}`, 'class');
  // When you only look on, you also see what each of them has
  const has = (k) => { const { stock, people, squads } = m.sides[k]; return world.watch && !m.sides[k].out ? `<span class="has">${GOODS.map((g) => `${stock[g]}${icon(g)}`).join(' ')} <i></i> ${people.length}${icon('person')} ${squads.length}${icon('banner')}</span>` : ''; };
  hud.put(hud.el.foes, neighbours(m).map((k) => {
    const hall = m.house[m.halls[k]], stage = m.houses(k, 'light')[0]?.stage ?? 0, [words, how] = mood(m, k), left = hall?.side === k ? Math.max(1, Math.round(hall.hp / hall.max * 100)) : 0;
    return `<button class="foe ${how}" style="--c:var(--ink${k})" data-do="see:${k}" data-tip="rival:${k}">${face(folk(m, k).who)}<h3>${Who(m, k)}</h3><em>${words}</em><span class="hall">${icon('home')} ${left}%</span><span class="lights">${[1, 2, 3].map((n) => `<i class="${n <= stage ? 'on' : ''}">${icon('light')}</i>`).join('')}</span>${has(k)}</button>`;
  }).join(''));
}
