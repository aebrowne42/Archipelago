// The little window next to the mouse: what a card costs, what a sign means, whether there is time enough.
import { icon } from './icons.js';
import { BUILDINGS, FINDS, GIFTS, LORE, MOON_COSTS, PEOPLE, RIVALS, TIDES, TROOPS } from './numbers.js';
import { SIZES, dryTimes } from './tide.js';
import { crewOf, doneAt, feared, fetched, leaveBy, yours } from './people.js';
import { costText, folk, reason, who } from './bits.js';
import { mood } from './foes.js';
import { dugIn } from './fight.js';
import { isMe, world } from './world.js';

/** What a thing on the screen is about: `what` is its data-tip. */
export function aboutThing(hud, what) {
  const [verb, x] = what.split(':'), m = hud.match ?? world.match, side = world.me, me = m.sides[side], low = m.phase === 'low', land = m.harvest(side);
  const box = (title, text = '', cost = null, why = '') => `<h3>${title}</h3>${cost ? `<div class="price">${costText(cost, me.stock)}</div>` : ''}${text ? `<div>${text}</div>` : ''}${reason(why)}`, soon = (g) => `<br><small>Your land gives ${land[g]} when the sea is back.</small>`;
  return {
    food: () => box('Food', `For newcomers, squads and some buildings.${soon('food')}`), timber: () => box('Timber', `For everything you build.${soon('timber')}`), pearls: () => box('Pearls', `For lessons, the moon and the lighthouse. Most of them lie far out.${soon('pearls')}`),
    people: () => box('Your people', `They build by themselves, and whoever has nothing to build fetches food and timber from your waters. For pearls they wait for your click: ${hud.free} of ${me.people.length} are ready to go.<br><small>There is room for ${m.room(side)}. Cottages make more room.</small>`),
    squads: () => box('Your squads', `${m.squadsSoon(side)} of ${m.squadRoom(side)}. Drill yards make room for more.<br><small>At high tide they rest: on your own land their wounds heal, and new soldiers join them.</small>`),
    clock: () => box(TIDES[m.sea.kind].name, `${TIDES[m.sea.kind].says}<br><small>The dashed line shows how far the sea falls. Nobody can tell you exactly when it turns, but it gives signs before it does.</small>`),
    rival: () => aboutFoe(m, Number(x)), map: () => box('The islands', `Click: go there.<br>${world.hand.picked.size ? 'Right click: send the chosen squads there.' : '<small>With a chosen squad, a right click sends it there.</small>'}`),
    lore: () => box('Lessons', 'Ten things your people can learn. Each one makes the next dearer. L', m.lorePrice(side)), learn: () => box(LORE[x].name, LORE[x].says, m.knows(side, x) ? null : m.lorePrice(side), m.knows(side, x) ? 'You know this' : ''),
    pause: () => (world.party ? box('Options', 'Sounds, music, and leaving. Escape') : box('Pause', 'Escape')), help: () => box('How to play', world.party ? 'The match goes on while you read.' : 'Time stands still while you read.'), undo: () => box('Take back', 'Takes back the last thing that is not finished yet, and pays you back everything. Backspace'),
    out: () => (world.party ? aboutVote(m) : box('Let the sea fall', m.waits ? 'From then on time runs, until the sea is back. Enter' : 'It falls by itself in a while. This is for whoever has nothing left to do. Enter')),
    bell: () => box(me.bell ? 'Stop the bell' : 'Ring the bell', me.bell ? 'Everybody goes back to what they were doing.' : `Everybody leaves the sea floor at once: people run home, squads go to the nearest dry land.${low ? '' : '<br><small>There is nothing to ring it for while the sea is high.</small>'}`), all: () => box('All squads', 'Choose all of them. The next click sends them somewhere together. Q'),
    hold: () => box('Fortify', 'The chosen squads stay on their island, and nobody can lure them away. After a moment they have cover: hardly an arrow gets through the shields of spears. Bows and stilt walkers get less cover, and stilt walkers catch archers better when they are free. An order to go somewhere else ends it. F'),
    speed: () => box(Number(x) ? `${x}× as fast` : 'Stop the time', 'Slower: Q. Faster: E'),
    build: () => { const b = BUILDINGS[x], stage = m.houses(side, 'light')[0]?.stage; return box(b.name, b.says + (x === 'light' && stage ? `<br><small>Stage ${stage} of 3 stands.</small>` : ''), x === 'light' && stage === 3 ? null : m.price(side, x), m.mayBuild(side, x)); },
    welcome: () => box('Newcomer', 'Somebody moves in, and builds and gathers for you.', PEOPLE.costs, m.mayWelcome(side)),
    muster: () => { const t = TROOPS[x]; return box(t.name, `${t.says}<br><small>${m.squadSize(side)} soldiers. Good against ${TROOPS[t.beats].name.toLowerCase()}. The Hall and every drill yard train one squad after the other.</small>`, t.cost, m.mayMuster(side, x)); },
    moon: () => box(Number(x) > 0 ? 'A greater tide' : 'A smaller tide', 'Moves the moon for the coming tide. Once at every high tide.', { pearls: MOON_COSTS }, m.mayMove(side, Number(x))),
    drill: () => { const k = me.coming.find((c) => c.id === Number(x)); return k ? aboutComing(m, k) : ''; },
    squad: () => { const q = me.squads.find((k) => k.id === Number(x)); return q ? aboutSquad(hud, q, true) : ''; },
  }[verb]?.() ?? '';
}

