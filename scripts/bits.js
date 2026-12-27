// Small pieces of the screen that several scripts need: pictures, prices, names, colours.
import { ui } from 'spritez';
import { icon } from './icons.js';
import { CHARACTERS, NOBODY, YOU } from './numbers.js';
import { world } from './world.js';

export const GOODS = ['food', 'timber', 'pearls'];
// These pictures show cloth in the colour of their owner. In the folder itself it is orange, and every other character has a folder of their own (make-pictures.mjs in the workshop)
const DYED = ['cottage', 'field', 'sawpit', 'racks', 'yard', 'tower', 'shrine', 'light', 'folk', 'spears', 'bows', 'stilts'];
export const picture = (name) => ui.url(`assets/pictures/${DYED.includes(name) && ![undefined, 'you', 'holm'].includes(world.folk[world.me]?.who) ? `${world.folk[world.me].who}/` : ''}${name}.webp`);
export const pic = (name) => `<img data-pic="${name}" src="${picture(name)}" alt="">`;
/** The portrait of a character, in a circle. */
export const face = (who) => (CHARACTERS[who] ? `<span class="face" style="--i:${CHARACTERS[who].ink}"><img src="${ui.url(`assets/pictures/faces/${who}.webp`)}" alt=""></span>` : `<span class="face none">${icon('person')}</span>`);
export const clockText = (s) => { const n = Math.max(0, Math.ceil(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
/** A price, with everything in red that you do not have. */
export const costText = (cost, stock) => GOODS.filter((g) => cost[g]).map((g) => `<span class="${stock && stock[g] < cost[g] ? 'short' : ''}">${cost[g]}${icon(g)}</span>`).join('') || '<span>free</span>';
/** Things that come in: '+4 food +2 pearls', with little pictures. */
export const goods = (list, none = 'nothing') => GOODS.filter((g) => list?.[g]).map((g) => `+${list[g]}${icon(g)}`).join(' ') || none;
export const label = (thing) => thing.short ?? thing.name;
/**
 * Finds out how the screen calls everybody in this match: name, colours, and what kind of people they are. You are always 'You', friends have the name they gave themselves,
 * and whoever the computer plays has the name of their character. `who` is the character, `role` the name of it.
 */
export function meet(m) {
  world.folk = [NOBODY, ...m.seats.map(({ who, mind, name }, i) => {
    const it = CHARACTERS[who] ?? (who === 'you' ? YOU : NOBODY);
    return i + 1 === world.me ? { ...it, ...YOU, who, color: it.color, ink: it.ink, sign: it.sign, role: it.name } : name && !mind ? { ...it, who, name, role: it.name, many: false, says: `${it.name}. ${it.says}`, friend: true } : { ...it, who, role: '' };
  })];
}
/** Who lives there? 0 is nobody. */
export const folk = (m, side) => world.folk[side] ?? NOBODY;
/** The name of somebody, as it stands at the beginning of a sentence, and inside of one. */
export const Who = (m, side) => folk(m, side).name;
export const who = (m, side) => (folk(m, side).friend ? Who(m, side) : Who(m, side).replace(/^(The|You|Nobody)\b/, (word) => word.toLowerCase()));
/** 'marches' or 'march'? The Tarn Brothers are more than one, and so are you. */
export const does = (m, side, one, many) => (folk(m, side).many ? many : one);
/** 'Not enough' needs no words: the price is red already. */
export const reason = (why) => (why && why !== 'Not enough' ? `<div class="bad">${why}.</div>` : '');
