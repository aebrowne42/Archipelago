// What happens in the match, in words: messages on the left, big letters in the middle, and the signs that the sea gives.
// Every kind of event has an entry here. What each event brings along (`e`) stands in match.js, people.js and fight.js, at tell().
import { time } from 'spritez';
import { isMe, world } from './world.js';
import { icon } from './icons.js';
import { Who, does, goods, who } from './bits.js';
import { BUILDINGS, FINDS, GIFTS, LORE, OFFERS, TIDES } from './numbers.js';

const several = (n, one, many) => (n === 1 ? one : many.replace('#', n));
const height = (i) => world.board.heightAt(world.match.grid.x[i], world.match.grid.z[i]);
const rise = (m, i, html) => world.signs?.rise(m.grid.x[i], height(i) + 0.9, m.grid.z[i], html);
/** Is anybody of yours out there? */
const out = (m) => !world.watch && (() => { const { people, squads } = m.sides[world.me]; return people.some((p) => m.height[p.tile] < 0 && !p.boat) || squads.some((q) => m.height[q.tile] < 0); })();
const my = isMe;

// hud: the screen, m: the match, e: what has happened, me: is it about you? foe: the style for a message about somebody else, at: the hex
const NEWS = {
  low: ({ hud, e }) => { hud.herald('The sea is falling', `${TIDES[e.kind].name}. ${TIDES[e.kind].says}`); hud.warned.clear(); },
  turn: ({ hud }) => hud.omen('The sea turns. From now on it is coming back.'),
  omen({ hud, m, e }) {
    if (e.way === 'falls') hud.omen(e.n ? 'The sea is about to fall!' : 'The sea grows restless. It will fall soon.', e.n ? 'soon' : '');
    else if (e.n && out(m)) hud.herald('The sea is close', 'Somebody of yours is still out there!', true);
    else hud.omen(e.n ? 'The sea is nearly back.' : 'The water rises. Think of the way home!', out(m) ? 'soon' : '');
  },
  high({ hud, m }) {
    const { got } = m.sides[world.me];
    hud.sinceHigh = 0;
    if (hud.watching) return hud.herald('The sea is back');
    if (!got) return;
    hud.herald('The sea is back', got.lost ? several(got.lost, 'One of your people did not come home.', '# of your people did not come home.') : 'Everybody came home. Nobody can reach you now.', got.lost > 0);
    hud.tell(`Carried home: ${goods(got.brought)}`, 'good', null, 'home'); hud.tell(`From your land: ${goods(got.harvest)}`, 'good', null, 'gardens');
    for (const h of m.ready(world.me)) { const { gives } = BUILDINGS[h.type]; if (gives) rise(m, h.tile, `+${m.yieldAt(world.me, h.type, h.tile)}${icon(gives)}`); }
  },
  ship: ({ hud, m }) => { if (m.tide === 1) hud.omen('A ship comes in, and brings a gift!'); },
  took: ({ hud, m, e, me, foe }) => { const { name, says } = OFFERS[e.what]; hud.tell(me ? `<b>${name}</b>: ${says}` : `${Who(m, e.side)} took from the ship: ${name.toLowerCase()}`, me ? 'good' : foe, null, 'ship'); },
  learned: ({ hud, m, e, me, foe }) => { if (me) hud.tell(`<b>${LORE[e.what].name}</b>: ${LORE[e.what].says}`, 'good', null, e.what); else if (world.watch) hud.tell(`${Who(m, e.side)} learned: ${LORE[e.what].name.toLowerCase()}`, foe, null, e.what); },
  brought: ({ e, me }) => { if (me) world.signs?.rise(e.x, world.board.heightAt(e.x, e.z) + 1, e.z, `+${e.amount}${icon(e.good)}`); },
  swept: ({ hud, e, me, at }) => { if (me) hud.tell(e.person ? 'The sea has taken one of your people' : 'The sea has taken soldiers of yours', 'bad', at, 'wave'); },
  slain: ({ hud, me, at }) => { if (me) hud.tell('One of your people was killed', 'bad', at); },
  wary({ hud, m, me, at }) { if (me && hud.waryAt !== m.tide) { hud.waryAt = m.tide; hud.tell('Enemies are near, so your people keep away. Let a squad stand guard there!', '', at, 'spears'); } },      // once in every tide
  scared: ({ hud, me, at }) => { if (me) hud.tell('Somebody runs from danger', 'bad', at, 'crab'); },
  empty: ({ hud, m, e }) => { if (!FINDS[e.kind].floats && m.sides[world.me].people.some((p) => p.last === e.find && !p.self)) hud.tell(`${FINDS[e.kind].name}: nothing left`, '', e.tile, 'check'); },
  moon: ({ hud, m, e, me, foe }) => { if (!me) hud.tell(`${Who(m, e.side)} moved the moon: a ${TIDES[m.sea.kind].name.toLowerCase()} is coming`, foe, null, m.sea.kind); },

  // ---- war. What the others do to each other is only told when it is important
  march({ hud, m, e, foe }) {
    const { side, against } = e, name = Who(m, side);
    if (my(against)) { const text = e.light ? `${name} ${does(m, side, 'comes', 'come')} to put out your light!` : `${name} ${does(m, side, 'gathers', 'gather')} an army against you!`; hud.tell(text, 'bad', e.tile, 'banner'); hud.omen(text, 'bad'); world.sound?.play('horn', { pitch: 0.9 }); }
    else hud.tell(e.light ? `${name} ${does(m, side, 'wants', 'want')} to put out the light of ${who(m, against)}` : `${name} ${does(m, side, 'marches', 'march')} against ${who(m, against)}`, foe, e.tile, 'banner');
  },
  broken: ({ hud, m, e, me, at }) => { if (world.watch) { if (e.side) hud.tell(e.by ? `${Who(m, e.by)} beat a squad of ${who(m, e.side)}` : `${Who(m, e.side)} lost a squad${e.how === 'swept' ? ' to the sea' : ''}`, `foe s${e.by || e.side}`, at, 'banner'); } else if (me || my(e.by)) hud.tell(me ? 'One of your squads is gone' : `You have beaten a squad of ${who(m, e.side)}`, me ? 'bad' : 'good', at, 'banner'); },
  battered({ hud, m, e, me }) {
    if (!me || hud.batteredAt > time.now - 7) return;
    const h = m.house[e.tile];
    hud.batteredAt = time.now;
    if (h) { hud.tell(`${Who(m, e.by)} ${does(m, e.by, 'attacks', 'attack')} your ${BUILDINGS[h.type].name}!`, 'bad', e.tile); world.sound?.play('horn'); }
  },
  ruined({ hud, m, e, me }) {
    if (e.what === 'hall') return;                                                                  // that is told below
    if (world.watch) hud.tell(`${Who(m, e.by)} tore down a building of ${who(m, e.side)}: ${BUILDINGS[e.what].name.toLowerCase()}`, `foe s${e.by}`, e.tile, 'home');
    if (me) hud.tell(`${Who(m, e.by)} tore down your ${BUILDINGS[e.what].name}`, 'bad', e.tile, 'home');
    if (my(e.by)) { const got = goods(e.spoils, ''); hud.tell(`You tore down their ${BUILDINGS[e.what].name}${got && `: ${got}`}`, 'good', e.tile, 'home'); if (got) rise(m, e.tile, got); }
  },
  fallen({ hud, m, e, me }) {
    if (m.over) return;                                                                             // then the last page tells it
    if (me) { hud.herald('Your Hall has fallen', `${Who(m, e.by)} tore it down. You can stay and watch how it ends.`, true); hud.tell(`${Who(m, e.by)} tore down your Hall`, 'bad', e.tile, 'home'); return; }
    const name = who(m, e.side), mine = my(e.by);
    hud.herald(`The Hall of ${name} has fallen`, mine ? `${goods(e.spoils)} from the stores are yours. Now the island is nobody’s: send a squad there!` : `${Who(m, e.by)} tore it down. Now the island is nobody’s.`);
    hud.tell(`${mine ? 'You' : Who(m, e.by)} tore down the Hall of ${name}. A squad can take the island, with everything on it`, mine ? 'good' : `foe s${e.by}`, e.tile, 'home');
  },
  claimed({ hud, m, e, me, foe }) {
    const isle = m.isles[e.isle], gift = GIFTS[isle.name], name = isle.home ? `the island of ${who(m, isle.home)}` : `<b>${gift.name}</b>`;
    if (me) hud.tell(isle.home ? `${name.replace('the', 'The')} is yours now, with everything on it` : `${name} is yours: ${gift.amount} ${gift.gives} at every high tide`, 'good', isle.middle, 'banner');
    else if (my(e.from)) hud.tell(`${Who(m, e.side)} took ${name} from you`, 'bad', isle.middle, 'banner');
    else if (isle.home || e.from || world.watch) hud.tell(`${Who(m, e.side)} took ${name}${e.from ? ` from ${who(m, e.from)}` : ''}`, foe, isle.middle, 'banner');
  },

  // ---- friends
  agreed({ hud, m, e, me }) { if (world.party && !me && e.on && m.phase === 'high') hud.tell(`${Who(m, e.side)} has nothing left to do. When you are ready too, press <b>Enter</b>`, `foe s${e.side}`, null, 'wave'); },
  led({ hud, m, e, me, foe }) { if (!me) hud.tell(e.mind ? `${Who(m, e.side)} is gone. The computer ${e.mind === 'keeper' ? 'looks after the island' : 'plays on'}` : `${Who(m, e.side)} is back`, foe, null, 'person'); },

  // ---- lighthouses
  built: ({ hud, m, e, me, foe }) => { if (!me && e.what === 'light' && m.house[e.tile]?.stage < 3) hud.tell(`The Great Lighthouse of ${who(m, e.side)}: stage ${m.house[e.tile].stage} of 3`, foe, e.tile, 'light'); },
  lit({ hud, m, e, me }) {
    const which = m.phase === 'low' ? 'next' : 'coming', name = who(m, e.side), [friend] = m.others(e.side).filter((k) => !my(k) && !m.lit(k)), many = m.in.filter((k) => m.lit(k)).length;
    if (world.watch) { hud.herald(many > 1 ? `${many === 2 ? 'Two' : 'Three'} lighthouses shine` : `The lighthouse of ${name} shines`, many > 1 ? 'If more than one still shines when the sea is back, the one with the least damage wins.' : `If it still shines at the end of the ${which} low tide, it is over. The others stand together against it.`); hud.tell(`The lighthouse of ${name} shines`, `foe s${e.side}`, e.tile, 'light'); return; }
    if (many > 1) { hud.herald(`${many === 2 ? 'Two' : 'Three'} lighthouses shine`, 'If more than one still shines when the sea is back, the one with the least damage wins.', !me); hud.tell('More than one lighthouse shines: the one with the least damage wins', 'bad', e.tile, 'light'); return; }
    hud.herald(me ? 'Your lighthouse shines' : `The lighthouse of ${name} shines`, me ? `Guard it through the ${which} low tide, and you have won. The others now stand together against you!` : `Put it out before the ${which} low tide is over, or all is lost!${friend ? ` ${Who(m, friend)} ${does(m, friend, 'stands', 'stand')} with you.` : ''}`, !me);
    hud.tell(me ? `Guard your lighthouse through the ${which} low tide!` : `Put out the lighthouse of ${name} at the ${which} low tide!`, me ? 'good' : 'bad', e.tile, 'light');
  },
  dimmed({ hud, m, e, me, foe }) {
    const name = who(m, e.side), mine = my(e.by);
    if (me) hud.herald('Your light has gone out', `${Who(m, e.by)} tore down a stage. You can build it up again.`, true); else if (mine) hud.herald('The light is out', `${goods(e.spoils)} for you. And the truce is over.`);
    hud.tell(me ? 'Your lighthouse has lost a stage' : mine ? `You put out the light of ${name}` : `${Who(m, e.by)} put out the light of ${name}`, me ? 'bad' : mine ? 'good' : foe, e.tile, 'light');
  },
};

export function news(hud, e) {
  const m = hud.match, at = e.x !== undefined ? m.grid.at(e.x, e.z) : e.tile ?? null;
  NEWS[e.type]?.({ hud, m, e, me: my(e.side), foe: `foe s${e.side}`, at });
}