/** With friends the sea only falls early when everybody agrees. */
function aboutVote(m) {
  const all = m.humans.filter((k) => m.in.includes(k)), yes = all.filter((k) => m.sides[k].agreed), no = all.filter((k) => !m.sides[k].agreed && k !== world.me);
  return `<h3>${m.sides[world.me].agreed ? 'You are ready' : 'Let the sea fall'}</h3><div>${m.waits ? 'The sea falls when everybody is ready.' : 'It falls by itself in a while, or as soon as everybody is ready.'} Enter</div><small>${yes.length} of ${all.length} ${yes.length === 1 ? 'is' : 'are'} ready.${no.length ? ` Not yet: ${no.map((k) => who(m, k)).join(', ')}.` : ''}</small>`;
}

/** One of your two neighbours: what kind of people they are, and what they are doing right now. */
function aboutFoe(m, side) {
  const f = folk(m, side), s = m.sides[side], [words] = mood(m, side), isles = m.isles.filter((k) => k.owner === side && !k.home).length;
  if (s.out) return `<h3>${f.name}</h3><div>Their Hall fell in tide ${s.out}.</div><small>Click: look at the island</small>`;
  if (world.watch) { const list = s.squads.reduce((n, q) => ({ ...n, [q.kind]: (n[q.kind] ?? 0) + 1 }), {}); return `<h3>${f.name}</h3><div>Temper: ${RIVALS[m.seats[side - 1].mind]?.title.toLowerCase() ?? '-'}.</div><div>Squads: ${Object.entries(list).map(([k, n]) => `${n} ${TROOPS[k].name.toLowerCase()}`).join(', ') || 'none'}. Little islands: ${isles}.</div><div>Lessons: ${s.lore.map((k) => LORE[k].name.toLowerCase()).join(', ') || 'none yet'}.</div><small>Click: look at their island</small>`; }
  return `<h3>${f.name}</h3><div>${f.says}</div><div>${s.squads.length} ${s.squads.length === 1 ? 'squad' : 'squads'}, ${isles} ${isles === 1 ? 'little island' : 'little islands'}. Now: ${words}</div><small>Whoever attacks them makes them angry. After a few tides they forgive.<br>Click: look at their island</small>`;
}
/** A newcomer or a squad that is not there yet. */
function aboutComing(m, k) {
  const first = m.sides[world.me].coming.find((c) => c.what !== 'folk' && c.tile === k.tile) === k;
  return `<h3>${k.what === 'folk' ? 'A newcomer' : TROOPS[k.what].name}</h3>${k.held ? '<div class="bad">Nobody can train while enemies are at the door.</div>' : `<div>${k.what === 'folk' ? 'On the way to you.' : first ? 'They are being trained.' : 'They wait until the squad before them is ready. Another drill yard trains at the same time.'}</div>`}<small>Right click on the round sign: take it back. You get everything back.</small>`;
}

