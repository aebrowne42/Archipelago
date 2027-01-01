// Little hints for the first tides, one at a time. `when` says when a hint is shown, `until` when it is no longer needed.
import { icon } from './icons.js';
import { OMENS, RIVALS } from './numbers.js';
import { who } from './bits.js';
import { yours } from './people.js';
import { world } from './world.js';

const mine = (m) => m.sides[world.me], people = (m) => mine(m).people, high = (m) => m.phase === 'high', low = (m) => m.phase === 'low';
const built = (m) => m.houses(world.me).length > 1 || m.dikes.length;
const busy = (m) => people(m).some((p) => p.find && !p.boat && !p.self);      // is somebody out there whom you have sent?
const dusk = (m) => low(m) && m.clock > m.sea.seconds * 0.58;
/** The gentle neighbour with whom everybody watches the sea. With friends, that can be any character. */
const watcher = (m) => { const side = m.seats.findIndex((s) => RIVALS[s.mind]?.helps) + 1; return side ? who(m, side) : 'a gentle neighbour'; };
const asks = (m) => m.finds.some((f) => f.asks);                                  // pearls that nobody fetches without a click

export const HINTS = [
  { id: 'first build', when: (m) => m.tide === 1, until: built, text: 'Choose a building below, then a hex that lights up. Your people go there and <b>build it by themselves</b>. A sawpit next to the woods is a good beginning.' },
  { id: 'by themselves', when: (m) => m.tide < 3 && high(m) && built(m) && people(m).some((p) => p.boat && p.self), until: low, more: true, text: 'Whoever has nothing to build fetches <b>food and timber by themselves</b>: now by boat, and on foot when the sea is out. They are careful, and come home in time.' },
  { id: 'crates', when: (m) => m.tide < 4 && high(m) && asks(m) && (m.waits || m.rest > OMENS.falls[0] + 6), until: (m) => !asks(m) || (!m.waits && m.rest < OMENS.falls[0]), text: 'A crate with a <b>pearl</b> floats past. For pearls your people wait for you: <b>click it</b>, and somebody rows out.' },
  { id: 'more to do', when: (m) => m.tide === 1 && high(m) && built(m) && !m.cargo.length && (m.waits || m.rest > OMENS.falls[0]), until: (m) => mine(m).coming.length || mine(m).lore.length > mine(m).born, text: 'There is more you can do: call a <b>newcomer</b>, muster a second <b>squad</b>, take a <b>lesson</b>. All of it works at any time, also while the sea is out.' },
  { id: 'signs', when: (m) => m.tide === 1 && high(m) && !m.waits && m.rest < OMENS.falls[0], until: low, more: true, text: 'The sea falls and comes back <b>by itself</b>. Nobody knows exactly when, but it always gives signs: the bell of the buoy, restless waves, and the light. It falls at dawn. You can <b>send people ahead</b>: click a pearl on the sea floor, and somebody waits at the shore.' },
  { id: 'let it fall', when: (m) => m.tide === 1 && high(m) && m.waits && built(m) && !mine(m).agreed, until: low, text: 'In this match the sea waits. When you are ready, press <b>Enter</b>, or click <b>Let the sea fall</b> at the top.' },
  { id: 'fetch pearls', when: (m) => m.tide < 4 && low(m) && !dusk(m) && asks(m) && people(m).some(yours), until: (m) => busy(m) || dusk(m), text: 'The sea floor falls dry! Your people fetch food and timber. <b>Pearls</b> lie farther out: <b>click a sign with a pearl</b>. Each click sends one person, who goes back and forth until nothing is left.' },
  { id: 'take islands', when: (m) => m.tide < 3 && low(m) && !dusk(m) && m.sea.kind !== 'small', until: (m) => m.isles.some((k) => !k.home && k.owner === world.me) || mine(m).squads.some((q) => q.goal), text: 'Now your soldiers can cross too. Click a <b>squad</b> on the left (or press 1), then click a <b>little island</b>. That is one order. Then comes the next squad. Whoever holds an island gets its gift at every high tide.' },
  { id: 'fortify', when: (m) => low(m) && m.tide > 1 && !dusk(m) && mine(m).squads.some((q) => !q.hold && !q.way.length && m.isle[q.tile] > 2 && m.owner[q.tile] === world.me), until: (m) => mine(m).squads.some((q) => q.hold), more: true, text: 'Should a squad <b>stay</b> and guard its little island? Choose it and press <b>F</b>. Then nobody can lure it out on the sea floor, and it has cover from arrows. Spears are the best at this.' },
  { id: 'back', when: (m) => dusk(m) && busy(m) && !m.careful(world.me), until: (m) => high(m) || !busy(m), text: `The sea is coming back, and whoever you have <b>sent</b> gets <b>greedy</b>: now they fill their baskets to the brim. When a sign turns <b>red</b>, they will not make it home alone. Click it! Or ring the <b>bell</b> ${icon('bell')} for everybody.` },
  { id: 'helped', when: (m) => dusk(m) && busy(m) && mine(m).skill.helped, until: high, get text() { return `The sea is coming back. With ${watcher(world.match)} around, everybody <b>watches the sea</b> and comes home in time, also those you have sent. Your soldiers do not: keep an eye on them.`; } },
  { id: 'grow', when: (m) => m.tide === 2 && high(m), until: low, more: true, text: 'Everything they carried home is yours. <b>Cottages</b> bring more people, a <b>drill yard</b> makes room for more squads, <b>fields</b> feed them all. More hands also build faster.' },
  { id: 'neighbours', when: (m) => m.tide === 3 && high(m), until: low, more: true, text: 'Your neighbours also fight <b>each other</b>. At the top right you see what they are up to: click a name to look at their island. Whoever wants peace builds a <b>tower</b>. Whoever wants war gets half of what everything cost that they tear down.' },
  { id: 'great', when: (m) => m.sea.kind === 'great' && high(m) && m.tide > 2, until: low, more: true, text: 'The coming tide is <b>great</b>: the whole sea floor falls dry, with the richest finds. But armies can cross too. Keep soldiers close to home, or strike first.' },
  { id: 'light', when: (m) => m.tide === 5 && high(m), until: low, more: true, text: 'There are two ways to win: tear down the <b>Halls</b> of both neighbours, or build the <b>Great Lighthouse</b> in three stages and guard it through one whole low tide. While it shines, the others stand together against you.' },
];
