// All the numbers of the game in one place. Nothing here is holy: change one, press Play, and see what it does.

// ---- the sea ----
export const STEP = 0.55;      // how many metres one level of the sea floor is
// `depth` is how far the sea falls, in levels. Hexes that lie higher than that fall dry.
export const TIDES = {
  small: { name: 'Small tide', depth: 1.5, seconds: 80, says: 'Only the beaches fall dry.' },
  middle: { name: 'Middle tide', depth: 2.5, seconds: 115, says: 'Sandbars reach the little islands, and for a while your neighbours too.' },
  great: { name: 'Great tide', depth: 3.6, seconds: 150, says: 'The whole sea floor falls dry. Armies can cross.' },
};
export const MOON_FIRST = ['middle', 'middle'];               // the first tides
export const MOON = ['great', 'middle', 'small', 'middle'];   // and then these, again and again

// ---- the hidden clock ----
// The sea falls and rises by itself, and nobody sees this clock. How long is it high, in seconds? The first time, the second time,
// and from then on a little longer every time, because there is more and more to do.
export const HIGH = { first: 90, second: 32, more: 6, most: 90 };
export const EARLY = [0.75, 0.85, 0.95];    // the first low tides are shorter than it says above
// The sea gives signs before it turns. Before it falls: so many seconds. Before it is back: such a share of the whole low tide.
export const OMENS = { falls: [20, 8], rises: [0.3, 0.14] };
// The pace you can choose at the title. `longer`: everything the sea does takes so much longer. `waits`: it only falls when you say so.
export const PACE = {
  lively: { name: 'Lively', longer: 1, says: 'The sea falls by itself, soon at first and later in the game after a minute or more.' },
  relaxed: { name: 'Relaxed', longer: 1.4, says: 'The sea falls by itself, but every tide is nearly half as long again.' },
  waits: { name: 'The sea waits for you', longer: 1, waits: true, says: 'At high tide no time runs. The sea only falls when you press Enter.' },
};

export const SEE_DOWN = 1.6;   // so many levels deep you can look through the water

// How deep the water may be for somebody to walk through it, in levels
export const WADE = { feet: 0.08, boots: 0.55, stilts: 0.95 };
export const WET = 0.65;       // how fast somebody is who wades, compared with dry ground
export const GRACE = 0.3;      // this much deeper, and the sea takes them

// ---- things on the sea floor ----
// `each` is one load, `loads` how many there are, `work` the seconds to fill a basket. `from` and `to`: how deep it lies.
export const FINDS = {
  mussels: { name: 'Mussels', gives: 'food', each: 2, loads: 4, work: 3, from: -1.4, to: -0.35 },
  driftwood: { name: 'Driftwood', gives: 'timber', each: 2, loads: 4, work: 3, from: -1.4, to: -0.35 },
  pool: { name: 'Fish pool', gives: 'food', each: 3, loads: 5, work: 4, from: -2.35, to: -1.3 },
  wreck: { name: 'Shipwreck', gives: 'timber', each: 3, loads: 6, work: 4, from: -2.35, to: -1.3 },
  oysters: { name: 'Oyster bank', gives: 'pearls', each: 1, loads: 4, work: 4, from: -2.35, to: -1.2 },
  clam: { name: 'Giant clam', gives: 'pearls', each: 2, loads: 3, work: 5, from: -3.4, to: -2.3 },
  chest: { name: 'Drowned chest', gives: 'pearls', each: 6, loads: 1, work: 6, from: -3.4, to: -1.5 },
  // These float past at high tide. Somebody rows out and hauls them in
  shoal: { name: 'Shoal of fish', gives: 'food', each: 2, loads: 3, work: 3, floats: true },
  barrel: { name: 'Barrel of salted fish', gives: 'food', each: 4, loads: 1, work: 1.5, floats: true },
  planks: { name: 'Drifting planks', gives: 'timber', each: 4, loads: 1, work: 1.5, floats: true },
  crate: { name: 'Sealed crate', gives: 'pearls', each: 1, loads: 1, work: 2, floats: true },
};
// What floats past every island: these at once, then one more every so many seconds, picked from `more`. Nothing new comes in the last seconds before the sea falls.
export const DRIFT = { first: ['shoal', 'planks', 'barrel'], more: ['planks', 'planks', 'barrel', 'barrel', 'shoal', 'crate'], every: 10, last: 9, near: 6 };
// How many of each lie on every third of the map, by tide. All three always get the same.
export const LAID = {
  small: { mussels: 4, driftwood: 4 },
  middle: { mussels: 3, driftwood: 3, pool: 2, wreck: 2, oysters: 2 },
  great: { mussels: 3, driftwood: 3, pool: 3, wreck: 3, oysters: 2, clam: 2 },
};