function aboutSquad(hud, q, mine) {
  const t = TROOPS[q.kind], against = Object.values(TROOPS).find((k) => k.beats === q.kind);
  return `<h3>${mine ? `Squad ${hud.match.sides[world.me].squads.indexOf(q) + 1}: ` : ''}${t.name}${q.side && !mine ? ` of ${who(hud.match, q.side)}` : ''}</h3><div>${q.men.length} soldiers. ${t.beats ? `Good against ${TROOPS[t.beats].name.toLowerCase()}, bad against ${against.name.toLowerCase()}.` : ''}</div>${q.hold ? `<div class="${mine ? 'good' : ''}">Fortified: they do not leave their island${dugIn(hud.match, q) ? (q.kind === 'spears' ? ', and hardly an arrow gets through their shields' : ', and have some cover from arrows') : ''}.</div>` : ''}${mine && q.haste === 'now' ? '<div class="bad">Get off the sea floor! R</div>' : ''}${mine ? `<small>${world.hand.picked.has(q.id) ? 'Click where they should go. Click them again to let them go.' : `${q.way.length && !q.home ? 'They are on the way. ' : ''}Click them, then click where they should go.`}</small>` : ''}`;
}

/** Is there time enough for a trip to this find? In words, or in seconds for whoever has switched on the clock. */
function timeFor(hud, f, at) {
  const m = hud.match, spare = leaveBy(m, world.me, f) - doneAt(m, f, at), now = Math.max(0, m.now);
  return spare < 0 ? '<div class="bad">Too late for that one.</div>' : hud.options.clock ? `<div>${Math.round(at - now)} s to get there, ${Math.round(spare)} s to spare</div>` : spare < 14 ? '<div>It will be close.</div>' : '<div>There is time enough.</div>';
}

function aboutFind(hud, f, h) {
  if (world.watch) return `<h3>${FINDS[f.kind].name}</h3><div>${FINDS[f.kind].each}${icon(FINDS[f.kind].gives)} for each trip, ${f.left} ${f.left === 1 ? 'trip' : 'trips'} left</div>`;
  const m = hud.match, plan = FINDS[f.kind], { people, shuns } = m.sides[world.me], party = people.filter((p) => p.find === f.id).length, low = m.phase === 'low';
  const note = shuns?.includes(f.id) ? 'You called them back, so nobody goes there by themselves any more. Click to send somebody.' : `${fetched(m, world.me, f) ? (feared(m, world.me, m.grid.x[f.tile], m.grid.z[f.tile]) ? 'Danger is near, so nobody goes there by themselves. A squad of yours could stand guard.' : 'Your people fetch this by themselves. A click sends one more.') : 'Nobody goes there without your click.'}${party && !f.haste ? ' Right click: call them back' : ''}`;
  const say = f.haste === 'now' || f.haste === 'lost' ? '<div class="bad"><b>They will not make it. Click to call them home!</b></div>' : f.haste ? '<div>The sea is near. They come home by themselves.</div>'
    : h.at === Infinity ? `<div class="bad">Nobody gets there ${low ? 'now' : 'at the coming tide'}.</div>` : h.at === undefined ? (party ? '' : people.some(yours) ? '<div>Everybody is out. Whoever is home first goes there next.</div>' : '<div class="bad">Nobody is free.</div>') : f.floats ? '<div>Somebody takes a boat and brings it home.</div>' : `${low ? '' : `<div>${party ? `${party} will go there.` : 'It lies on the sea floor. Whoever you send waits at the shore.'}</div>`}${timeFor(hud, f, h.at)}`;
  return `<h3>${plan.name}</h3><div>${plan.each}${icon(plan.gives)} for each trip, ${f.left} ${f.left === 1 ? 'trip' : 'trips'} left</div>${say}${f.haste === 'now' || f.haste === 'lost' ? '' : `<small>${note}</small>`}`;
}

/** Is there a reason why your squads would not attack them? */
const war = (m, side) => (m.truce(world.me, side) ? `<div>You and ${who(m, side)} stand together until the light goes out.</div>` : '');

