// The lower part of the screen: the bar with everything you can build and everybody you can call, your squads, the lessons, and what the ship offers.
// Every card is made once. After that only what has changed is written, so nothing ever moves away under the mouse.
import { icon } from './icons.js';
import { BUILDINGS, LORE, OFFERS, PEOPLE, TROOPS } from './numbers.js';
import { costText, label, pic } from './bits.js';
import { world } from './world.js';

const BUILD = Object.keys(BUILDINGS).filter((k) => k !== 'hall'), ARMS = ['spears', 'bows', 'stilts'], OF = { sea: '#6fd3df', land: '#9fdc7c', storm: '#ff9a78' };
const card = (what, name, picture, more = '') => `<button class="card" data-do="${what}" data-tip="${what}" aria-label="${name}">${picture}<span class="name">${name}</span><div class="cost"></div><span class="count hidden"></span>${more}</button>`;
const small = (what, sign, name) => `<button class="small" data-do="${what}" data-tip="${what}" aria-label="${name}">${sign}</button>`;

export const barParts = () => `
  <div class="fighters"></div>
  <div class="lessons panel hidden">${Object.entries(LORE).sort((a, b) => Object.keys(OF).indexOf(a[1].of) - Object.keys(OF).indexOf(b[1].of)).map(([k, l]) => `<button class="card lesson" style="--c:${OF[l.of]}" data-do="learn:${k}" data-tip="learn:${k}">${icon(k, 'big')}<span class="name">${l.name}</span><span class="count hidden">${icon('check')}</span></button>`).join('')}</div>
  <div class="ship panel hidden"></div>
  <div class="bar">
    <div class="group panel">${BUILD.map((k) => card(`build:${k}`, label(BUILDINGS[k]), pic(k))).join('')}</div>
    <div class="group panel">${card('welcome', 'Newcomer', pic('folk'))}${ARMS.map((k) => card(`muster:${k}`, label(TROOPS[k]), pic(k))).join('')}</div>
    <div class="group panel">${card('lore', 'Lessons', icon('book', 'big'))}</div>
    ${small('undo', icon('undo'), 'Take back')}
    <button class="bell" data-do="bell" data-tip="bell">${icon('bell')}<div><b></b><span></span></div></button>
  </div>`;

/** Called in every frame. */
export function drawBar(hud) {
  const m = hud.match, side = world.me, me = m.sides[side], { hand } = world, low = m.phase === 'low', bar = hud.el.bar;
  const cards = hud.cards ??= new Map([...bar.querySelectorAll('.card')].map((el) => [el.dataset.do, { el, cost: el.querySelector('.cost'), count: el.querySelector('.count') }]));
  const show = (what, cost, no, count = '', on = false) => {
    const c = cards.get(what);
    hud.put(c.el, `card${no ? ' no' : ''}${on ? ' on' : ''}`, 'class');
    hud.put(c.cost, cost ? costText(cost, me.stock) : '');
    if (hud.put(c.count, count)) c.count.classList.toggle('hidden', !count);
  };
  for (const k of BUILD) { const stage = k === 'light' ? m.houses(side, 'light')[0]?.stage ?? 0 : 0; show(`build:${k}`, stage === 3 ? null : m.price(side, k), m.mayBuild(side, k), stage ? `${stage}/3` : '', hand?.mode === k); }
  show('welcome', PEOPLE.costs, m.mayWelcome(side), `${m.peopleSoon(side)}/${m.room(side)}`);
  for (const k of ARMS) show(`muster:${k}`, TROOPS[k].cost, m.mayMuster(side, k));
  show('lore', m.lorePrice(side), m.mayLearn(side, ''), '', hud.drawer);
  hud.put(bar.querySelector('.small'), `small${m.canUndo(side) ? '' : ' no'}`, 'class');

  // The bell only has work at low tide
  const bell = bar.querySelector('.bell'), out = low && (me.people.some((p) => p.state !== 'idle' && p.state !== 'build') || me.squads.some((q) => m.height[q.tile] < 0)), late = out && m.clock > m.sea.seconds * 0.72;
  hud.put(bell, `bell${low ? '' : ' no'}${me.bell ? ' on' : ''}${late && !me.bell ? ' want' : ''}`, 'class');
  hud.put(bell.querySelector('b'), me.bell ? 'Back to work' : 'Everybody home!'); hud.put(bell.querySelector('span'), low ? 'Ring the bell · B' : 'For the low tide · B');

  drawSquads(hud, m, me, hand); drawShip(hud, m, me, low);
  hud.el.lessons.classList.toggle('hidden', !hud.drawer);
  if (hud.drawer) for (const el of hud.el.lessons.children) { const k = el.dataset.do.slice(6), have = m.knows(side, k); hud.put(el, `card lesson${have ? ' have' : m.mayLearn(side, k) ? ' no' : ''}`, 'class'); el.lastElementChild.classList.toggle('hidden', !have); }
}

/** Your squads, and those that are still being drilled. They stand at the left edge, whatever the sea does. */
function drawSquads(hud, m, me, hand) {
  const five = (share) => Math.round(share * 20) * 5, wet = (q) => q.haste === 'now' || q.haste === 'lost';
  const units = me.squads.map((q, n) => `<button class="unit${hand?.picked.has(q.id) ? ' on' : ''}${wet(q) ? ' wet' : ''}" data-do="squad:${q.id}" data-tip="squad:${q.id}"><span class="key">${n + 1}</span>${q.busy > 0 ? `<span class="what">${icon('points')}</span>` : q.hold ? `<span class="what">${icon('shield')}</span>` : q.way.length && !q.home ? `<span class="what">${icon('banner')}</span>` : ''}${pic(q.kind)}<s style="--hp:${five(q.men.reduce((a, k) => a + k.hp, 0) / TROOPS[q.kind].hp / m.squadSize(world.me))}%"></s></button>`);
  // Every drill yard trains one squad after the other. The others wait for their turn, and all wait while enemies are at the door
  const taken = new Set(), soon = me.coming.filter((k) => k.what !== 'folk').map((k) => { const waits = taken.has(k.tile); taken.add(k.tile); return `<div class="unit soon${k.held ? ' held' : waits ? ' waits' : ''}" data-tip="drill:${k.id}">${pic(k.what)}<s style="--hp:${five(1 - k.left / k.all)}%"></s></div>`; });
  hud.put(hud.el.fighters, [...units, ...soon].join('') + (me.squads.length > 1 ? small('all', '<b>Q</b>', 'All squads') : '') + (hand?.picked.size ? small('hold', icon('shield'), 'Fortify') : ''));
}

/** The ship at high tide: three offers, and you can take one of them. */
function drawShip(hud, m, me, low) {
  const { ship } = hud.el, first = m.tide === 1, open = !low && !me.took && m.offers.length && (first || hud.sinceHigh > 2.6);
  hud.put(ship, `ship panel${open ? '' : ' hidden'}`, 'class');
  if (open) hud.put(ship, `<h2>${icon('ship')} A ship is here</h2><p>${first ? 'It brings a gift. Choose one:' : 'You can take one offer. It leaves when the sea falls.'}</p>
    ${m.offers.map((k) => `<button class="offer${m.mayTake(world.me, k) ? ' no' : ''}" data-do="take:${k}"><b>${OFFERS[k].name}</b><span class="cost">${costText(m.asks(k), me.stock)}</span><p>${OFFERS[k].says}</p></button>`).join('')}${first ? '' : '<button class="thanks" data-do="refuse">No, thanks</button>'}`);
}