// ---- people ----
export const PEOPLE = {
  first: 5,          // who lives in the Hall when the game begins
  room: 7,           // and for how many there is room without a cottage
  least: 3,          // so many come back by themselves at every high tide
  speed: 1.5,        // metres per second. A hex is 1.73 metres wide
  row: 2.4,          // and in a boat
  loaded: 0.88,      // how fast they are with a full basket, compared with that
  brim: 2.5,         // when the sea comes back they get greedy: two loads in one basket, which takes 2.5 times as long
  warning: 7,        // so many seconds at least you have to call them home, once their sign is red
  hp: 16,
  costs: { food: 8 },
  moveIn: 5,         // seconds until a newcomer is there
  crew: 3,           // so many can work on one building
  start: { food: 24, timber: 50, pearls: 5 },
};

// What your people do without being told: they build, and whoever has nothing to build fetches these goods from your own waters (that is everything closer to your Hall
// than to any other): on foot at low tide, by boat at high tide. On their own they are careful: not greedy, home in time, and never close to enemies.
// For everything else they wait for your click. Add 'pearls', and they fetch those too. With an empty list, [], every trip needs a click.
// `rest`: seconds they stand around before they go. `care`: seconds they keep in reserve before the sea is back. `fear`: metres they keep from enemies,
// unless a squad of yours is as close to them as `guard`. `crowd`: so many at most at one find.
export const ALONE = { goods: ['food', 'timber'], rest: 1.5, care: 6, fear: 7, guard: 4.2, crowd: 2 };

// ---- buildings ----
// `work`: how many seconds one person needs to build it. Two need half as long.
// `dearer`: every one you already have makes the next so much more expensive.
// `gives` at every high tide: `base`, plus `more` for every neighbour of the kind `next`.
export const BUILDINGS = {
  hall: { name: 'Hall', hp: 3000, says: 'The heart of an island. If it falls, everybody who lives there is gone. When enemies land, people hide inside and shoot from it.' },
  cottage: { name: 'Cottage', cost: { timber: 14 }, dearer: 3, work: 12, hp: 240, room: 2, says: 'Two people move in as soon as it stands.' },
  field: { name: 'Field', cost: { timber: 11 }, work: 8, hp: 120, gives: 'food', base: 5, next: 'field', more: 1, says: 'Food at every high tide. Fields like to lie next to each other.' },
  sawpit: { name: 'Sawpit', cost: { timber: 10 }, work: 9, hp: 160, gives: 'timber', base: 4, next: 'wood', more: 1, says: 'Timber at every high tide, more for every wood next to it.' },
  racks: { name: 'Oyster racks', short: 'Oysters', cost: { timber: 16, food: 6 }, work: 11, hp: 140, gives: 'pearls', base: 2, next: 'sea', per: 3, more: 1, says: 'Two pearls at every high tide. Three, where at least three sides are sea.' },
  yard: { name: 'Drill yard', cost: { timber: 20 }, work: 15, hp: 320, squads: 2, says: 'Room for two more squads. Every yard trains one after the other, and so does the Hall.' },
  tower: { name: 'Watchtower', short: 'Tower', cost: { timber: 20, food: 6 }, work: 18, hp: 420, range: 5.6, damage: 7, says: 'Shoots at enemies who come close. Shoots farther from a hill.' },
  dike: { name: 'Dike', cost: { timber: 12 }, work: 14, hp: 150, says: 'Makes a shallow hex next to your land dry for good. Win land from the sea!' },
  shrine: { name: 'Moon shrine', short: 'Moon', cost: { timber: 16, pearls: 5 }, work: 18, hp: 260, says: 'Once at every high tide: make the coming tide greater or smaller. Good for armies, or against them. But two small tides never follow each other.' },
  light: { name: 'Great Lighthouse', short: 'Lighthouse', work: 45, hp: 1300, stages: [{ timber: 40, food: 20, pearls: 6 }, { timber: 55, food: 35, pearls: 10 }, { timber: 70, food: 50, pearls: 14 }], says: 'Three stages, one in every tide. When it shines through a whole low tide, you have won. But then all others stand together against you.' },
};
export const HALL = { range: 5, damage: 5, every: 1.1, each: 0.08, squads: 2, hide: 6.5 };   // people hide inside when enemies come closer than `hide`, and `each` of them adds so many arrows
export const MOON_COSTS = 4;      // pearls, to change the coming tide
export const WOOD_FELLED = 3;     // timber, for building where trees stand
export const MOST_SQUADS = 8;