function aboutHouse(hud, b) {
  const m = hud.match, { hand } = world, mine = isMe(b.side), others = !!b.side && !mine, hp = Math.round(b.hp / b.max * 100), { gives } = BUILDINGS[b.type], title = `<h3>${BUILDINGS[b.type].name}${others ? ` of ${who(m, b.side)}` : ''}</h3>`, attack = others && hand.picked.size ? war(m, b.side) || '<div class="good">Click to tear it down. Half of what it cost is yours.</div>' : '';
  if (!b.side) return `${title}<div>Nobody lives here any more. Take the island, and it works for you.</div>`;
  if (b.site) { const crew = mine ? crewOf(m, b).length : 1; return `${title}<div>${b.stage ? `Stage ${b.stage + 1}. ` : ''}Being built: ${Math.round((1 - b.site.left / b.site.work) * 100)}%</div>${mine ? `<div class="${crew ? '' : 'bad'}">${crew ? `${crew} ${crew === 1 ? 'person works' : 'people work'} on it.` : 'Waits until somebody is free.'}</div><small>Right click: take it back. You get everything back.</small>` : ''}${attack}`; }
  return `${title}${(mine || world.watch) && gives ? `<div>Gives ${m.yieldAt(b.side, b.type, b.tile)} ${gives} at every high tide</div>` : b.stage ? `<div>Stage ${b.stage} of 3</div>` : ''}${hp < 100 ? `<div class="bad">${hp}% left</div>` : ''}${attack}`;
}

/** What is under the mouse on the map. */
export function aboutPlace(hud) {
  const m = hud.match, { hand } = world, h = hand?.hover, low = m?.phase === 'low';
  if (!h || h.tile < 0) return '';
  if (hand.mode) {
    const gain = hand.gains?.get(h.tile);
    return h.ok ? `<h3>${BUILDINGS[hand.mode].name}</h3><div>${gain?.[1] ? `<span class="${gain[0] > 0 ? 'good' : 'bad'}">${gain[0] > 0 ? '+' : ''}${gain[0]} ${gain[1]}</span> at every high tide` : hand.mode === 'dike' ? 'This hex becomes land' : 'Click to build it here'}</div>${m.kind[h.tile] === 'wood' ? '<small>Trees are felled: +3 timber, once.</small>' : ''}` : `<div class="bad">${m.mayBuild(world.me, hand.mode, h.tile) || 'Not here'}.</div>`;
  }
  if (h.find && !hand.aims(h)) return aboutFind(hud, h.find, h);
  if (h.coming) return aboutComing(m, h.coming);
  if (h.squad) return aboutSquad(hud, h.squad, h.mine) + (h.mine || !hand.picked.size ? '' : war(m, h.squad.side) || '<div class="good">Click to attack</div>');
  if (h.house) return aboutHouse(hud, h.house);
  if (h.isle) {
    const isle = m.isles[h.isle], gift = GIFTS[isle.name], whose = isMe(isle.owner) ? 'It is yours.' : `${isle.owner ? `It belongs to ${who(m, isle.owner)}.` : 'It is nobody’s.'} A squad takes it by standing there for a moment.`;
    return `<h3>${gift ? gift.name : `The island of ${who(m, isle.home)}`}</h3><div>${gift ? `${gift.amount} ${gift.gives} at every high tide for whoever holds it.` : 'Their Hall has fallen. Whatever still stands works for whoever holds the island.'}</div><small>${whose}</small>`;
  }
  if (hand.picked.size) return h.at === Infinity ? '<div class="bad">They cannot get there at this tide.</div>' : h.at !== undefined ? `<div>${low ? (hud.options.clock ? `${Math.round(h.at - m.clock)} s to get there` : 'Click to go there') : h.at > 0.1 ? 'They go as soon as the sea is out' : 'Click to go there'}</div>` : '';
  if (!low && m.kind[h.tile] === 'sea' && performance.now() - hud.stillSince > 600) { const size = SIZES.find((k) => dryTimes({ depth: TIDES[k].depth - 0.12, seconds: 1 }, m.height[h.tile])[0] < 1); return size ? `<small>Falls dry at a ${TIDES[size].name.toLowerCase()}${size === 'great' ? '' : ' or a greater one'}</small>` : '<small>Never falls dry</small>'; }
  return '';
}