// The little islands. Whoever holds one gets this at every high tide.
export const GIFTS = {
  grove: { name: 'Old Grove', gives: 'timber', amount: 4 },
  spring: { name: 'Sweet Spring', gives: 'food', amount: 4 },
  stones: { name: 'Moon Stones', gives: 'pearls', amount: 2 },
};
export const CLAIM = 6;           // seconds a squad has to stand there alone
export const SPOILS = 0.5;        // whoever tears something down gets this share of what it cost, and for a Hall this share of everything in the stores. The island is then free, and can be taken in the same way

// ---- soldiers ----
// `beats`: half as much damage again against those. `cover`: this part of every arrow still hurts them when they are fortified. Spears have shields.
export const TROOPS = {
  spears: { name: 'Spears', cost: { food: 14, timber: 6 }, hp: 36, damage: 6, every: 1, reach: 0.95, look: 4.4, speed: 1.6, wade: WADE.feet, siege: 1, cover: 0.08, beats: 'stilts', says: 'Sturdy. They hold the line, and topple stilt walkers.' },
  bows: { name: 'Bows', cost: { food: 11, timber: 11 }, hp: 23, damage: 5, every: 1.35, reach: 5, look: 5.6, speed: 1.65, wade: WADE.feet, siege: 0.6, cover: 0.7, beats: 'spears', says: 'Shoot from three hexes away. Good against spears.' },
  stilts: { name: 'Stilt walkers', short: 'Stilts', cost: { food: 16, timber: 10 }, hp: 31, damage: 6.5, every: 1, reach: 1.05, look: 4.6, speed: 2.35, wade: WADE.stilts, siege: 0.8, cover: 0.4, beats: 'bows', says: 'Fast, and they wade where others drown. They catch archers and gatherers.' },
  crab: { name: 'Giant crab', hp: 95, damage: 10, every: 1.5, reach: 1.15, look: 3.3, speed: 1.35, wade: 9, siege: 0 },
};
export const SQUAD = 5;           // soldiers in a squad
export const DRILL = 20;          // seconds until a new squad is ready. Every drill yard, and the Hall, trains one after the other
export const SIEGE = 5;           // when an enemy squad is closer than so many metres, nobody can train there
// High tide is a time to rest. `man`: seconds until a squad on its own land finds one new soldier. `wounds` and `walls`: how much heals each second
export const MEND = { man: 5, wounds: 0.12, walls: 0.012 };
export const BEATS = 1.5;         // how much harder you hit those you are good against
export const RAMS = 1.75;         // how much harder soldiers hit buildings once they know the lesson of the battering rams
// A fortified squad stays on its island, whoever tries to lure it away. It only goes so many metres out on the beach (`beach`) to fight somebody there.
// After `dig` seconds on the island it has cover. Then only a part of every blow gets through (`blows`), and of every arrow as much as `cover` of the troop says, above in TROOPS
export const FORTIFY = { dig: 3, beach: 0.75, blows: 0.8 };
export const CRAB_FOOD = 5;       // food for whoever kills a crab
export const CRABS = [0, 0, 1, 1, 2, 2, 2];   // on every third of the map, at the first, second, third... tide

// ---- ships ----
// At every high tide a ship comes to every island, with the same three offers for everybody. You can take one. It leaves when the sea falls.
// The very first ship takes a while (`first`, in seconds), so that you can look around and build. It brings only things marked `first`, and they cost nothing.
export const SHIP = { first: 30 };
export const OFFERS = {
  family: { name: 'A family', first: true, people: 2, cost: { food: 14 }, says: 'Two people move in, and bring their own roof.' },
  timber: { name: 'Ship’s timber', first: true, gives: { timber: 24 }, cost: { food: 14 }, says: 'Enough for two buildings.' },
  fish: { name: 'Salted herring', first: true, gives: { food: 24 }, cost: { timber: 14 }, says: 'Food for three newcomers.' },
  pearls: { name: 'A pearl diver', first: true, gives: { pearls: 4 }, cost: { food: 10, timber: 10 }, says: 'Sells the catch of a whole summer.' },
  teacher: { name: 'A wise woman', first: true, lesson: 1, cost: { food: 16 }, says: 'Your next lesson costs no pearls.' },
  archers: { name: 'Old archers', first: true, squad: 'bows', cost: { food: 12, pearls: 3 }, says: 'A squad of bows, with tents of their own.' },
  waders: { name: 'Marsh walkers', first: true, squad: 'stilts', cost: { food: 14, pearls: 3 }, says: 'A squad of stilt walkers, with tents of their own.' },
  merchant: { name: 'A merchant', gives: { food: 20, timber: 20 }, cost: { pearls: 3 }, says: 'Pays well for pearls.' },
  carpenters: { name: 'Ship’s carpenters', carpenters: true, cost: { food: 10 }, says: 'Everything you are building is finished at once, and all damage is mended.' },
  pilot: { name: 'An old pilot', pilot: 1.3, cost: { pearls: 2 }, says: 'Reads the moon: the coming low tide lasts a third longer, for everybody.' },
};

// ---- what your people can learn ----
export const LORE = {
  baskets: { name: 'Big baskets', of: 'sea', says: 'Every load of food or timber is one bigger.' },
  boots: { name: 'High boots', of: 'sea', says: 'Your people walk through knee-deep water: out sooner, back later.' },
  salts: { name: 'Old salts', of: 'sea', says: 'Your people feel the sea turn and come home by themselves. You also see what lies deeper.' },
  joinery: { name: 'Good joinery', of: 'land', says: 'Everything you build costs a quarter less.' },
  gardens: { name: 'Salt gardens', of: 'land', says: 'Fields, sawpits and oyster racks give one more.' },
  walls: { name: 'Stone walls', of: 'land', says: 'Buildings are twice as strong, and towers hit harder.' },
  ranks: { name: 'Full ranks', of: 'storm', says: 'Six soldiers in a squad instead of five.' },
  points: { name: 'Sharp points', of: 'storm', says: 'Your soldiers hit a quarter harder.' },
  rams: { name: 'Battering rams', short: 'Rams', of: 'storm', says: 'Your soldiers tear buildings down three quarters faster, the Hall too.' },
  drums: { name: 'Drums', of: 'storm', says: 'Your squads march a quarter faster.' },
};
export const LORE_PRICE = { first: 5, more: 3 };   // pearls. Every lesson costs three more than the one before

// ---- the rivals ----
// `think`: seconds between two looks at the map. At each look it buys one thing, sends out up to `hands` people, and leads its squads. `care`: seconds it keeps in reserve before the flood.
// `harvest`: how much its buildings give, compared with yours. `war`: how much stronger it wants to be before it attacks.
// `dreams`: the tide at which it begins to think of a lighthouse. `helps`: when it is there, your people watch the sea themselves. `spares`: its soldiers leave people alone.
// Whom does it attack? `grudge`: whoever has hurt it. `envy`: whoever is ahead. `greed`: whoever is weak. 0 means it does not care about that.
// `color`: their cloth, banners and borders. `ink`: the same a little lighter, for the screen. `sign`: the small signs above their squads, and the writing on them.
// `many`: more than one person, for the words in messages.
export const FORGIVE = 0.5;      // how much of a grudge is left after every tide
export const NOBODY = { name: 'Nobody', color: '#a89c86', ink: '#cdbf9f', sign: ['#6b6250', '#ffffff'] }, YOU = { name: 'You', many: true, color: '#f0642f', ink: '#ff9a5e', sign: ['#b8431b', '#ffffff'] };
export const RIVALS = {
  gentle: { name: 'Old Wenna', title: 'Gentle', color: '#22b8c4', ink: '#6fe0e4', sign: ['#126c76', '#ffffff'], says: 'Leaves everybody alone who leaves her alone, and her soldiers spare your people.', think: 5, hands: 1, care: 14, harvest: 0.55, war: 2.2, squads: 0.3, dreams: 13, grudge: 1, envy: 0, greed: 0, helps: true, spares: true, seconds: 1.1 },
  fair: { name: 'The Tarn Brothers', title: 'Fair', many: true, color: '#6f4fd6', ink: '#ab98ff', sign: ['#4a35a5', '#ffffff'], says: 'Honest neighbours, but they do not like it when somebody gets ahead of them.', think: 3.5, hands: 1, care: 8, harvest: 0.75, war: 1.5, squads: 0.7, dreams: 10, grudge: 1, envy: 1.2, greed: 0, seconds: 1 },
  fierce: { name: 'Lady Skerry', title: 'Fierce', color: '#262b36', ink: '#c9ced9', sign: ['#d3d7e0', '#1a1f29'], says: 'Goes for whoever is weak, and every minute of low tide counts for her.', think: 1.3, hands: 3, care: 5, harvest: 0.95, war: 1.15, squads: 1.4, dreams: 10, grudge: 0.6, envy: 0.3, greed: 1.2, seconds: 1 },
};

// ---- characters, for playing with friends ----
// Everybody chooses one. `knows` is a lesson from LORE above that their people know from the beginning, so it costs nothing, and does not make other lessons dearer.
// `brings`: so much more than the others they have at the beginning. It makes up for lessons that help less: gifts.mjs in the workshop measures who wins how often.
// The computer can play them too, but only people get the lesson and the goods. `bright`: the sign of a squad that is chosen, where `color` would not be easy to read.
export const CHARACTERS = {
  holm: { name: 'Captain Holm', color: '#f0642f', ink: '#ff9a5e', sign: ['#b8431b', '#ffffff'], knows: 'baskets', brings: { timber: 10 }, says: 'Has carried everything there is to carry.' },
  gentle: { ...RIVALS.gentle, knows: 'salts', says: 'Feels in her knees when the sea turns.' },
  fair: { ...RIVALS.fair, knows: 'joinery', says: 'Two brothers, one saw, and not a nail too many.' },
  fierce: { ...RIVALS.fierce, bright: '#ffffff', knows: 'points', brings: { food: 10 }, says: 'Sharpens her spears before breakfast.' },
  cay: { name: 'Mother Cay', color: '#f2b92c', ink: '#ffd968', sign: ['#8a6208', '#ffffff'], bright: '#b98510', knows: 'gardens', brings: { food: 10 }, says: 'Whatever she puts into the ground grows.' },
  voe: { name: 'The Voe Sisters', many: true, color: '#d9367a', ink: '#ff8dbb', sign: ['#a01f56', '#ffffff'], knows: 'ranks', brings: { food: 5 }, says: 'Seven of them, and all of them march.' },
};
// Who looks after the island of somebody who has lost the connection: gathers and defends, but begins no war and no lighthouse. For the first `shy` seconds it spends nothing.
export const KEEPER = { shy: 60, think: 2, hands: 2, care: 9, harvest: 1, war: 99, squads: 0.7, dreams: 99, grudge: 0, envy: 0, greed: 0 };
